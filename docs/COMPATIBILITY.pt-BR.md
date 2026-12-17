[English](./COMPATIBILITY.md) | Português (Brasil)

# Compatibilidade

## Windows

| Windows | Build | Resultado |
| --- | --- | --- |
| Windows 11 | 22000 em diante | Filtro por aplicativo |
| Windows Server 2022 e 2025 | 20348 em diante | Filtro por aplicativo |
| Windows 10 versão 2004 a 22H2 | 19041 a 19045 | Filtro por aplicativo |
| Windows 10 versão 1507 a 1909 | 10240 a 18363 | Modo silenciado, descrito abaixo |
| Windows de 32 bits | qualquer | O setup se recusa a instalar |

A Microsoft documenta a captura por process loopback a partir da build 20348. Ela funciona desde a build 19041, então o ShareGuard também a usa ali. Se a ativação falhar numa build abaixo de 20348, o erro é `UNSUPPORTED_WINDOWS`.

O ShareGuard roda em x64 e ARM64. O setup leva os dois helpers e instala o que corresponde ao Windows. A CI compila e testa no Windows Server 2022, no Windows Server 2025 e no Windows 11 em ARM64, e instala e remove o setup em cada um deles.

### Modo silenciado

O Windows 10 versão 1909 e anteriores não capturam áudio por aplicativo. Mesmo assim, o ShareGuard nunca compartilha um aplicativo bloqueado:

- Quando nada da lista de bloqueio está aberto, o compartilhamento leva todo o áudio do sistema, do dispositivo de saída padrão.
- Quando um aplicativo bloqueado está aberto, o compartilhamento leva silêncio até esse aplicativo fechar.

O popup avisa isso quando o helper conecta. Um aplicativo bloqueado que abre durante um compartilhamento é silenciado assim que o helper percebe o novo processo, então os primeiros instantes do som dele podem chegar ao compartilhamento.

Para testar esse modo num Windows mais novo, defina `SHAREGUARD_SIMULATE_LEGACY_WINDOWS=1` antes de o helper iniciar. `scripts\audio-harness.ps1 -Scenario legacy` faz isso e confere que nada é compartilhado enquanto um aplicativo bloqueado toca.

## Situações

| Situação | O que acontece |
| --- | --- |
| Área de Trabalho Remota | O helper informa uma sessão remota e o popup avisa. O ShareGuard só compartilha o áudio que o Windows toca dentro dessa sessão. Se a Área de Trabalho Remota estiver configurada para não tocar áudio ali, o compartilhamento fica em silêncio. |
| Nenhum dispositivo de saída ativo | O popup avisa. Uma captura que não abre falha com `NO_AUDIO_DEVICE`, e o compartilhamento mantém o vídeo sem áudio. |
| Modo exclusivo | Um aplicativo que abre um dispositivo em modo exclusivo do WASAPI passa por fora do mixer do Windows. O ShareGuard não o escuta, então ele nunca é compartilhado. |
| Aplicativos executados como administrador | Ainda não testado. Se um deles não aparecer na lista, não dá para bloqueá-lo sozinho. Relate o caso. |
| Windows no modo S | O Windows no modo S só roda aplicativos da Microsoft Store, então o setup e o helper não rodam. Saia do modo S para usar o ShareGuard. |
| Edições N do Windows | O ShareGuard usa o Core Audio do Windows, que as edições N incluem. O próprio navegador pode precisar do Media Feature Pack para compartilhar a tela. |

`shareguard-native.exe --probe` mostra a build do Windows, as arquiteturas, se a captura por aplicativo está disponível, se a sessão é remota e se há um dispositivo de saída ativo.

## Navegadores

| Navegador | Chave de registro que o setup grava em `HKCU\Software` | Situação |
| --- | --- | --- |
| Google Chrome, todos os canais | `Google\Chrome` | Testado |
| Microsoft Edge, todos os canais | `Microsoft\Edge` | Testado |
| Chromium | `Chromium` e `Google\Chrome` | Busca no registro conferida |
| Brave | `BraveSoftware\Brave-Browser` e `Google\Chrome` | Não testado |
| Opera e Opera GX | `Google\Chrome` | Não testado |
| Vivaldi | `Google\Chrome` | Não testado |
| Arc | `Google\Chrome` | Não testado |
| Firefox 140 ou mais recente | `Mozilla` | Conecta, mas não tem áudio para filtrar |

Cada chave termina em `NativeMessagingHosts\com.shareguard.native`. O Chromium procura o host na própria chave e depois na chave do Google Chrome, então os navegadores baseados no Chromium o encontram em `Google\Chrome`. Os binários do Chrome 159, do Edge 159 e do Chromium 160 contêm essas buscas, e o Edge também lê a chave do Chromium.

O setup registra só os navegadores que encontra. A opção **Also register browsers that are not installed yet** registra todas as chaves. A desinstalação remove só as chaves que apontam para os manifestos do próprio setup.

O ShareGuard repassa ao navegador as opções de `getDisplayMedia` do site sem mudança, inclusive `systemAudio`, `windowAudio`, `selfBrowserSurface` e `surfaceSwitching`. Ele só substitui uma faixa de áudio que o navegador já devolveu num compartilhamento de tela ou de janela. Quando não há faixa de áudio, ele não acrescenta nenhuma. Um compartilhamento de aba mantém o áudio do próprio navegador, que só contém aquela aba.

## Decisões

### Builds do Windows sem captura por aplicativo

As builds 10240 a 18363 não têm a API de process loopback. As opções eram silêncio enquanto um aplicativo bloqueado estiver aberto, compartilhar tudo com um aviso, ou um driver de áudio.

O ShareGuard escolheu o silêncio. Compartilhar tudo mandaria exatamente o que o usuário pediu para manter privado. Um driver exige assinatura de kernel, instalação como administrador e uma superfície de ataque bem maior para uma versão antiga do Windows.

Assim, nessas builds, uma lista de bloqueio deixa o compartilhamento em silêncio enquanto um aplicativo bloqueado estiver aberto. Nada que o usuário bloqueou é compartilhado, e o popup explica por que o áudio para.

### Firefox

O Firefox 162 devolve uma faixa de vídeo e nenhuma de áudio em `getDisplayMedia`, mesmo quando o site pede áudio. O bug 1541425 da Mozilla, sobre áudio no compartilhamento de tela, continua aberto.

As opções eram acrescentar áudio filtrado do sistema a todo compartilhamento de tela no Firefox, acrescentá-lo por site depois de um consentimento explícito, ou deixar os compartilhamentos do Firefox como estão.

O ShareGuard os deixa como estão. Acrescentar um áudio que o site não recebeu do navegador, e que o usuário não escolheu na janela de compartilhamento do navegador, surpreenderia os dois. O popup avisa quem usa Firefox que ainda não há áudio para filtrar. O hook da página já confere se existe faixa de áudio, então o filtro começa quando o Firefox passar a devolver uma. O consentimento por site pode ser reavaliado se os usuários pedirem áudio no Firefox.
