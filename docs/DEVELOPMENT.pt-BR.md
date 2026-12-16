[English](./DEVELOPMENT.md) | Português (Brasil)

# Desenvolvimento

Compile o helper e a extensão primeiro. Veja [Compilação](./BUILDING.pt-BR.md).

## Organização

```text
native/src          helper: motor e captura de áudio, processos, mensagens, utilitários Win32
native/tests        testes unitários com doctest
extension/src       background, gancho da página, relay de conteúdo, popup, guia de instalação e configurações, kit de UI, código compartilhado
extension/test      testes Vitest, com navegador e helper falsos
extension/manifests manifest.base.json e os overrides de Chromium e Firefox
extension/scripts   esbuild e a junção dos manifestos
protocol            messages.json, a única definição do protocolo
brand               fontes SVG de todos os ícones
installer           script do Inno Setup
scripts             builds, geração de código, harness de áudio, conferência de versão e docs, empacotamento, registro do host de desenvolvimento
docs/adr            registros de decisão
```

`extension/src/protocol/generated.ts` e `native/src/messaging/generated` vêm de `node scripts/generate-protocol.mjs`, e todo PNG e `installer/shareguard.ico` vêm de `node scripts/generate-brand.mjs`. Mude as fontes e rode o script; nunca edite a saída. Os motivos das escolhas maiores estão nos [registros de decisão](./adr/README.pt-BR.md).

`extension/src/platform/browser` é a fronteira com o navegador. Chrome e Edge usam `ChromiumAdapter`. O Firefox usa `FirefoxAdapter`. Não há um adapter separado para o Edge.

O manifesto Chromium contém uma chave pública da extensão. Essa chave fixa o ID da extensão descompactada em `bdkcdhphggeglifemnakdlcfbhcoempk`. Não é uma credencial privada. Não a troque, a menos que também mude `allowed_origins` do host nativo.

## Native Messaging numa máquina de desenvolvimento

O instalador aponta o registro para `%LOCALAPPDATA%\ShareGuard\shareguard-native.exe`. Para um helper que você acabou de compilar:

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\install-native-host.ps1
```

Isso grava dois manifestos JSON em `%LOCALAPPDATA%\ShareGuard` e aponta os navegadores que encontrar para `native\build\x64\Release\shareguard-native.exe`, ou para a build ARM64 no Windows ARM64. `-AllBrowsers` registra todos os navegadores suportados. A tabela de navegadores fica em `scripts\browser-hosts.ps1`; mantenha-a igual à seção `[Code]` de `installer\shareguard.iss`. Rodar o instalador de novo aponta essas mesmas chaves de registro de volta para a cópia em `%LOCALAPPDATA%\ShareGuard`. Use um dos dois e reinicie os navegadores.

Para remover o registro de desenvolvimento:

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\uninstall-native-host.ps1
```

Isso remove as chaves de registro de todos os navegadores suportados, os manifestos JSON e `%LOCALAPPDATA%\ShareGuard\shareguard-native.exe`. Não apaga `native\build\x64\Release\shareguard-native.exe`.

## Carregar a extensão

Chrome e Edge, para desenvolvimento: abra `chrome://extensions` ou `edge://extensions`, ative Developer mode e carregue `extension/dist/chromium`.

A instalação do usuário carrega `%LOCALAPPDATA%\ShareGuard\Extension\Chromium`. Não aponte um navegador para `extension/dist` e para a pasta instalada ao mesmo tempo, a menos que você queira testar as duas.

Firefox, para desenvolvimento: `npm run firefox` gera o pacote do Firefox e roda o `web-ext`. Ou carregue `extension/dist/firefox/manifest.json` em `about:debugging` como complemento temporário. O Firefox descarta esse complemento ao sair. Esse caminho não é a instalação do usuário. Quem usa o produto instala `ShareGuard-Firefox-vX.Y.Z.xpi` de uma Release do GitHub depois que a Mozilla assina o arquivo.

`npm run dev:chromium` e `npm run dev:firefox` recompilam enquanto você edita. Recarregue a extensão no navegador depois de uma recompilação. Reinicie o navegador depois de substituir o executável nativo.

## Log

Passe `--debug` ao helper, ou defina `SHAREGUARD_DEBUG`. Os logs vão para stderr e para `%LOCALAPPDATA%\ShareGuard\shareguard.log`. O arquivo fica limitado a cerca de 1 MB. PCM não é registrado. Com áudio em execução, uma linha `audio capture=...` é escrita a cada dois segundos. `waits` conta quantas vezes o mixer esperou um bloco completo de 20 ms. Essa espera é normal. `drops` e um `discontinuities` que continua subindo não são. A mesma linha inclui `revision`, `coalesced`, `incremental`, `rebuilds`, `expectedStops` e `unexpected`. Um toggle de policy deve avançar `revision` e pode aumentar `coalesced` ou `incremental`. `unexpected` deve permanecer em 0. A página escreve o lado do navegador com `console.debug` durante um compartilhamento.

Para gravar o mix nativo antes do Native Messaging:

```text
shareguard-native.exe --debug --capture-wav filtered.wav --seconds 10
shareguard-native.exe --debug --tone --capture-wav filtered.wav --seconds 10
```

`--tone` toca um seno de 440 Hz, a partir de outro processo, no endpoint de renderização padrão, enquanto o helper grava o loopback. `--block App.exe` continua valendo. Nenhuma dessas flags é usada pelo host instalado.

O popup mostra os erros do helper num aviso abaixo da linha de status. As Configurações têm uma seção Diagnóstico com as versões da extensão e do helper, a build do Windows, a arquitetura, a captura por aplicativo, a sessão remota, o dispositivo de saída, a estratégia de captura e o número de aplicativos bloqueados, pronta para copiar numa issue.

## O que não acrescentar

Não trate o hostname de um site como caso especial. O gancho é `getDisplayMedia`. Não adicione um segundo executável nativo por navegador. Não envie áudio para um servidor. Este repositório não tem arquivo `.env`.
