[English](./0008-firefox-stays-passive.md) | Português (Brasil)

# 8. O Firefox fica passivo até compartilhar o áudio do sistema

Situação: Aceita

## Contexto

O Firefox não devolve faixa de áudio em `getDisplayMedia` para telas e janelas (verificado no Firefox 162). Não há o que o ShareGuard filtrar.

## Decisão

- A versão para Firefox carrega, conecta ao helper e mantém as regras sincronizadas, mas não mexe nos compartilhamentos. O popup diz que o Firefox ainda não compartilha o áudio do sistema.
- O gancho passa a agir sozinho quando o Firefox devolver uma faixa de áudio, sem precisar de release nova para detectar isso.

## Alternativas consideradas

- Acrescentar uma faixa de áudio no Firefox. Rejeitado: o ShareGuard nunca inventa uma faixa que o site não recebeu.
- Abandonar o Firefox. Rejeitado: manter a versão funcionando custa pouco e já fica pronta para quando o Firefox tiver áudio.

## Consequências

- O Firefox aparece como suportado para instalação e regras, sem áudio para filtrar.
