[English](./BUILDING.md) | Português (Brasil)

# Compilação

Os comandos abaixo são executados na raiz do repositório, salvo quando o passo diz o contrário.

## Requisitos

- Windows 10 ou 11, 64 bits
- Visual Studio 2022 ou mais recente com a carga de trabalho Desktop development with C++, o Windows SDK e as ferramentas de build ARM64 para builds ARM64
- CMake 3.25 ou mais recente. O CMake do Visual Studio basta quando vem com essa carga de trabalho
- vcpkg. Defina `VCPKG_ROOT` ou use a cópia que vem com o Visual Studio
- Node.js 22 ou mais recente
- Inno Setup 6.7, só para o instalador

`native/CMakeLists.txt` interrompe a configuração quando o compilador não é o MSVC.

## Conferência da versão

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\check-version.ps1
```

Isso imprime a versão compartilhada, hoje `0.3.2`, ou falha quando estes arquivos discordam de `VERSION`:

- `VERSION`
- `extension/manifests/manifest.base.json`
- `extension/package.json`
- `native/CMakeLists.txt`
- `native/src/messaging/Protocol.hpp`
- `installer/shareguard.iss`

Altere `VERSION` e depois rode `scripts/apply-version.ps1`. Não edite os outros cinco à mão.

## Helper nativo

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\build-native.ps1
```

O script encontra o Visual Studio com `vswhere`, carrega o ambiente de desenvolvedor e compila um preset de `native/CMakePresets.json`. O vcpkg instala as dependências de teste a partir de `native/vcpkg.json`.

| Comando | Saída |
| --- | --- |
| `build-native.ps1` | `native\build\x64\Release\shareguard-native.exe` |
| `build-native.ps1 -Test` | A mesma build, depois os testes unitários |
| `build-native.ps1 -Preset x64-asan -Test` | Build Debug com AddressSanitizer, depois os testes unitários |
| `build-native.ps1 -Preset arm64` | `native\build\arm64\Release\shareguard-native.exe` |
| `build-native.ps1 -Preset arm64 -Test` | A mesma build ARM64, depois os testes unitários, só num computador ARM64 |

Sem o script, num prompt de desenvolvedor dentro de `native`:

```text
cmake --preset x64
cmake --build --preset x64-release
ctest --preset x64-release
```

Os testes unitários ficam em `native/tests` e usam doctest.

Uma captura que não usa navegador:

```powershell
.\native\build\x64\Release\shareguard-native.exe --capture-wav .\filtered.wav --seconds 5 --block App.exe --debug
```

`--block` pode se repetir. `--seconds` fica limitado a 1..30. O WAV é PCM estéreo a 48 kHz. Os logs de debug vão para stderr e, com debug ligado, para `%LOCALAPPDATA%\ShareGuard\shareguard.log`. Amostras de áudio não entram no log. `SHAREGUARD_DEBUG` também liga o log de debug.

Um relatório do que este computador suporta:

```powershell
.\native\build\x64\Release\shareguard-native.exe --probe
```

Ele imprime um objeto JSON: o build e a arquitetura do Windows, cada dispositivo de saída ativo com seu formato de mixagem e suas sessões de áudio, e um teste curto de três capturas (o mix do sistema, process loopback excluindo o próprio helper e process loopback incluindo só o helper). Cada captura informa a taxa de frames e o nível de pico. Nenhum áudio é salvo.

### Harness de áudio

`scripts/audio-harness.ps1` mede se um aplicativo bloqueado chega ao áudio capturado. Ele copia o helper com três nomes e os usa como aplicativos de teste, cada um tocando um tom baixo: 500 Hz e 2600 Hz são permitidos, 1200 Hz é bloqueado. Ele grava a saída filtrada com `--capture-wav` e então `scripts/analyze-wav.mjs` informa, a cada 20 ms, quais tons estão presentes.

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\audio-harness.ps1 -Scenario steady
powershell -ExecutionPolicy Bypass -File .\scripts\audio-harness.ps1 -Scenario late-start
powershell -ExecutionPolicy Bypass -File .\scripts\audio-harness.ps1 -Scenario mix
powershell -ExecutionPolicy Bypass -File .\scripts\audio-harness.ps1 -Scenario device
powershell -ExecutionPolicy Bypass -File .\scripts\audio-harness.ps1 -Scenario resume
powershell -ExecutionPolicy Bypass -File .\scripts\audio-harness.ps1 -Scenario legacy
powershell -ExecutionPolicy Bypass -File .\scripts\audio-harness.ps1 -Scenario mute
```

| Cenário | O que faz |
| --- | --- |
| `steady` | Os três tons tocam antes de a captura começar |
| `late-start` | O tom bloqueado começa dois segundos depois do início da captura. Um silêncio de até 300 ms é aceito enquanto o privacy gate fecha e a exclusão começa |
| `mix` | Acrescenta um segundo tom bloqueado em 900 Hz, então duas árvores de processos ficam bloqueadas e o helper mistura cada aplicativo permitido separadamente |
| `device` | O tom bloqueado fica em silêncio e o tom de 2600 Hz toca numa saída que não é a padrão, então a captura precisa gravar todos os dispositivos |
| `resume` | Como `mix`, mas o aplicativo de 2600 Hz abre a sessão de áudio na hora e começa a tocar dois segundos depois |
| `legacy` | Simula o Windows 10 versão 1909 e anteriores, que não capturam por aplicativo. Há um tom bloqueado tocando, então o compartilhamento precisa ficar em silêncio |
| `mute` | A captura recebe o pedido de silenciar tudo, como faz o botão Silenciar, então nenhum tom pode ser ouvido |

Os tons tocam no dispositivo de saída padrão, então você os ouve. Pause outros áudios antes. O analisador compara cada tom bloqueado com duas frequências não usadas (1700 Hz e 3500 Hz), para que um trecho curto de outro som não seja apontado como vazamento. O relatório mostra, por tom, quando ele esteve presente, o nível e as quedas. O código de saída é 0 só quando nenhum tom bloqueado vazou, nenhum tom permitido faltou e não houve quedas.

## Extensão

```powershell
cd extension
npm ci
npm run typecheck
npm run lint
npm run format:check
npm test
npm run build
npm run lint:firefox
```

`npm run build` grava:

- `extension/dist/chromium`
- `extension/dist/firefox`

A build falha se a chave do manifesto Chromium não produzir o ID `bdkcdhphggeglifemnakdlcfbhcoempk`, ou se o ID do Firefox não for `shareguard@shareguard.local`. Esses IDs são os que o host nativo aceita.

O zip Chromium para o usuário é separado:

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\package-release.ps1
powershell -ExecutionPolicy Bypass -File .\scripts\validate-packages.ps1
```

Isso grava `release/ShareGuard-Chromium-v0.3.2.zip`. Dentro dele, `ShareGuard-Chromium/manifest.json` é a raiz da extensão. `extension/dist/firefox` continua sendo a build de desenvolvimento sem assinatura. Ela não se chama `ShareGuard-Firefox-vX.Y.Z.xpi`.

Também existem `npm run build:chromium`, `npm run build:firefox`, `npm run dev:chromium` e `npm run dev:firefox`.

`npm test` roda as suítes Vitest de `extension/test`. Elas não abrem um navegador.

`npm run lint` roda o ESLint. `npm run format:check` confere a formatação do Prettier e `npm run format` a aplica. O código nativo usa `clang-format` com o `.clang-format` do repositório.

`npm run lint:firefox` roda `web-ext lint` em `extension/dist/firefox`.

## Instalador

Compile antes a extensão e os dois helpers nativos, `build-native.ps1` e `build-native.ps1 -Preset arm64`. O setup leva os dois e instala o que corresponde ao Windows. Ele também copia `extension/dist/chromium`. Depois, com o Inno Setup 6 instalado:

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\compile-installer.ps1
```

O resultado é `installer\Output\ShareGuard-Setup-v0.3.2.exe`. A versão no nome do arquivo vem de `AppVersion` em `installer/shareguard.iss`. `scripts\compile-installer.ps1` chama `scripts\install-inno-setup.ps1`, que instala a versão fixada do Inno Setup depois de conferir o SHA-256 quando ela não existe.

A CI roda `scripts\test-installer.ps1` em cada runner. Ele instala o setup em modo silencioso, confere a arquitetura do helper, os manifestos, as chaves de registro dos navegadores que encontra e uma resposta `HELLO` do helper instalado, depois desinstala e confere que nada do ShareGuard ficou. Ele altera o registro do usuário atual, então se recusa a rodar fora da CI.

## Builds reproduzíveis

Duas builds do mesmo commit, com as mesmas ferramentas, geram os mesmos arquivos, byte a byte:

- O helper é compilado e linkado com `/Brepro`, então o executável não carrega o horário da build.
- `scripts/pack-zip.mjs` grava o zip Chromium com as entradas em ordem fixa, sem compressão e com a data do commit. `scripts/source-date.ps1` lê essa data do Git, ou de `SOURCE_DATE_EPOCH` quando definida.
- `scripts/compile-installer.ps1` passa a data do commit ao setup, que a usa em todos os arquivos instalados em vez do horário em que eles foram gerados.

`scripts/check-reproducible.ps1` compila a extensão duas vezes, empacota o zip duas vezes, compila cada helper de novo numa pasta separada e compila o setup duas vezes, renovando as datas dos arquivos entre uma e outra. Ele falha se algum arquivo diferir. A CI o roda no Windows Server 2025 para x64 e ARM64.

```powershell
powershell -ExecutionPolicy Bypass -Command "& .\scripts\check-reproducible.ps1 -Presets x64,arm64"
```

Para conferir uma release publicada, faça checkout da tag e compile com as ferramentas que as notas listam: a versão do MSVC, o Node e o Inno Setup 6.7.3. Depois compare `SHA256SUMS.txt` com o seu setup e o seu zip, e os hashes dos helpers nas notas com `native\build\x64\Release\shareguard-native.exe` e o de ARM64. Outra versão do MSVC gera outro helper. O pacote assinado do Firefox não pode ser recompilado, porque a assinatura da Mozilla faz parte do arquivo.

## Build de release

O workflow de release, numa tag como `v0.3.2`, confere a versão, compila a extensão, empacota o zip Chromium, valida os IDs, assina o Firefox quando `AMO_JWT_ISSUER` e `AMO_JWT_SECRET` estão definidos, compila o helper nativo e então o setup. Uma tag como `v0.3.2-beta.1` é publicada como pre-release e ainda precisa corresponder ao `VERSION` `0.3.2`.

Nomes publicados:

- `ShareGuard-Setup-v0.3.2.exe`
- `ShareGuard-Chromium-v0.3.2.zip`
- `ShareGuard-Firefox-v0.3.2.xpi` só quando a assinatura da Mozilla deu certo
- `SHA256SUMS.txt`

As notas da release também listam o SHA-256 dos dois helpers dentro do setup e as ferramentas usadas, para que a build possa ser repetida.

Se os segredos de assinatura não existirem, o workflow ainda publica o setup e o zip Chromium, e as notas da release dizem que o pacote do Firefox para o usuário não está disponível. Se a assinatura for tentada e falhar, a release não é criada. Um arquivo sem assinatura nunca é enviado como `ShareGuard-Firefox-vX.Y.Z.xpi`.
