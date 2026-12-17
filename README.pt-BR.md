[English](./README.md) | Português (Brasil)

<p align="center">
  <img src="extension/public/icons/icon128.png" width="96" alt="Ícone do ShareGuard">
</p>

<h1 align="center">ShareGuard</h1>

<p align="center">
  Compartilhe a tela. Deixe os aplicativos privados fora do áudio.
</p>

<p align="center">
  Filtre o áudio dos aplicativos no compartilhamento do navegador sem silenciar o que você ouve no computador.
</p>

<p align="center">
  <a href="https://github.com/UnkoynX777/shareguard/releases/latest"><img alt="Release no GitHub" src="https://img.shields.io/github/v/release/UnkoynX777/shareguard?display_name=tag"></a>
  <a href="https://github.com/UnkoynX777/shareguard/actions/workflows/ci.yml"><img alt="CI" src="https://github.com/UnkoynX777/shareguard/actions/workflows/ci.yml/badge.svg"></a>
  <a href="./LICENSE"><img alt="Licença MIT" src="https://img.shields.io/badge/license-MIT-blue"></a>
  <img alt="Windows x64" src="https://img.shields.io/badge/platform-Windows%20x64-blue">
  <img alt="Chrome, Edge e Firefox" src="https://img.shields.io/badge/browsers-Chrome%20%C2%B7%20Edge%20%C2%B7%20Firefox-blue">
</p>

<p align="center">
  <a href="https://github.com/UnkoynX777/shareguard/releases/latest"><strong>Baixar para Windows</strong></a>
  ·
  <a href="./docs/INSTALLATION.pt-BR.md">Instalação</a>
  ·
  <a href="https://github.com/UnkoynX777/shareguard/releases">Todas as releases</a>
</p>

O ShareGuard escolhe quais aplicativos do Windows entram no áudio de um compartilhamento de tela no navegador. O que você bloqueia continua tocando para você e sai do áudio enviado ao site. O vídeo permanece.

É gratuito e open source. O processamento fica no seu computador. Não há conta nem envio de áudio para um servidor do ShareGuard.

## Download

Baixe a última release do ShareGuard para Windows.

[Baixar o ShareGuard](https://github.com/UnkoynX777/shareguard/releases/latest)

Execute `ShareGuard-Setup-vX.Y.Z.exe`. Ele instala o helper nativo e copia a extensão Chromium para uma pasta fixa do usuário. Depois, adicione a extensão no navegador:

Chrome · Edge · Firefox

[Guia de instalação](./docs/INSTALLATION.pt-BR.md)

Windows 10 ou 11, 64 bits. Chrome 116 ou mais recente, Edge atual, ou Firefox 140 ou mais recente. Os arquivos oficiais estão só nessa Release do GitHub. `SHA256SUMS.txt` serve para conferir o download. O setup não tem assinatura de código, então o Windows SmartScreen pode avisar antes de executá-lo. A build é reproduzível, então qualquer pessoa pode recompilar uma release e comparar.

## O que você ouve e o que os outros ouvem

| Aplicativo | Você ouve | Quem assiste ouve |
| --- | --- | --- |
| Discord | Sim | Não, se estiver Blocked |
| Spotify | Sim | Não, se estiver Blocked |
| Jogo | Sim | Sim, enquanto estiver Allowed |
| Navegador | Sim | Sim, enquanto estiver Allowed |

Esses nomes são exemplos. O ShareGuard não trata nenhum executável de forma especial. A lista é o que está em execução.

## Recursos

- Bloquear ou permitir cada aplicativo pelo nome do executável
- O áudio local não muda
- A lista de processos acompanha o compartilhamento, com o ícone de cada aplicativo e um medidor de nível ao vivo
- Um aplicativo que abre durante o compartilhamento é silenciado antes de ser ouvido
- A regra continua valendo se o programa abrir de novo com outro PID
- Perfis, cada um com a própria lista de bloqueio
- Silenciar todo o compartilhamento com um atalho
- Falha fechado: se a proteção não pode ser garantida, quem assiste fica sem áudio em vez de ouvir o áudio errado
- Um único helper para Chrome, Edge e Firefox, em x64 e ARM64
- Loopback de processo via WASAPI, sem cabo de áudio virtual
- Sem processamento na nuvem

## Começar

1. Baixe e instale o ShareGuard na [última release](https://github.com/UnkoynX777/shareguard/releases/latest).
2. Adicione a extensão no navegador. [Guia de instalação](./docs/INSTALLATION.pt-BR.md).
3. Siga o guia que a extensão abre. O primeiro passo fica verde quando o helper conecta.
4. Abra o ShareGuard na barra de ferramentas e marque como Bloqueado o que os outros não devem ouvir.
5. Inicie um compartilhamento que inclua áudio.

## Navegadores

| Navegador | Extensão | Instalação |
| --- | --- | --- |
| Google Chrome | Chromium | Manual |
| Microsoft Edge | Chromium | Manual |
| Brave, Opera, Opera GX, Vivaldi, Chromium, Arc | Chromium | Manual, ainda não testado |
| Mozilla Firefox | Firefox | XPI assinado, sem áudio para filtrar por enquanto |

Os navegadores Chromium usam o modo de desenvolvedor e **Load unpacked** na pasta que o instalador copia. O Firefox usa o XPI assinado da mesma release, quando esse arquivo é publicado. O Firefox ESR 115 não serve. O passo a passo está no [guia de instalação](./docs/INSTALLATION.pt-BR.md).

## Windows

| Windows | Resultado | Como foi verificado |
| --- | --- | --- |
| Windows 11, x64 | Filtro por aplicativo | Todos os cenários do harness de áudio, build 26300 |
| Windows 11, ARM64 | Filtro por aplicativo | CI: build, testes unitários, instalação e remoção do setup |
| Windows Server 2022 e 2025 | Filtro por aplicativo | CI: build, testes unitários com AddressSanitizer, instalação e remoção do setup |
| Windows 10 versão 2004 a 22H2 | Filtro por aplicativo | Ainda não testado numa máquina real |
| Windows 10 versão 1909 e anteriores | Modo silenciado: o compartilhamento fica em silêncio enquanto um aplicativo bloqueado roda | Simulado no Windows 11 com o cenário `legacy` do harness |
| Windows de 32 bits | Não suportado | O setup recusa a instalação |

Área de Trabalho Remota, falta de dispositivo de saída, modo exclusivo e modo S estão em [COMPATIBILITY.pt-BR.md](./docs/COMPATIBILITY.pt-BR.md). Os motivos dessas escolhas estão nos [registros de decisão](./docs/adr/README.pt-BR.md).

## Uso

O popup abre com uma frase sobre o que está acontecendo, como Protegendo, 2 apps bloqueados, Compartilhando em meet.example. Abaixo ficam o interruptor de proteção, uma busca (a tecla `/` leva até ela) e Permitido ou Bloqueado em cada linha. Os aplicativos ficam em Tocando agora, Bloqueados e Outros aplicativos. Um executável bloqueado que está fechado continua em Bloqueados. Mostrar processos em segundo plano revela o que fica oculto por não ter janela nem áudio. Cada linha mostra o ícone do aplicativo e, enquanto ele toca, um medidor de nível que fica vermelho quando o aplicativo está bloqueado.

Perfis como Reunião, Jogo e Transmissão guardam cada um a própria lista de bloqueio. Escolha um ao lado da busca e a lista dele vale na hora, inclusive durante um compartilhamento. Em Configurações ficam os perfis, os aplicativos bloqueados, o atalho e um diagnóstico para copiar.

Um aplicativo novo entra como Permitido até o executável ser bloqueado, inclusive um que roda na bandeja sem janela. Mudar a lista durante o compartilhamento reconfigura a captura. Fechar o popup não encerra o compartilhamento.

O ícone na barra mostra o estado: roxo protegendo, cinza desligado, um ponto verde durante o compartilhamento e um ponto âmbar quando algo precisa de atenção. Durante o compartilhamento, o popup mostra cada site que recebe o áudio filtrado, com um botão Parar.

O botão Silenciar corta o áudio de todo o compartilhamento de uma vez, seja qual for a lista, e o ícone mostra MUDO. O atalho é Alt+Shift+M e funciona sem abrir o popup; a página de atalhos de extensões do navegador permite trocá-lo. O áudio volta quando o compartilhamento termina. Compartilhar uma aba do navegador mantém o áudio da própria aba; o ShareGuard filtra telas e janelas.

Se a proteção não puder ser garantida, o ShareGuard tira o áudio compartilhado e mantém o vídeo. Se o compartilhamento não tiver faixa de áudio, ele não inventa uma. Cancelar o seletor de tela devolve ao site o erro original do navegador.

## Como funciona

Uma extensão não captura o áudio de cada processo do Windows. O ShareGuard usa um helper pequeno e open source, `shareguard-native.exe`, para falar com o Windows Core Audio. O navegador inicia esse helper por Native Messaging. A extensão troca a faixa de áudio de `getDisplayMedia` por uma faixa criada na própria página. Os alto-falantes e o mixer do Windows não são alterados.

```mermaid
flowchart LR
  apps[Aplicativos do Windows] --> helper[Helper nativo]
  helper --> extension[Extensão]
  extension --> share[Compartilhamento]
```

O detalhe está em [Arquitetura](./docs/ARCHITECTURE.pt-BR.md).

## Privacidade

O ShareGuard trata nomes de aplicativos e o roteamento do áudio no seu computador. Não há conta, analytics nem telemetria. O áudio compartilhado segue para o site em que você está compartilhando, como aconteceria sem o ShareGuard, depois do filtro. Ele não é enviado a um servidor do ShareGuard.

O log do helper, quando o debug está ligado, não contém amostras de áudio.

## Compilar

Quem só vai usar o programa pode pular esta parte.

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\build-native.ps1
cd extension
npm ci
npm run build
```

[Compilação](./docs/BUILDING.pt-BR.md) · [Desenvolvimento](./docs/DEVELOPMENT.pt-BR.md) · [Como contribuir](./CONTRIBUTING.pt-BR.md)

## Problemas

Se o popup disser **O ShareGuard para Windows não está conectado**, comece por [Solução de problemas](./docs/TROUBLESHOOTING.pt-BR.md). As Configurações têm uma seção Diagnóstico que você pode copiar numa issue. Vulnerabilidades vão para [SECURITY.pt-BR.md](./SECURITY.pt-BR.md), não para uma issue pública.

## Roteiro

Já existe: filtro por aplicativo, perfis, medidores de nível, atalho para silenciar o compartilhamento, instalador por usuário no Windows para x64 e ARM64 e pacotes da extensão nas Releases do GitHub.

Não está nos planos: assinatura de código e páginas nas lojas dos navegadores. O ShareGuard sai só pelas Releases do GitHub, e toda release pode ser recompilada byte a byte a partir da tag. O pacote do Firefox só entra na release depois que a Mozilla assina essa versão, porque o Firefox não instala nada sem assinatura.

## Por que o ShareGuard não está nas lojas dos navegadores?

O ShareGuard é distribuído só pelo GitHub, e não há planos de colocá-lo numa loja. O código da extensão e os pacotes da release são públicos neste repositório, e o [registro de decisão 13](./docs/adr/0013-github-only-reproducible-releases.pt-BR.md) explica o motivo.

A documentação está disponível em inglês e português brasileiro. As regras estão em [Documentação](./docs/DOCUMENTATION.pt-BR.md).

## Licença

[MIT](./LICENSE). Criado e mantido por [UnkoynX777](https://github.com/UnkoynX777). O arquivo [LICENSE](./LICENSE) é o texto oficial da licença e permanece em inglês.
