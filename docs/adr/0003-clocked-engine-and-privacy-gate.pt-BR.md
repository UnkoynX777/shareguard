[English](./0003-clocked-engine-and-privacy-gate.md) | Português (Brasil)

# 3. Um mixer com relógio e um atraso de privacidade de 60 ms

Situação: Aceita

## Contexto

Misturar conforme os dados chegavam fazia o compartilhamento engasgar quando uma fonte atrasava, e um aplicativo bloqueado que abria durante o compartilhamento podia ser ouvido até a próxima varredura excluí-lo.

## Decisão

- A thread de mistura roda num timer de alta resolução de 20 ms. Cada fonte tem o próprio buffer de jitter, que espera, faz fade, corta excesso e absorve a deriva de relógio em um frame por pacote.
- O áudio misturado passa por uma linha de atraso de 60 ms. Quando um aplicativo bloqueado cria uma sessão de áudio que o grafo atual capturaria, o privacy gate silencia os 60 ms ainda não enviados e todos os pacotes seguintes até o grafo deixar de capturar aquele processo.
- A página toca a partir de um buffer de AudioWorklet que mira 160 ms e acompanha o relógio do helper com correção de taxa de no máximo 0,1 por cento.

## Alternativas consideradas

- Latência menor sem a linha de atraso. Rejeitado: vazaria o primeiro som de um aplicativo bloqueado.
- Varrer processos a cada segundo em vez de observar sessões. Rejeitado: ainda lento demais para impedir o vazamento, e custava cerca de 3,5 por cento de um núcleo.

## Consequências

- O áudio sai do helper com 60 ms de atraso, e um aplicativo bloqueado que abre no meio do compartilhamento custa um silêncio curto (150 a 200 ms no harness) em vez de um vazamento.
- As estatísticas (`STATS`) ficam sempre ligadas, então um engasgo pode ser diagnosticado sem build de depuração.
