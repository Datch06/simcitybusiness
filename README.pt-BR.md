# <!-- name -->SimCityBusiness<!-- /name -->

[English](README.md) · [Français](README.fr.md) · [Español](README.es.md) · [Deutsch](README.de.md) · [Italiano](README.it.md)

**Um jogo de gestão em que seus funcionários são agentes de IA: eles fazem o trabalho, e você diz sim ou não.**

![Uma partida curta: uma liderança traz uma pergunta, dois trabalhos são aprovados, depois um erro é encontrado e devolvido](docs/images/play.gif)

Versão inicial. A empresa de demonstração funciona do começo ao fim e não precisa de IA, chave, conta nem rede: os trabalhos dela são textos de exemplo escritos de antemão. O trabalho real com a sua própria chave de API é possível; nesse caso a Anthropic cobra de você. As imagens são da versão em inglês.

Duas coisas para saber antes de começar. **Ninguém jogou ainda em um computador Windows de verdade**: lá só rodam nossos testes automáticos. E nenhum falante nativo revisou os textos em espanhol, alemão, italiano e português do Brasil. Se algo quebrar ou soar errado, abra uma issue.

## Começar em dois minutos

Você precisa do [Node.js](https://nodejs.org/) 20 ou mais novo. O jogo em si não tem nada para instalar.

### Sem git, com dois cliques

1. Na página deste repositório, aperte o botão verde **Code** e depois **Download ZIP**.
2. Descompacte o arquivo. No Windows, clique com o botão direito e escolha **Extrair Tudo**: o jogo não abre de dentro do ZIP.
3. Na pasta, clique duas vezes em `Start on Mac.command` ou em `Start on Windows.bat`. No Linux, clique com o botão direito em `start.sh` e escolha **Executar como um programa**, se o seu gerenciador de arquivos oferecer, ou digite `sh start.sh` em um terminal aberto nessa pasta.

Abre uma janela de texto e depois o navegador, com a demonstração. Fechar a janela de texto encerra o jogo. Se o Node.js faltar ou for antigo demais, a janela diz onde conseguir: nada é baixado nem instalado por você.

Seu computador pode avisar você, porque esses arquivos vêm da internet e não são assinados. **Este caminho dos dois cliques ainda não foi testado em um computador de verdade**, e no seu as palavras podem ser outras:

- **Mac:** feche o aviso, abra **Ajustes do Sistema**, depois **Privacidade e Segurança**, e aperte **Abrir Mesmo Assim**. O macOS então pede a senha do seu computador: é normal. Em um macOS mais antigo, clique com o botão direito no arquivo, escolha **Abrir** e depois **Abrir** de novo.
- **Windows:** em “O Windows protegeu o computador”, aperte **Mais informações** e depois **Executar assim mesmo**. Em “Abrir arquivo - Aviso de segurança”, aperte **Executar**.

Só aceite para uma cópia que você mesmo baixou deste repositório.

### Com git

Você também precisa do [git](https://git-scm.com/):

```
git clone https://github.com/Datch06/simcitybusiness.git
cd simcitybusiness
node bin/cli.js --demo --lang pt-BR
```

Para parar, aperte Ctrl+C no terminal. Se o navegador não abrir, abra o endereço escrito no terminal. O idioma de uma empresa é trocado nos ajustes dela.

## O que ele não faz

- Os funcionários não enviam, não publicam e não pagam nada. Só escrevem arquivos na pasta da própria missão.
- Eles não podem executar comandos no seu computador.
- Na demonstração, nada sai do seu computador. No trabalho real, o que a missão precisa é enviado à Anthropic.
- Ele não funciona fechado.
- Sem acesso pelo celular, sem contas, sem jogo em equipe.
- Até agora só foi testado no macOS.

## Todo o resto

O que se faz no jogo, quanto o trabalho real pode custar, onde ficam os seus dados e como escrever um pacote está no [README em inglês](README.md).

Este jogo é um projeto independente. Não é feito, patrocinado nem aprovado pela Electronic Arts, dona da marca SimCity.

Licença: [Apache 2.0](LICENSE).
