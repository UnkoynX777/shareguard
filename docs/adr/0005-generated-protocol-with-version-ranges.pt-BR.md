[English](./0005-generated-protocol-with-version-ranges.md) | Português (Brasil)

# 5. Um esquema de protocolo, código gerado e faixas de versão

Situação: Aceita

## Contexto

A extensão e o helper tinham código de mensagens escrito à mão dos dois lados, e cada release precisava bater exatamente. As pessoas atualizam a extensão e o helper em momentos diferentes.

## Decisão

- `protocol/messages.json` é a única definição. `scripts/generate-protocol.mjs` escreve os validadores TypeScript e os structs, o parser e o serializador C++. A CI falha quando os arquivos gerados estão desatualizados.
- `HELLO` e `HELLO_ACK` levam uma faixa (`protocolVersion`, `minProtocolVersion`). Qualquer sobreposição funciona. Mensagens novas aumentam `protocolVersion`, e cada lado só as usa quando a versão negociada permite.
- O helper corta strings e listas nos limites do esquema antes de enviar, então um nome longo não faz a extensão rejeitar uma mensagem inteira.

## Alternativas consideradas

- Exigir releases idênticas. Rejeitado: quebrava para quem atualizava só uma das partes.
- Uma linguagem de esquema geral como Protocol Buffers. Rejeitado: uma dependência e uma etapa de build para um protocolo JSON pequeno.

## Consequências

- A versão 4 acrescentou ícones e medidores de nível, e o helper continua aceitando a versão 3.
- Os dois lados validam toda mensagem recebida; uma mensagem inválida recebe `INVALID_MESSAGE` e a conexão continua aberta.
