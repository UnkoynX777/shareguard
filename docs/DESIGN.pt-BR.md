[English](./DESIGN.md) | Português (Brasil)

# Design

Esta página descreve a aparência do ShareGuard e como as telas se comportam. A extensão tem três telas: o popup, o guia de configuração e a página de configurações. As três usam os tokens e componentes de `extension/src/ui`.

## Marca

O logo é um escudo com quatro barras de som. As duas barras de fora são curtas e as duas de dentro são altas, com um ponto entre elas. As barras representam os aplicativos que você ouve, e o espaço representa aquele que quem assiste não ouve.

As fontes são `brand/icon.svg`, para tamanhos a partir de 32 pixels, e `brand/icon-small.svg`, para 16 e 24 pixels, em que o escudo fica com duas barras para continuar legível. Todos os PNG e o ícone do instalador são gerados a partir delas:

```powershell
node scripts\generate-brand.mjs
```

O script grava os ícones da extensão, os ícones da barra para cada estado e `installer\shareguard.ico`. A CI roda o script com `--check` e falha se um arquivo gerado for diferente das fontes SVG. Edite o SVG, nunca o PNG.

| Ícone na barra | Significado |
| --- | --- |
| Escudo roxo | Proteção ligada |
| Escudo cinza | Proteção desligada |
| Ponto verde | Há um compartilhamento em andamento |
| Ponto âmbar | O helper não está instalado, está desatualizado ou informou um erro |

Com o compartilhamento silenciado, o ícone também mostra o selo vermelho MUDO.

## Cores

As cores são propriedades CSS em `extension/src/ui/tokens.css`. Os temas claro e escuro seguem a configuração do sistema por `prefers-color-scheme`. Toda cor de texto atende ao contraste WCAG AA, 4,5:1, nas superfícies em que aparece.

| Token | Claro | Escuro | Uso |
| --- | --- | --- | --- |
| `--accent` | `#5b54e8` | `#8a84ff` | Interruptores, botões principais, links, foco |
| `--success` | `#15803d` | `#4ade80` | Protegendo, indicador de áudio tocando |
| `--warning` | `#a16207` | `#fbbf24` | Reconectando, regras não confirmadas |
| `--danger` | `#c2262d` | `#f87171` | Helper ausente, compartilhamento silenciado |
| `--danger-solid` | `#c2262d` | `#dc2626` | Fundos com texto branco, como Bloqueado e Silenciar |
| `--text` | `#18181d` | `#ededf2` | Texto principal |
| `--text-muted` | `#5d5d6c` | `#a4a4b3` | Texto secundário |
| `--surface` | `#ffffff` | `#18181c` | Cartões |
| `--bg` | `#f7f7f9` | `#111114` | Fundo da página |

## Tipografia e espaçamento

O texto usa Segoe UI Variable, que vem com o Windows 11, e recorre a Segoe UI e à fonte do sistema. Código e diagnóstico usam Cascadia Mono e depois Consolas.

| Token | Tamanho |
| --- | --- |
| `--text-xs` | 11 px, títulos de seção e metadados |
| `--text-sm` | 12 px, texto secundário |
| `--text-md` | 13 px, corpo |
| `--text-lg` | 15 px, status e títulos de cartão |
| `--text-xl` | 20 px, títulos de página |

O espaçamento segue uma grade de 4 pixels, de `--space-1` (4 px) a `--space-6` (32 px). Os cantos usam `--radius-sm` (6 px), `--radius-md` (8 px) e `--radius-lg` (12 px).

As animações duram de 120 a 180 ms. Com a redução de movimento ligada no Windows, as transições e o indicador de áudio param.

## Popup

De cima para baixo:

1. O logo e o interruptor de proteção.
2. Um cartão de status com uma frase sobre o que está acontecendo. O ponto fica verde protegendo, âmbar reconectando ou com regras não confirmadas, vermelho com o helper ausente ou o compartilhamento silenciado, e cinza com a proteção desligada.
3. Um aviso de problema com uma ação, quando há problema. Helper ausente abre o guia de configuração; desatualizado abre a página de releases.
4. Durante o compartilhamento, os sites que recebem o áudio com botões Parar, e o botão Silenciar com o atalho.
5. Avisos sobre o ambiente, como uma sessão de Área de Trabalho Remota.
6. A busca e o seletor de perfil, e depois os aplicativos em três seções: Tocando agora, Bloqueados e Outros aplicativos. Cada linha mostra o ícone do próprio aplicativo, ou a primeira letra num quadrado colorido quando não há ícone, e um medidor de nível enquanto ele faz som. O medidor é verde para um aplicativo permitido e vermelho para um bloqueado, então dá para ver um aplicativo bloqueado tocando sem ouvi-lo no compartilhamento.
7. Mostrar processos em segundo plano, Configurações, Ajuda e uma linha com números de reprodução durante o compartilhamento.

Enquanto o primeiro estado carrega, o status e a lista mostram marcadores. Quando uma regra é aplicada, uma mensagem curta, Regras aplicadas, aparece e é lida pelos leitores de tela.

## Acessibilidade

- Todo controle é um botão ou campo nativo e é alcançável com Tab. O foco é sempre visível.
- Os interruptores usam `role="switch"` e `aria-checked`. Permitido e Bloqueado formam um grupo de opções: Tab chega na opção marcada e as setas a trocam.
- `/` leva à busca. Esc a limpa.
- O cartão de status e a mensagem Regras aplicadas são regiões dinâmicas. O aviso de problema é um alerta.
- Uma linha mantém o foco quando muda de seção depois de uma alteração.
- A cor nunca é o único sinal. Todo estado também tem texto.

## Textos

Todo texto visível fica em `extension/public/_locales`, em inglês (`en`) e português do Brasil (`pt_BR`). O navegador escolhe o idioma. Um teste confere que os dois arquivos têm as mesmas chaves e os mesmos marcadores. Escreva frases curtas que digam o que está acontecendo e o que fazer em seguida. Use os nomes ShareGuard e ShareGuard para Windows; a palavra helper aparece só no diagnóstico.
