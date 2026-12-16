[English](./0004-private-page-channel.md) | Português (Brasil)

# 4. Um canal privado com a página e compartilhamentos ligados ao seletor do navegador

Situação: Aceita

## Contexto

O gancho que troca o áudio compartilhado roda no mundo principal da página, ao lado dos scripts do próprio site. Por `window.postMessage`, qualquer script da página poderia iniciar um compartilhamento ou ler frames de áudio.

## Decisão

- Os dois content scripts rodam em `document_start`. O gancho no mundo MAIN cria um `MessageChannel` e entrega uma porta ao content script isolado num evento síncrono, antes de qualquer script da página. O content script aceita uma única porta, só nessa primeira tarefa, e nunca lê `window.postMessage`.
- O gancho guarda o `getDisplayMedia` original do navegador, `Promise.prototype.then` e os métodos de stream e faixa de que precisa, de antes dos scripts da página. `begin-share` só é enviado para um stream que o seletor do navegador resolveu.
- Uma aba compartilhada mantém o próprio áudio, decidido pela `displaySurface` da faixa de vídeo. Telas e janelas sempre passam pelo helper.

## Alternativas consideradas

- `window.postMessage` com verificação de origem. Rejeitado: todo script daquela origem passa na verificação.
- Criar a faixa protegida no background. Rejeitado: uma faixa criada ali não entra no `MediaStream` da página.

## Consequências

- Scripts da página não conseguem iniciar um compartilhamento nem ler áudio. Os testes cobrem uma página que tenta `begin-share` sem seletor.
- O PCM é decodificado no mundo isolado e transferido ao AudioWorklet sem cópias na thread principal da página.
