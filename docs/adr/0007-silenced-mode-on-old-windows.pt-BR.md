[English](./0007-silenced-mode-on-old-windows.md) | Português (Brasil)

# 7. Silenciar o compartilhamento nas builds do Windows sem process loopback

Situação: Aceita

## Contexto

O Windows 10 versão 1909 e anteriores (builds abaixo de 19041) não capturam áudio por aplicativo. O instalador ainda funciona nesses sistemas.

## Decisão

- Nessas builds o helper captura o dispositivo de saída padrão só enquanto nada da lista de bloqueio está rodando. Enquanto um aplicativo bloqueado roda, ele planeja `Muted` e o compartilhamento leva silêncio até aquele aplicativo fechar.
- O helper informa `processLoopback: false` e o popup explica o modo numa frase.
- `SHAREGUARD_SIMULATE_LEGACY_WINDOWS=1` força o modo num Windows mais novo, e o cenário `legacy` do harness o comprova.

## Alternativas consideradas

- Recusar a instalação. Rejeitado: quem usa essas builds ainda pode compartilhar com segurança, só que com menos áudio.
- Compartilhar todo o áudio com um aviso. Rejeitado pela regra de falhar fechado.

## Consequências

- Um aplicativo bloqueado que abre durante o compartilhamento é silenciado quando o helper percebe o processo, então seus primeiros instantes podem chegar ao compartilhamento. O guia de compatibilidade diz isso.
