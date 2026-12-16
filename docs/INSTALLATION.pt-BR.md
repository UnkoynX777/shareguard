[English](./INSTALLATION.md) | Português (Brasil)

# Instalação do ShareGuard

O ShareGuard no Windows tem duas partes.

1. O ShareGuard Native, instalado pelo setup do Windows.
2. A extensão do ShareGuard no navegador, adicionada depois.

O setup configura o componente nativo. Ele não instala a extensão dentro do navegador. A extensão é distribuída pelo GitHub, então o navegador pede que você a adicione.

## Antes de começar

- Windows 10 ou 11 em x64 ou ARM64. Windows de 32 bits não é suportado. O filtro por aplicativo precisa do Windows 10 versão 2004 ou mais recente; builds mais antigas usam o modo silenciado descrito em [COMPATIBILITY.pt-BR.md](./COMPATIBILITY.pt-BR.md).
- Google Chrome 116 ou mais recente, Microsoft Edge atual, Brave, Opera, Opera GX, Vivaldi, Chromium, Arc, ou Firefox 128 ou mais recente. [COMPATIBILITY.pt-BR.md](./COMPATIBILITY.pt-BR.md) diz quais foram testados.

O Firefox ESR 115 não é suportado.

Baixe somente de [github.com/UnkoynX777/shareguard/releases](https://github.com/UnkoynX777/shareguard/releases).

## Passo 1 — Instalar o ShareGuard

1. Abra a [última release](https://github.com/UnkoynX777/shareguard/releases/latest).
2. Baixe `ShareGuard-Setup-vX.Y.Z.exe`.
3. Execute e conclua o setup.

O setup não precisa de conta de administrador. Ele instala o helper nativo para o usuário atual do Windows, a build ARM64 no Windows ARM64, e copia os arquivos da extensão Chromium para:

```text
%LOCALAPPDATA%\ShareGuard\Extension\Chromium
```

O setup registra o helper só para os navegadores que encontra, e a última página os lista. Se você instalar outro navegador depois, rode o setup de novo, ou marque **Also register browsers that are not installed yet** durante o setup.

Na última página, o ShareGuard avisa que a extensão ainda é necessária. Deixe **Open the installation guide** marcado se quiser abrir esta página de novo.

O setup não tem assinatura de código, então o Windows SmartScreen pode dizer que protegeu o PC. Clique em **Mais informações** e depois em **Executar assim mesmo**. As builds oficiais são só os arquivos da Release do GitHub acima. Para conferir o arquivo antes de executar, compare o SHA-256 com o `SHA256SUMS.txt` dessa mesma release:

```powershell
Get-FileHash .\ShareGuard-Setup-vX.Y.Z.exe -Algorithm SHA256
```

Não execute um setup vindo de outro lugar porque apareceu um aviso, e não execute um setup vindo de outro lugar porque o aviso não apareceu.

Depois do setup, feche os navegadores por completo, inclusive qualquer ícone da bandeja, e abra o navegador de novo.

## Passo 2 — Instalar a extensão

### Chrome

Como o ShareGuard é distribuído pelo GitHub, e não por uma loja de navegador, o Chrome exige o modo de desenvolvedor para carregar a extensão manualmente.

1. Abra `chrome://extensions`.
2. Ative **Developer mode**.
3. Clique em **Load unpacked**.
4. Selecione esta pasta:

```text
%LOCALAPPDATA%\ShareGuard\Extension\Chromium
```

O atalho **ShareGuard → Install Browser Extension** no menu Iniciar abre essa pasta. Selecione a pasta em si. Não selecione um arquivo zip.

5. Fixe o ShareGuard na barra de ferramentas.
6. Abra o ShareGuard.

Mantenha essa pasta. Se você apagá-la, o Chrome deixa de ter os arquivos da extensão.

`ShareGuard-Chromium-vX.Y.Z.zip` na release é a mesma extensão. Extraia primeiro. Depois da extração, a pasta `ShareGuard-Chromium` contém `manifest.json`. Carregue essa pasta. Não carregue o zip.

### Edge

O Edge usa a mesma extensão Chromium. Não há um download separado para o Edge.

1. Instale o ShareGuard Setup.
2. Abra `edge://extensions`.
3. Ative **Developer mode**.
4. Clique em **Load unpacked**.
5. Selecione `%LOCALAPPDATA%\ShareGuard\Extension\Chromium`.
6. Fixe o ShareGuard.

### Brave, Opera, Opera GX, Vivaldi, Chromium e Arc

Esses navegadores usam a mesma extensão Chromium e os mesmos passos: abra a página de extensões, ative o **Developer mode**, clique em **Load unpacked** e selecione `%LOCALAPPDATA%\ShareGuard\Extension\Chromium`.

| Navegador | Página de extensões |
| --- | --- |
| Brave | `brave://extensions` |
| Opera e Opera GX | `opera://extensions` |
| Vivaldi | `vivaldi://extensions` |
| Chromium e Arc | `chrome://extensions` |

### Firefox

O Firefox estável não mantém uma extensão sem assinatura depois da instalação. O pacote para o usuário é `ShareGuard-Firefox-vX.Y.Z.xpi`, na Release do GitHub. Esse arquivo é assinado pela Mozilla para distribuição pelo GitHub. Não é uma listagem pública na loja.

Se as notas da release disserem que o pacote do Firefox não está disponível, não há arquivo do Firefox para instalar nessa versão.

O Firefox ainda não inclui o áudio do sistema no compartilhamento de tela, então o ShareGuard não tem o que filtrar ali. O popup avisa isso. O filtro começa sozinho quando o Firefox passar a compartilhar áudio.

1. Instale o ShareGuard Setup.
2. Baixe `ShareGuard-Firefox-vX.Y.Z.xpi` da mesma release do setup.
3. Abra o Firefox.
4. Abra **Add-ons and themes** (`about:addons`).
5. Abra o menu de configurações (a engrenagem).
6. Escolha **Install Add-on From File**.
7. Selecione `ShareGuard-Firefox-vX.Y.Z.xpi`.
8. Clique em **Add**.

Não carregue um zip e não use um complemento temporário numa instalação normal.

## Passo 3 — Conferir o ShareGuard

Abra a extensão do ShareGuard.

A primeira linha deve mostrar **Protegendo**, com os aplicativos abertos listados logo abaixo. O guia de instalação que abre depois de adicionar a extensão também deixa o primeiro passo verde quando o helper conecta.

Se aparecer isso, a instalação está concluída.

A segunda linha mostra **Sem compartilhamento** até um compartilhamento de tela começar, e depois **Compartilhando em** e o nome do site. Se o popup disser **O ShareGuard para Windows não está conectado**, veja [Solução de problemas](./TROUBLESHOOTING.pt-BR.md).

## Atualizar

Baixe o `ShareGuard-Setup-vX.Y.Z.exe` mais novo na [última release](https://github.com/UnkoynX777/shareguard/releases/latest) e execute. Ele substitui o helper nativo e os arquivos em `%LOCALAPPDATA%\ShareGuard\Extension\Chromium`. Esse caminho não muda com o número da versão, então os navegadores Chromium continuam apontando para a mesma pasta.

Depois abra a página de extensões do navegador, encontre o ShareGuard e clique em **Reload**. Reinicie o navegador se ele já estava aberto durante o setup.

A lista de bloqueio permanece no navegador.

O Firefox não atualiza a partir dessa pasta. Baixe o `ShareGuard-Firefox-vX.Y.Z.xpi` mais novo da mesma release e instale a partir do arquivo, por cima do complemento anterior.

Não há um atualizador separado.

## Desinstalar

Use Configurações do Windows, Aplicativos, ShareGuard. Também dá para usar **ShareGuard → Uninstall ShareGuard** no menu Iniciar.

Isso remove o helper nativo, os registros de Native Messaging que o setup criou, os arquivos da extensão em `%LOCALAPPDATA%\ShareGuard\Extension` e os atalhos do menu Iniciar.

Um navegador Chromium ainda pode listar o ShareGuard depois disso, porque o setup não altera o perfil do navegador. Abra a página de extensões e remova o ShareGuard ali. No Firefox, remova em **Add-ons and themes**.

## Solução de problemas

Veja [Solução de problemas](./TROUBLESHOOTING.pt-BR.md).

## Por que o ShareGuard não está nas lojas dos navegadores?

O ShareGuard é distribuído só pelo GitHub, e não há planos de colocá-lo numa loja. O código da extensão e os pacotes da release são públicos neste repositório, e cada release pode ser recompilada a partir da tag para conferir que os arquivos batem.
