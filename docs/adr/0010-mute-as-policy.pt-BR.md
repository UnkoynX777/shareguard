[English](./0010-mute-as-policy.md) | Português (Brasil)

# 10. Silenciar o compartilhamento como parte da política

Situação: Aceita

## Contexto

As pessoas precisam de um controle que silencie o compartilhamento na hora, por exemplo quando toca uma chamada particular. Silenciar só na página ainda enviaria o áudio até a página.

## Decisão

- `SET_AUDIO_POLICY` leva um `muteAll` opcional. O motor de política planeja `Muted` antes de qualquer outra coisa, então o helper não captura nada.
- O botão do popup e o comando Alt+Shift+M alternam o silêncio. A barra mostra o selo MUDO, e o silêncio termina junto com o compartilhamento.
- O cenário `mute` do harness prova que nenhum tom chega à captura.

## Alternativas consideradas

- Silenciar o AudioWorklet na página. Rejeitado: o áudio ainda sairia do helper e chegaria à página.

## Consequências

- O silêncio segue o mesmo caminho de aplicar antes de salvar de qualquer mudança de regra.
