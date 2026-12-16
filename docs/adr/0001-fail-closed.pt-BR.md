[English](./0001-fail-closed.md) | Português (Brasil)

# 1. Falhar fechado quando a proteção não pode ser garantida

Situação: Aceita

## Contexto

O ShareGuard existe para que quem assiste nunca ouça um aplicativo bloqueado. A captura pode falhar de muitas formas: o helper não está instalado ou encerra, uma captura de process loopback não abre, o dispositivo de saída some, o protocolo não bate. Toda falha precisa de uma resposta previsível.

## Decisão

- Com a proteção ligada, se o ShareGuard não consegue aplicar a lista de bloqueio, a faixa de áudio compartilhada é removida e o vídeo continua. O som no computador nunca é alterado.
- O helper nunca volta para a mistura completa do sistema enquanto um bloqueio deveria valer. Uma exclusão que falha é um erro, não um motivo para capturar tudo.
- Com a proteção desligada e sem helper, o áudio original é mantido, porque nada é prometido nesse estado.
- O ShareGuard nunca acrescenta uma faixa de áudio que o site não pediu, e cancelar o seletor devolve o erro do próprio navegador.

## Alternativas consideradas

- Manter o áudio original e avisar. Rejeitado: um segundo vazado de uma conversa privada é justamente a falha que o produto precisa evitar.
- Encerrar o compartilhamento inteiro. Rejeitado: pune a pessoa por um problema que só afeta o áudio.

## Consequências

- Algumas falhas geram um compartilhamento em silêncio. O popup e uma notificação explicam o motivo em linguagem simples.
- A recuperação vem antes da falha: um helper que encerra no meio do compartilhamento é reiniciado por até 5 segundos enquanto a página toca silêncio na mesma faixa.
