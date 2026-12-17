[English](./0012-generated-brand-assets.md) | Português (Brasil)

# 12. Gerar todos os ícones a partir de dois arquivos SVG

Situação: Aceita

## Contexto

PNGs exportados à mão se afastam uns dos outros e do ícone do instalador, e os tamanhos pequenos precisam de um desenho mais simples para continuar legíveis.

## Decisão

- `brand/icon.svg` e `brand/icon-small.svg` são as fontes. `scripts/generate-brand.mjs` gera os ícones da extensão, os ícones de estado da barra e `installer/shareguard.ico` com um renderizador de versão fixa.
- A CI roda o script com `--check` e falha quando um arquivo gerado é diferente das fontes.

## Alternativas consideradas

- Versionar só o SVG e gerar no build. Rejeitado: o instalador e os pacotes da extensão precisam de arquivos fixos, e quem revisa deve ver os ícones no repositório.

## Consequências

- Trocar o logo é editar um SVG e rodar um comando.
