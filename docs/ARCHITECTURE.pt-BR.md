[English](./ARCHITECTURE.md) | Português (Brasil)

# Arquitetura

O ShareGuard filtra o áudio de um compartilhamento de tela no navegador. Ele não muda o que você ouve no computador. Nenhum nome de aplicativo é tratado como caso especial. Discord, Spotify ou qualquer outro executável aparece porque está em execução.

```mermaid
flowchart TD
  apps[Aplicativos do Windows]
  core[Windows Core Audio]
  helper[shareguard-native.exe]
  policy[AudioPolicyEngine]
  wire[Native Messaging]
  background[Background da extensão]
  page[Gancho da página e Web Audio]
  site[Site do compartilhamento]

  apps --> core
  core --> helper
  helper --> policy
  policy --> helper
  helper <--> wire
  wire <--> background
  background <--> page
  page --> site
```

A página cria a faixa de áudio protegida. Um `MediaStreamTrack` criado no service worker do Chromium, na página de background do Firefox ou num offscreen document não pode ser colocado no `MediaStream` devolvido por `getDisplayMedia`. PCM é o transporte. O background só encaminha os frames.

## Helper nativo

`main.cpp` constrói `Application` e chama `run()`. `Application` liga os módulos. Ele não captura áudio nem enumera processos sozinho.

| Módulo | Papel |
| --- | --- |
| `ProcessCatalog` | Monta o snapshot de processos. Ele sempre inclui processos em segundo plano, para o plano de captura enxergar um aplicativo bloqueado sem janela e sem som |
| `ProcessTree` | Agrupa uma árvore que compartilha um executável num único aplicativo |
| `ProcessIdentity` | Chave persistente: nome do executável em minúsculas. O nome de exibição vem da versão do arquivo e fica em cache |
| `AudioSessionCatalog` | IDs de processo com sessão ativa em qualquer dispositivo de saída ativo |
| `AudioSessionWatcher` | Acompanha a criação e as mudanças de estado de sessões em todos os dispositivos de saída ativos, e as mudanças de dispositivo. Uma sessão nova vai primeiro para o privacy gate do engine e depois dispara uma varredura |
| `ProcessMonitor` | Varre na hora quando o watcher informa uma mudança, e a cada 5 segundos como rede de segurança. Uma varredura por segundo custava cerca de 3,5 por cento de um núcleo. Emite um diff quando algo mudou. Mostrar processos em segundo plano só filtra a lista enviada ao popup |
| `AudioPolicy` | Proteção ligada ou desligada, e identidades bloqueadas |
| `AudioPolicyEngine` | O único lugar que escolhe a estratégia de captura |
| `AudioEngine` | Um thread de controle aplica a policy mais recente. O thread de mix acorda a cada 20 ms num timer de alta resolução, lê o grafo publicado e passa cada pacote por uma linha de atraso de privacidade de 60 ms |
| `ProcessCapturePool` | Abre e fecha capturas `INCLUDE` por árvore, sem capturar um filho de uma árvore que já está incluída. Capturas novas abrem ao mesmo tempo, com um único prazo |
| `SourceJitter` | Buffer por fonte no mixer: espera 20 ms mais um pacote, faz fade out quando a fonte seca, corta um acúmulo e absorve o drift de clock esticando ou encolhendo um pacote em um frame |
| `AudioConverter` | Faz o downmix pela máscara de canais (centro a -3 dB nos dois lados, LFE descartado, canais surround no seu lado) e reamostra com um filtro sinc janelado |
| `NativeMessagingHost` | Transporte stdin/stdout, uma conexão |
| `generated/ProtocolMessages` | Structs, parser e serializador gerados a partir de `protocol/messages.json`. Confere tipos dos campos, valores de enum e tamanhos |
| `MessageDispatcher` | Encaminha as mensagens do protocolo |

Estratégias:

- `SystemLoopback` quando a proteção está desligada, ou quando nenhum aplicativo bloqueado está em execução. É uma captura por process loopback que exclui só o helper, então grava todos os aplicativos em todos os dispositivos de saída e continua funcionando quando o dispositivo padrão muda. Onde o process loopback não abre, o helper volta para o loopback do dispositivo de saída padrão.
- `SingleProcessExclusion` quando exatamente uma identidade bloqueada tem uma raiz de árvore de processo. A chamada é `PROCESS_LOOPBACK_MODE_EXCLUDE_TARGET_PROCESS_TREE` com essa raiz em `TargetProcessId`. Os processos filhos continuam dentro da árvore excluída. Nesse caso o helper não abre uma captura por aplicativo permitido. Uma identidade com mais de uma raiz não usa esse caminho.
- `AllowedProcessMix` quando o bloqueio cobre mais de uma árvore de processo. Abre `PROCESS_LOOPBACK_MODE_INCLUDE_TARGET_PROCESS_TREE` para raízes permitidas que têm uma sessão de áudio, tocando ou em silêncio, e não são descendentes de outra raiz incluída. Um aplicativo em silêncio já está capturado quando começa a tocar. Uma raiz que contém um processo bloqueado fica de fora. Várias exclusões não são misturadas, porque cada exclusão ainda contém o áudio permitido e somá-las duplicaria esse áudio. Depois que um compartilhamento entrou nessa estratégia, um bloqueio só não a faz voltar.
- `Muted` nas builds do Windows abaixo de 19041, que não têm process loopback, quando um aplicativo bloqueado está aberto. O grafo publicado não tem fonte, então o compartilhamento leva silêncio. Sem nada bloqueado aberto, essas builds usam `SystemLoopback` no dispositivo de saída padrão. [COMPATIBILITY.pt-BR.md](./COMPATIBILITY.pt-BR.md) registra o porquê.

A extensão envia um snapshot completo em `SET_AUDIO_POLICY` com um `revision` monotônico. O helper guarda só a policy desejada mais recente. Revisões antigas são coalescidas. O thread de controle é o único que abre, para ou substitui uma captura. O thread de mix lê um grafo publicado e não reconstrói o pipeline porque chegou um toggle. Uma fonte que continua permitida permanece aberta. Uma exclusão única é aberta antes de aposentar o grafo anterior, para o áudio permitido não ser trocado por silêncio enquanto essa captura inicia. A passagem de uma captura para `AllowedProcessMix` publica silêncio primeiro, porque a captura anterior ainda contém os aplicativos recém-bloqueados. Adicionar um aplicativo permitido inicia essa fonte antes da troca do grafo. O mix segue o timer, não a chegada dos dados. Uma fonte atrasada contribui com silêncio naquele pacote em vez de atrasar as outras. Um stop esperado (mudança de policy, troca de estratégia ou fim do compartilhamento) não é erro. `Capture stopped unexpectedly.` só aparece quando a geração publicada termina enquanto o compartilhamento ainda deveria estar ativo.

O formato interno é 48 kHz, estéreo, float. O WASAPI pode entregar outro formato de mix. Mixes surround são dobrados para estéreo pela máscara de canais, e outras taxas passam por um reamostrador sinc janelado que guarda o histórico entre pacotes, então a saída não depende do tamanho do pacote. A conversão para `s16le` acontece quando o `AudioFrame` é montado.

Quando um aplicativo bloqueado cria uma sessão de áudio que o grafo publicado capturaria, o engine fecha o privacy gate. Ele silencia os 60 ms de áudio mixado que ainda não saíram e todos os pacotes seguintes, e então reconcilia. O gate abre quando o grafo publicado deixa de capturar esse processo, ou quando o processo termina. Abrir um aplicativo bloqueado durante um compartilhamento custa um silêncio curto (150 a 200 ms no harness) em vez de um vazamento. Por isso o áudio mixado sempre sai do helper com 60 ms de atraso.

O thread de captura só copia amostras para um ring. Ele não codifica nem escreve em stdout. O thread de mix emite um pacote a cada tick do timer. Enquanto um grafo publicado não tem entradas, ele envia silêncio para a mesma sequência de saída continuar. Um thread writer faz Base64 e Native Messaging. A página mantém um AudioWorklet e uma `MediaStreamTrack` durante o compartilhamento. Mudanças de policy não recriam esses objetos. A página reproduz a partir de um buffer do AudioWorklet que mira 160 ms e acompanha o clock do helper com uma correção de taxa de no máximo 0,1 por cento, então não descarta áudio nem trava quando os dois clocks diferem. O Chrome entrega as mensagens ao thread de áudio em rajadas de cerca de 150 ms, e é por isso que o alvo não é menor. `SHAREGUARD_DEBUG=1` registra uma linha de áudio nativo a cada dois segundos, incluindo revisões de policy, atualizações coalescidas e stops esperados versus inesperados. A página escreve a linha correspondente com `console.debug` durante um compartilhamento. Sem nenhuma configuração, o helper também envia uma mensagem `STATS` a cada dois segundos durante uma captura (estratégia, fontes, taxas de frames, fila, underruns, descartes, descontinuidades, ressincronizações do timer, fechamentos do gate), e a página informa seu buffer, underruns, overruns, lacunas de sequência, jitter e correção de taxa. O background guarda o mais recente de cada um no status, e o popup mostra um resumo de uma linha durante o compartilhamento. Nada sai do computador.

Se uma captura que deveria aplicar um bloqueio falhar, o helper não volta para o mix completo do sistema. A extensão remove a faixa de áudio compartilhada e deixa o vídeo.

O helper não ramifica em Chrome, Edge ou Firefox. O navegador só muda qual manifesto de Native Messaging e qual chave de registro podem iniciá-lo.

## Extensão

Chrome e Edge carregam o mesmo bundle como service worker do Manifest V3. O Firefox 128 ou mais recente carrega esse bundle como script de background. O acesso à API do navegador fica em `extension/src/platform/browser`. As checagens de recurso ficam em `detectCapabilities.ts`. Decisões de áudio não ramificam pelo nome do navegador.

As regras ficam em `storage.local`, na chave `shareguardRules`: `protectionEnabled`, `blockedApplications`, `showAllProcesses`, `shareMuted`, `profiles` e `activeProfile`. Cada perfil é um id, um nome e uma lista de bloqueio; `blockedApplications` é sempre a lista do perfil ativo. A chave de um item bloqueado é a identidade do executável, não o PID.

O popup observa esse estado. Fechar o popup não encerra um compartilhamento ativo. Sem compartilhamento e sem popup, a conexão nativa pode cair para o helper ficar ocioso.

`page/display-media-hook.ts` envolve `getDisplayMedia` no mundo MAIN da página. Os dois content scripts rodam em `document_start`, antes de qualquer script da página. O content script isolado começa a escutar primeiro; em seguida o gancho do mundo MAIN cria um `MessageChannel` e entrega uma porta a ele num evento síncrono em `document`. O content script aceita uma única porta, só durante essa primeira tarefa, e nunca lê `window.postMessage`. Scripts da página não alcançam a porta, então não conseguem enviar `begin-share` nem ler os frames de áudio. As mensagens aceitas da página são `begin-share`, `end-share`, `protect-failed` e `heartbeat`. `resume-share` vem só do próprio content script.

O gancho guarda, antes de os scripts da página rodarem, o `getDisplayMedia` do próprio navegador, `Promise.prototype.then` e os métodos de `MediaStream` e `MediaStreamTrack` que usa. `begin-share` só é enviado para um stream que o `getDisplayMedia` do navegador resolveu, ou seja, quando a pessoa escolheu algo no seletor do navegador. Uma página que troca `Promise.prototype.then` não consegue entregar ao gancho um stream feito por ela.

O content script decodifica cada frame em Base64 para um `ArrayBuffer` e o transfere ao gancho, que o transfere em seguida ao AudioWorklet. O próprio worklet converte as amostras de 16 bits. A decodificação do Base64, no mundo isolado do content script, é o único trabalho por pacote que sobra na thread principal da página; as amostras nunca são copiadas nem convertidas ali.

Um compartilhamento termina quando todas as faixas de áudio protegidas (clones incluídos) ou todas as faixas de vídeo terminaram. O gancho envolve `MediaStreamTrack.prototype.stop` e `clone`, porque `ended` não dispara quando o site chama `stop()`. Ele também confere `readyState` uma vez por segundo e envia `heartbeat`. O background encerra um compartilhamento que não enviou nada por 75 segundos, mais do que o limite de um minuto que o navegador aplica aos timers de abas ocultas.

Uma mudança de regra vai primeiro para o helper. O popup mostra `Aplicando regras…` até o helper informar essa revisão como concluída, e só então as regras são salvas. Se o helper não confirmar em 8 segundos, as regras são salvas mesmo assim e o popup avisa; o próximo handshake as aplica. As regras guardadas são objetos congelados que são substituídos, nunca alterados no lugar.

Se o helper encerrar durante um compartilhamento, o background inicia outro na hora e tenta de novo com pausas crescentes (de 100 ms até 1 s) por no máximo 5 segundos. Cada tentativa repete o handshake, aplica a política e só então reinicia a captura. Enquanto isso a página mantém a mesma faixa e toca silêncio, porque nenhum frame chega. Um helper novo envia o primeiro frame cerca de 0,2 segundo depois de iniciar. Quando o prazo acaba, ou o helper não está instalado, o compartilhamento falha fechado como antes. Se o service worker reiniciar, o content script conecta de novo e envia `resume-share` com o número de compartilhamentos; o background espera as regras salvas, conecta ao helper e retoma os compartilhamentos. O content script desiste depois de 8 segundos e falha fechado. As regras são lidas antes de qualquer handshake ou mudança de regra, então um worker reiniciado nunca age com os valores padrão.

O background registra a origem e a aba de cada compartilhamento a partir do remetente da porta. O ícone da barra ganha um ponto verde durante o compartilhamento, e o popup lista cada site que recebe o áudio filtrado com um botão Parar. Parar remove o áudio filtrado daquele compartilhamento e mantém o vídeo.

Os content scripts combinam com `http://*/*` e `https://*/*` para o gancho existir em sites comuns. Os manifestos não pedem `<all_urls>`.

Quando o stream não tem faixa de áudio ou quando a pessoa compartilhou uma aba do navegador, o stream original é devolvido. Uma aba compartilhada mantém o próprio áudio, decidido pela `displaySurface` da faixa de vídeo. Uma tela ou janela, ou um stream que não informa a superfície, sempre passa pelo helper, mesmo com a proteção desligada. Com a proteção desligada o helper usa `SystemLoopback`, então o compartilhamento leva todos os aplicativos; ligar a proteção durante o compartilhamento aplica os bloqueios na hora, sem um novo compartilhamento. Se o helper estiver indisponível e a proteção desligada, o áudio original é mantido. O ShareGuard não inventa uma faixa de áudio. Se a pessoa cancelar o seletor, o erro original de `getDisplayMedia`, inclusive `NotAllowedError`, volta para o site. Se a proteção estiver ligada e o helper falhar, as faixas de áudio originais são removidas e o vídeo permanece.

## Protocolo

`protocol/messages.json` é a única definição das mensagens. `scripts/generate-protocol.mjs` escreve os tipos e validadores TypeScript em `extension/src/protocol/generated.ts` e os structs C++ em `native/src/messaging/generated/`. A CI roda o script com `--check` e falha quando os arquivos gerados estão desatualizados. Os dois lados validam contra ele toda mensagem que recebem. O helper corta nomes e mensagens de saída nos limites do esquema, então um nome longo não faz a extensão rejeitar um snapshot inteiro.

Versão 4, e o helper continua aceitando a versão 3. Cada lado envia a faixa que suporta: `HELLO` leva `protocolVersion` e `minProtocolVersion`, e `HELLO_ACK` responde com a faixa do helper, `nativeVersion` e `capabilities` (`processLoopback`, `deviceIndependentCapture`, `privacyGate`, `architecture`, `windowsBuild`, `remoteSession`, `outputDevice`). Qualquer sobreposição funciona. As versões da extensão e do helper não precisam mais ser idênticas; quando diferem, o popup mostra um aviso. Sem sobreposição o helper devolve `PROTOCOL_UNSUPPORTED`. Um helper anterior à versão 3 devolve `PROTOCOL_VERSION_MISMATCH`, e a extensão pede o ShareGuard para Windows mais recente.

Mensagens: `GET_PROCESS_SNAPSHOT`, `PROCESS_SNAPSHOT`, `PROCESS_DIFF`, `GET_APP_ICONS`, `APP_ICONS`, `SET_LEVEL_METERS`, `AUDIO_LEVELS`, `SET_AUDIO_POLICY`, `AUDIO_POLICY_APPLIED`, `START_CAPTURE`, `CAPTURE_STARTED`, `STOP_CAPTURE`, `CAPTURE_STOPPED`, `AUDIO_FRAME`, `GET_STATUS`, `STATUS`, `STATS`, `ERROR`, `PING`, `PONG`.

Um snapshot lista aplicativos agrupados: `id`, `rootPid`, `name`, `executable`, `audioActive`, `processCount`. `id` é o executável em minúsculas. PIDs não são gravados como regras.

A versão 4 acrescenta ícones e medidores de nível, e a extensão só os usa quando os dois lados falam a versão 4. `GET_APP_ICONS` pede até 32 aplicativos pelo `id`; `APP_ICONS` responde com um PNG de 32 pixels em base64 para cada um, ou uma string vazia quando o executável não tem ícone ou o ícone passaria de 16 KB de texto. O helper extrai os ícones com o shell do Windows e o WIC e os mantém em memória; a extensão também os mantém só em memória e nunca os grava. `SET_LEVEL_METERS` liga ou desliga a medição. Enquanto está ligada, o helper lê `IAudioMeterInformation` de cada sessão de áudio oito vezes por segundo e envia `AUDIO_LEVELS` quando os níveis mudam: uma entrada por aplicativo que está fazendo som, com `level` de 0 a 100 numa escala de 60 dB. A extensão liga a medição enquanto o popup está aberto e desliga quando ele fecha. Os perfis existem só na extensão: o helper sempre recebe uma lista de bloqueio, a do perfil ativo.

Códigos de erro do helper: `UNSUPPORTED_WINDOWS`, `NO_AUDIO_DEVICE`, `AUDIO_INITIALIZATION_FAILED`, `PROCESS_CAPTURE_FAILED`, `PROTOCOL_UNSUPPORTED`, `CAPTURE_STOPPED_UNEXPECTEDLY`, `INVALID_MESSAGE`. `INVALID_MESSAGE` responde a uma mensagem que não é um objeto JSON, tem `type` desconhecido ou ausente, não tem um campo obrigatório ou tem um campo do tipo errado; a conexão continua aberta. Se o host não estiver registrado, o popup diz que o ShareGuard para Windows não está instalado e aponta para o instalador. O processo do helper não está em execução, então esse texto vem da extensão.

`UNSUPPORTED_WINDOWS` é usado quando a ativação do process loopback falha e a build do Windows é inferior a 20348. A mensagem é `ShareGuard requires a newer version of Windows.` O helper ainda tenta a ativação a partir da build 19041. A Microsoft documenta a API a partir da build 20348. Abaixo da build 19041 o helper não a tenta e planeja `Muted`. `NO_AUDIO_DEVICE` substitui os outros erros de captura quando não há dispositivo de saída ativo. A extensão transforma `processLoopback`, `remoteSession` e `outputDevice` em avisos no popup.
