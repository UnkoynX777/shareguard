[English](./0006-apply-before-save.md) | Português (Brasil)

# 6. Aplicar as regras no helper antes de salvá-las

Situação: Aceita

## Contexto

As regras eram salvas primeiro e enviadas depois. Se o helper estava lento ou ocupado, o popup mostrava um bloqueio que o compartilhamento ainda não tinha.

## Decisão

- Cada mudança envia um `SET_AUDIO_POLICY` completo com uma revisão crescente. O helper guarda só a mais recente.
- O popup mostra Aplicando até `AUDIO_POLICY_APPLIED` informar aquela revisão como estável, e só então as regras são salvas.
- Se o helper não confirmar em 8 segundos, as regras são salvas mesmo assim, o popup avisa, e o próximo handshake as aplica.
- Um service worker reiniciado lê as regras salvas antes de qualquer handshake, então nunca age com os valores padrão.

## Alternativas consideradas

- Salvar primeiro e confiar no helper. Rejeitado: a tela mostraria uma proteção que não está valendo.

## Consequências

- Uma mudança que o helper confirma aparece como Regras aplicadas; uma que ele não confirma nunca aparece como aplicada.
