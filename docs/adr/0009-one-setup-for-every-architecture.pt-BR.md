[English](./0009-one-setup-for-every-architecture.md) | Português (Brasil)

# 9. Um instalador para x64 e ARM64 que registra só os navegadores encontrados

Situação: Aceita

## Contexto

Instaladores separados por arquitetura confundiam, e registrar todos os navegadores gravava chaves de registro para programas que não estavam instalados.

## Decisão

- `ShareGuard-Setup-vX.Y.Z.exe` leva os helpers x64 e ARM64 e instala o que combina com o Windows. O Windows de 32 bits é recusado.
- Ele registra o Native Messaging só para os navegadores Chromium e o Firefox que encontra, ou para todos quando a pessoa marca a opção. A desinstalação remove só as chaves que apontam para os próprios manifestos.
- A CI compila o instalador com um Inno Setup de versão fixa e o instala e remove no Windows Server 2022, 2025 e Windows 11 ARM64.

## Alternativas consideradas

- Empacotar em MSIX. Rejeitado por ora: hosts de Native Messaging precisam de chaves de registro e de um caminho estável fora do pacote.

## Consequências

- O instalador fica maior por levar dois helpers. Um único download serve a todo PC suportado.
