[English](./0002-process-loopback-strategies.md) | Português (Brasil)

# 2. Capturar com process loopback do WASAPI e um conjunto pequeno de estratégias

Situação: Aceita

## Contexto

O Windows captura o áudio de uma árvore de processos, ou tudo menos uma árvore, pela ativação de process loopback. Ele não exclui várias árvores numa mesma captura. Capturar por aplicativo e misturar custa mais e muda o tempo do áudio.

## Decisão

- `AudioPolicyEngine` é o único código que escolhe a estratégia: `SystemLoopback` (tudo menos o helper) quando nada bloqueado está rodando, `SingleProcessExclusion` quando uma árvore bloqueada roda, `AllowedProcessMix` (uma captura de inclusão por árvore permitida com sessão de áudio) quando os bloqueios abrangem várias árvores, e `Muted` quando nada mais é seguro.
- A identidade é o nome do executável em minúsculas, nunca um PID, então a regra sobrevive a reinícios e cobre todos os processos daquele executável.
- Várias exclusões nunca são somadas, porque cada uma ainda contém o áudio permitido.

## Alternativas consideradas

- Sempre misturar os aplicativos permitidos. Rejeitado: mais capturas, mais CPU, e o primeiro som de um aplicativo que abre depois se perderia.
- Um cabo de áudio virtual. Rejeitado: exige driver e muda o que a pessoa ouve.

## Consequências

- As trocas de estratégia são planejadas numa thread de controle e publicadas como um grafo; a thread de mistura nunca se reconstrói sozinha.
- O harness de áudio prova cada estratégia com tons sintéticos a cada release.
