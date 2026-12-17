[English](./CHANGELOG.md) | Português (Brasil)

# Registro de alterações

O formato segue [Keep a Changelog](https://keepachangelog.com/pt-BR/1.1.0/), e este projeto segue [Versionamento Semântico](https://semver.org/lang/pt-BR/spec/v2.0.0.html).

A versão em inglês é canônica. Esta página acompanha as mesmas releases.

## [Unreleased]

### Alterado

- É preciso ter o Firefox 140 ou mais recente, a primeira versão que lê a declaração de coleta de dados que a Mozilla exige para assinar. A Mozilla não suporta mais o Firefox 128 a 139.
- Ferramentas de desenvolvimento atualizadas: ESLint 10, web-ext 10, globals 17 e as definições de tipo do Chrome 0.3. O GitHub Actions usa checkout, setup-node e upload-artifact v7.

### Corrigido

- O `SHA256SUMS.txt` de uma release usa quebras de linha do Unix, então `sha256sum -c SHA256SUMS.txt` funciona do jeito que é publicado.

## [0.4.0] - 2026-12-16

### Alterado

- A extensão e o helper nativo não precisam mais ser da mesma versão. Eles combinam uma faixa de versões do protocolo, e o popup avisa quando as versões diferem. Esta versão precisa de um helper com protocolo versão 3; um helper mais antigo recebe o pedido de atualização.
- Compartilhamentos de tela e de janela sempre passam pelo helper. Com a proteção desligada o compartilhamento leva todos os aplicativos, e ligar a proteção durante um compartilhamento aplica os bloqueios na hora.
- Regras novas são enviadas ao helper antes de serem salvas, e o popup mostra `Aplicando regras…` até o helper confirmar.
- O setup é um arquivo só, `ShareGuard-Setup-vX.Y.Z.exe`, para Windows x64 e ARM64. Ele instala o helper correspondente, registra só os navegadores que encontra e, na desinstalação, remove só os registros que criou. Windows de 32 bits é recusado.
- O ShareGuard sai só pelas Releases do GitHub. Assinatura de código e páginas nas lojas dos navegadores não estão nos planos, e as docs deixaram de prometê-las.

### Adicionado

- Se o helper encerrar durante um compartilhamento, ele é reiniciado e o mesmo compartilhamento continua depois de um silêncio curto, em vez de perder o áudio. O compartilhamento só falha fechado se o helper não voltar em 5 segundos.
- O popup mostra um resumo de uma linha da reprodução durante um compartilhamento.
- Brave, Opera, Opera GX, Vivaldi, Chromium e Arc são registrados para Native Messaging.
- No Windows 10 versão 1909 e anteriores, que não capturam áudio por aplicativo, o compartilhamento fica em silêncio enquanto um aplicativo bloqueado estiver aberto, em vez de falhar, e o popup explica o motivo.
- O popup avisa sobre sessão de Área de Trabalho Remota, falta de dispositivo de saída e que o Firefox ainda não compartilha o áudio do sistema. Uma captura que falha por não haver dispositivo de saída ativo informa `NO_AUDIO_DEVICE`.
- Um guia de compatibilidade com a matriz de Windows e navegadores.
- Novo logo e conjunto de ícones, gerados a partir de SVG por `scripts/generate-brand.mjs`. O ícone na barra mostra se a proteção está ligada, desligada, compartilhando ou precisa de atenção, e o instalador usa o mesmo ícone.
- Popup redesenhado com temas claro e escuro: uma frase de status, seções para aplicativos tocando, bloqueados e outros, busca com `/`, Permitido e Bloqueado operáveis pelo teclado, confirmação quando as regras são aplicadas e estados de carregamento e vazio.
- Silenciar corta o áudio de todo o compartilhamento de uma vez, pelo popup ou com Alt+Shift+M. O helper aceita `muteAll` em `SET_AUDIO_POLICY` e compartilha silêncio até que seja desfeito.
- Um guia de configuração abre na primeira instalação, confere a conexão com o helper ao vivo e acompanha um primeiro teste.
- Uma página de configurações com a lista de bloqueados, o atalho e um diagnóstico que pode ser copiado sem áudio nem nomes de aplicativos.
- Inglês e português do Brasil, seguindo o idioma do navegador.
- Cada aplicativo no popup mostra o próprio ícone e um medidor de nível ao vivo, vermelho quando o aplicativo está bloqueado. A versão 4 do protocolo acrescenta `GET_APP_ICONS`, `APP_ICONS`, `SET_LEVEL_METERS` e `AUDIO_LEVELS`; o helper continua aceitando a versão 3, e a extensão dispensa ícones e medidores com um helper mais antigo.
- Perfis, começando por Reunião, Jogo e Transmissão, cada um com a própria lista de bloqueio. São escolhidos no popup e gerenciados na página de configurações. Uma lista de bloqueio que já existia vira o perfil Reunião.
- Registros de decisão em `docs/adr`, em inglês e português, e uma tabela de suporte ao Windows no README que diz como cada linha foi verificada.
- Releases reproduzíveis: o helper é compilado com `/Brepro`, o zip Chromium é empacotado em ordem fixa com a data do commit, e o setup usa a data do commit nos arquivos instalados. `scripts/check-reproducible.ps1` compila tudo duas vezes e a CI falha se algum arquivo diferir. As notas da release listam os hashes dos helpers e as ferramentas usadas.

### Corrigido

- Um aplicativo permitido que tem uma sessão de áudio mas está em silêncio é capturado antes de começar a tocar, então o primeiro som não é cortado.
- O helper usa menos CPU durante o compartilhamento, porque varre os processos a cada 5 segundos em vez de a cada segundo.

## [0.3.2] - 2026-09-30

### Corrigido

- Bloquear um aplicativo deixa de trocar o mix compartilhado por uma captura separada de cada aplicativo permitido. Uma única árvore de processo permanece numa exclusão, e mudanças rápidas de policy deixam de encerrar a captura.

## [0.3.1] - 2026-09-30

### Corrigido

- O áudio compartilhado contínuo deixa de ser cortado pelo silêncio que o mixer inseria quando andava na frente da captura. A reprodução espera um buffer curto para o jitter do transporte não virar buraco.

### Adicionado

- Traduções em português brasileiro da documentação para usuários e contribuidores. O inglês continua sendo o idioma canônico.

## [0.3.0] - 2026-09-30

### Adicionado

- Filtro por aplicativo do áudio de compartilhamento de tela no navegador, no Windows, sem mudar a reprodução local.
- Um helper nativo, `shareguard-native.exe`, compartilhado por Chrome, Edge e Firefox via Native Messaging.
- Builds da extensão Chromium e Firefox a partir de uma base TypeScript.
- Um instalador por usuário que registra o host nativo para Chrome, Edge e Firefox e copia a extensão Chromium para `%LOCALAPPDATA%\ShareGuard\Extension\Chromium`.
- Pacotes de GitHub Release `ShareGuard-Setup-vX.Y.Z-x64.exe`, `ShareGuard-Chromium-vX.Y.Z.zip` e, quando a assinatura unlisted da Mozilla está configurada, `ShareGuard-Firefox-vX.Y.Z.xpi`.

[Unreleased]: https://github.com/UnkoynX777/shareguard/compare/v0.4.0...HEAD
[0.4.0]: https://github.com/UnkoynX777/shareguard/releases/tag/v0.4.0
[0.3.2]: https://github.com/UnkoynX777/shareguard/releases/tag/v0.3.2
[0.3.1]: https://github.com/UnkoynX777/shareguard/releases/tag/v0.3.1
[0.3.0]: https://github.com/UnkoynX777/shareguard/releases/tag/v0.3.0
