# <!-- name -->SimCityBusiness<!-- /name -->

[English](README.md) · [Français](README.fr.md) · [Español](README.es.md) · [Deutsch](README.de.md) · [Italiano](README.it.md)

**Organize seus agentes de IA e cuide da sua empresa de A a Z.**

Um programa gratuito e de código aberto, instalado no seu computador. Cada um dos seus agentes de IA tem seu posto e sua mesa, eles passam o trabalho entre si, preparam tudo, e você diz sim ou não. Você vê a empresa inteira de uma vez, como um prédio visto de cima.

Mensagens, redes sociais e faturas estão a caminho: ainda não existem.

![Uma sequência curta: um trabalho pronto é lido e aprovado, um chefe traz uma pergunta e depois uma página web volta para correção](docs/images/play.gif)

Versão inicial. A empresa de demonstração funciona do começo ao fim e não precisa de IA, chave, conta nem rede: os trabalhos dela são textos de exemplo escritos de antemão. O trabalho real com a sua própria chave de API é possível, mas até agora só foi testado em quatro tarefas curtas; nesse caso a Anthropic cobra de você. Os planos Claude Max, Ultra e Team [incluem crédito de API todo mês](https://platform.claude.com/docs/en/about-claude/api-credits-for-subscribers) (página em inglês). As imagens são da versão em inglês.

Duas coisas para saber antes de começar. **Ninguém usou ainda em um computador Windows de verdade**: lá só rodam nossos testes automáticos. E nenhum falante nativo revisou os textos em espanhol, alemão, italiano e português do Brasil. Se algo quebrar ou soar errado, abra uma issue.

## Para que serve

Você passa uma missão, um colega da equipe assume, pergunta quando algo não está claro e traz o resultado. Você lê, salva os arquivos se quiser, e aprova, pede correção ou descarta. O que você aprova fica no caderno, na página Trabalhos.

<!-- install -->
## Começar em dois minutos

**Você precisa** de macOS 13 ou mais novo, Windows 10 ou 11 de 64 bits, ou um Linux de 64 bits com área de trabalho. Não inicia? Veja [Não inicia](docs/TROUBLESHOOTING.pt-BR.md).

### O aplicativo, para Mac, Windows e Linux

Ele tem a própria janela: sem Node.js, sem terminal e sem navegador para abrir. Baixe o arquivo do seu computador. [docs/DESKTOP.md](docs/DESKTOP.md) (em inglês) explica como os arquivos são gerados.

| Seu computador | Arquivo |
|---|---|
| Mac com chip da Apple | [`SimCityBusiness-mac-apple-silicon.dmg`](https://github.com/Datch06/simcitybusiness/releases/latest/download/SimCityBusiness-mac-apple-silicon.dmg) |
| Mac com processador Intel | [`SimCityBusiness-mac-intel.dmg`](https://github.com/Datch06/simcitybusiness/releases/latest/download/SimCityBusiness-mac-intel.dmg) |
| Windows (um computador com processador ARM usa o mesmo arquivo) | [`SimCityBusiness-windows.exe`](https://github.com/Datch06/simcitybusiness/releases/latest/download/SimCityBusiness-windows.exe) |
| Linux, Intel ou AMD: Debian, Ubuntu e parecidos | [`SimCityBusiness-linux.deb`](https://github.com/Datch06/simcitybusiness/releases/latest/download/SimCityBusiness-linux.deb) |
| Linux, Intel ou AMD: os outros sistemas | [`SimCityBusiness-linux.tar.gz`](https://github.com/Datch06/simcitybusiness/releases/latest/download/SimCityBusiness-linux.tar.gz) |

[Todas as versões e as impressões digitais dos arquivos](https://github.com/Datch06/simcitybusiness/releases).

Nada está assinado ainda: o computador avisa você na primeira vez. Só aceite um arquivo obtido neste repositório.

- **Mac:** abra o arquivo `.dmg`, arraste o programa para **Aplicativos** e abra por lá. Uma mensagem diz que a Apple não pôde verificar o programa. Feche sem apertar o botão azul, que manda o programa para o Lixo. Depois abra **Ajustes do Sistema**, **Privacidade e Segurança**, aperte **Abrir Mesmo Assim**, outra vez na janela seguinte, e confirme com o Touch ID ou a senha do seu Mac: isso é normal.
- **Windows:** abra o arquivo. Espere “O Windows protegeu o computador”: aperte **Mais informações** e depois **Executar assim mesmo**. **Vimos esse aviso em uma máquina do GitHub, em inglês, ainda não em um PC de verdade.** A instalação não pede administrador.
- **Linux:** no caso do `.deb`, clique duas vezes, ou digite `sudo apt install ./SimCityBusiness-linux.deb` em um terminal aberto ao lado dele. No caso do `.tar.gz`, descompacte onde ele vai ficar e execute `start.sh`; `add-to-menu.sh` põe o programa no seu menu. Em um Ubuntu recente, o `.tar.gz` pede uma vez dois comandos com senha de administrador, e diz quais são. Nada disso foi visto em um computador de verdade.

Por enquanto só máquinas automáticas instalaram e abriram o aplicativo, em um Mac com chip da Apple e em um Windows com processador Intel ou AMD. O arquivo para Mac com Intel nunca foi aberto, e o do Windows nunca foi testado em um processador ARM. Uma máquina do GitHub, com Ubuntu e uma tela virtual, instalou, abriu e removeu os arquivos de Linux. **Ninguém os testou em um computador de verdade**, nem no Debian nem em outro sistema, e nenhum arquivo é publicado para Linux em ARM.

**Uma versão nova:** escolha **Procurar uma nova versão** no menu (no Windows e no Linux, aperte Alt para vê-lo): abre a página das versões. Instale o arquivo novo por cima do antigo: a sua empresa não está dentro do programa, então ela fica.

**Onde fica a sua empresa:** em `~/.simcitybusiness/demo` no Mac, `%USERPROFILE%\.simcitybusiness\demo` no Windows, com a sua chave de API, se você informou uma. O aplicativo fica nessa pasta, inclusive no trabalho real.

**Para remover o programa:** no Mac, mova `SimCityBusiness.app` de Aplicativos para o Lixo. No Windows, abra **Configurações**, **Aplicativos**, procure <!-- name -->SimCityBusiness<!-- /name --> e escolha **Desinstalar**. A sua empresa fica. Para apagar também, exclua a pasta `.simcitybusiness` da sua pasta pessoal. A janela ainda guarda os próprios ajustes em `~/Library/Application Support/SimCityBusiness` ou `%APPDATA%\SimCityBusiness`. No Linux, com o `.deb`, `sudo apt remove simcitybusiness`; com o `.tar.gz`, execute `add-to-menu.sh --remove` e depois apague a pasta dele. Lá a empresa também fica em `~/.simcitybusiness/demo`, e os ajustes da janela em `~/.config/SimCityBusiness`.

**No celular:** a demonstração como página web ([no README em inglês](README.md#the-demo-as-a-web-page)) está no ar: [simcitybusiness.com/play](https://simcitybusiness.com/play/). O celular não roda os agentes.

### Com Node.js, sem o aplicativo

Você precisa do [Node.js](https://nodejs.org/) 20 ou mais novo. O programa em si não tem nada para instalar.

### Sem git, com dois cliques

1. Na página deste repositório, aperte o botão verde **Code** e depois **Download ZIP**.
2. Descompacte o arquivo. No Windows, clique com o botão direito e escolha **Extrair Tudo**: o programa não abre de dentro do ZIP.
3. Na pasta, clique duas vezes em `Start on Mac.command` ou em `Start on Windows.bat`. No Linux, clique com o botão direito em `start.sh` e escolha **Executar como um programa**, se o seu gerenciador de arquivos oferecer, ou digite `sh start.sh` em um terminal aberto nessa pasta.

Abre uma janela de texto e depois o navegador, com a demonstração. Fechar a janela de texto encerra o programa. Se o Node.js faltar ou for antigo demais, a janela diz onde conseguir: nada é baixado nem instalado por você.

O endereço que a janela mostra é a sua entrada: ele termina com um segredo do seu computador, não o compartilhe. Depois que ele deixa o seu navegador entrar, ali basta `http://127.0.0.1:4870/` (com a porta mostrada), mesmo depois de reiniciar. Outro navegador só recebe uma página que manda abrir o programa pela janela dele. Se no Linux o seu navegador for um “snap” (Firefox no Ubuntu), copie você o endereço inteiro na primeira vez. Os limites dessa proteção estão (em inglês) em [SECURITY.md](SECURITY.md#known-limits).

Seu computador pode avisar você, porque esses arquivos vêm da internet e não são assinados. **Este caminho dos dois cliques ainda não foi testado em um computador de verdade**, e no seu as palavras podem ser outras:

- **Mac:** feche o aviso sem apertar o botão azul, que manda o arquivo para o Lixo. Abra **Ajustes do Sistema**, depois **Privacidade e Segurança**, aperte **Abrir Mesmo Assim** e outra vez na janela seguinte. O macOS então pede o Touch ID ou a senha do seu computador: é normal. Em um macOS mais antigo, clique com o botão direito no arquivo, escolha **Abrir** e depois **Abrir** de novo.
- **Windows:** em “O Windows protegeu o computador”, aperte **Mais informações** e depois **Executar assim mesmo**. Em “Abrir arquivo - Aviso de segurança”, aperte **Executar**.

Só aceite para uma cópia que você mesmo baixou deste repositório.

### Com git

Você também precisa do [git](https://git-scm.com/):

```
git clone https://github.com/Datch06/simcitybusiness.git
cd simcitybusiness
node bin/cli.js --demo --lang pt-BR
```

Para parar, aperte Ctrl+C no terminal. Se o navegador não abrir, copie nele o endereço inteiro escrito no terminal. O idioma de uma empresa é trocado nos ajustes dela.

## O que ele não faz

- Os funcionários não enviam, não publicam e não pagam nada. Só escrevem arquivos na pasta da própria missão.
- Eles não podem executar comandos no seu computador.
- Eles não leem mais nada nele, a não ser que você abra uma pasta para eles e a dê a uma missão.
- Na demonstração, nada sai do seu computador. No trabalho real, o que a missão precisa é enviado à Anthropic.
- Ele não funciona fechado.
- Sem acesso pelo celular, sem contas, sem uso por várias pessoas.
- Uma pessoa só testou no Mac. No Windows, só máquinas automáticas abriram o programa.

## Todo o resto

O que se faz no programa, quanto o trabalho real pode custar, onde ficam os seus dados e como escrever um pacote está no [README em inglês](README.md).

Este é um projeto independente, não feito, patrocinado nem aprovado pela Electronic Arts, dona da marca SimCity.

Licença: [Apache 2.0](LICENSE).
