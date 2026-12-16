[English](./0011-profiles-in-the-extension.md) | Português (Brasil)

# 11. Os perfis ficam na extensão, regras por site ficam de fora

Situação: Aceita

## Contexto

As pessoas bloqueiam aplicativos diferentes numa reunião, numa transmissão de jogo ou numa aula. O helper deve continuar simples e receber uma única lista.

## Decisão

- Um perfil é um nome e uma lista de bloqueio. As regras guardam `profiles` e `activeProfile`; `blockedApplications` é sempre a lista do perfil ativo, então o helper e o código de política não mudam.
- Escolher um perfil aplica a lista dele na hora, inclusive durante um compartilhamento. Até 8 perfis. Uma lista que já existia vira o perfil Reunião.
- Regras por site não foram implementadas. Elas criariam uma segunda fonte de verdade para a política e dificultariam saber o que um compartilhamento leva.

## Alternativas consideradas

- Enviar todos os perfis ao helper. Rejeitado: o helper só precisa da lista que está valendo.

## Consequências

- Os perfis ficam no `storage.local` com o resto das regras e nunca saem do computador.
