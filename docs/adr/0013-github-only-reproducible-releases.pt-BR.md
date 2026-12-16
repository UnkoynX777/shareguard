[English](./0013-github-only-reproducible-releases.md) | Português (Brasil)

# 13. Distribuir só pelo GitHub, sem assinatura, com builds reproduzíveis

Situação: Aceita

## Contexto

O ShareGuard tem um helper nativo e uma extensão de navegador que precisam combinar entre si. As lojas dos navegadores revisam a extensão, mas não o helper, e uma página na loja criaria um segundo canal de release para manter em dia com o setup. A assinatura de código exige um certificado pago ou um patrocinador, renovações e uma etapa de assinatura da qual o projeto não quer depender. Quem executa um setup sem assinatura precisa de outra forma de confiar nele.

## Decisão

- As releases saem só nas Releases do GitHub: o setup, o zip Chromium e, quando a Mozilla assina, o pacote do Firefox. Não há página em loja nem assinatura de código.
- Toda release pode ser recompilada byte a byte a partir da tag. O helper é compilado com `/Brepro`, o zip é empacotado em ordem fixa com a data do commit, e o setup usa a data do commit nos arquivos instalados.
- A CI compila o mesmo commit duas vezes e falha se algum arquivo diferir. As notas da release listam os hashes dos dois helpers e as ferramentas usadas.

## Alternativas consideradas

- Chrome Web Store, Edge Add-ons e um complemento listado no Firefox. Rejeitado: o helper continua precisando do setup, então a loja só move parte da instalação, e dois canais podem se desencontrar.
- Assinatura de código com certificado ou programa patrocinado. Rejeitado: uma dependência externa a cada release, enquanto uma build reproduzível permite a qualquer pessoa conferir que um arquivo veio do código público.

## Consequências

- O Windows SmartScreen pode avisar antes de o setup rodar, e os navegadores Chromium carregam a extensão no modo de desenvolvedor. O guia de instalação explica os dois casos.
- O Firefox continua exigindo a assinatura da Mozilla para instalar qualquer coisa, então o pacote dele é assinado para distribuição própria, sem página na loja. Esse é o único arquivo da release que não pode ser recompilado.
- Outra versão do MSVC gera outro helper, por isso as notas da release dizem qual compilador foi usado.
