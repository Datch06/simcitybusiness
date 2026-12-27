# Não inicia

Procure o que aparece para você e faça o que está escrito embaixo. Se nada resolver, abra uma issue neste repositório: diga o seu sistema, o arquivo que você baixou e as palavras exatas que estão na tela. Nunca cole a sua chave de API, nem o endereço que termina com um segredo comprido.

**Do que o seu computador precisa para o aplicativo:** macOS 13 ou mais novo, Windows 10 ou 11 de 64 bits, ou um Linux de 64 bits com área de trabalho (Intel ou AMD). O outro caminho, com Node.js, precisa do Node.js 20 ou mais novo.

## Mac

**O Mac diz que a Apple não pode verificar o programa.** Ele ainda não é assinado. Feche o aviso sem apertar o botão azul (ele manda o arquivo para o Lixo). Abra os **Ajustes do Sistema**, **Privacidade e Segurança**, clique em **Abrir Mesmo Assim**, confirme na janela seguinte e use o Touch ID ou a sua senha. Um Mac administrado por uma empresa pode recusar: fale com quem o administra. A Apple explica [aqui](https://support.apple.com/pt-br/102445).

**O aplicativo não abre de jeito nenhum, ou o Mac diz que ele não pode ser usado neste Mac.** Confira duas coisas no menu Apple, **Sobre Este Mac**. A versão precisa ser macOS 13 ou mais novo. Se estiver escrito **Chip**, você precisa do arquivo para chip da Apple; se estiver escrito **Processador**, do arquivo Intel ([Apple](https://support.apple.com/pt-br/116943)).

**O Mac não deixa substituir a versão antiga.** Feche antes o <!-- name -->SimCityBusiness<!-- /name --> e arraste a nova para **Aplicativos**.

## Windows

**“O Windows protegeu o computador”.** O programa ainda não é assinado. Clique em **Mais informações** e depois em **Executar assim mesmo**.

**O Controle Inteligente de Aplicativos (Smart App Control) bloqueou.** O Windows 11 pode bloquear qualquer programa sem assinatura, e [a Microsoft explica](https://support.microsoft.com/pt-br/windows/smart-app-control-faq-285ea03d-fa88-4d56-882e-6698afdb7003) que não dá para liberar um programa só. Não aconselhamos desligar essa proteção por nossa causa: use [a demonstração em uma página web](https://simcitybusiness.com/play/) e espere uma versão assinada.

**O antivírus removeu ou bloqueou o arquivo.** Só aceite um arquivo baixado da página de versões deste repositório. Não desligue o antivírus. Conte qual é e o que ele mostrou. Com o Microsoft Defender, você pode [enviar o arquivo à Microsoft](https://www.microsoft.com/en-us/wdsi/filesubmission) (página em inglês) como detecção errada.

**O instalador diz que não pode ser executado neste computador.** Ele precisa do Windows de 64 bits. Em um computador com processador ARM, precisa do Windows 11: [o Windows 10 em ARM não consegue executá-lo](https://learn.microsoft.com/pt-br/windows/arm/apps-on-arm-x86-emulation).

**“Primeiro extraia o ZIP inteiro”.** Você abriu um arquivo de dentro do ZIP. Clique no ZIP com o botão direito, escolha **Extrair Tudo** e abra o arquivo na pasta nova.

**A atualização diz que não conseguiu fechar todos os aplicativos.** O <!-- name -->SimCityBusiness<!-- /name --> ainda está aberto. Feche a janela dele no X e escolha tentar de novo. Não ignore o erro. A sua empresa fica guardada.

**Faltam arquivos, ou o arquivo de início não está lá.** A pasta está funda demais para o Windows, que pode deixar arquivos de fora sem avisar. Apague essa cópia e extraia o ZIP de novo em **Downloads**.

**“Cannot find module” com o arquivo de início.** Renomeie as pastas que têm `%` no nome, ou mova a pasta para **Downloads**.

## Linux

**Não acontece nada.** O aplicativo precisa de uma área de trabalho. Em um servidor sem ela, use o caminho com Node.js: o programa mostra o endereço dele.

**Ele diz que “não pode iniciar: este sistema não deixa o motor dele se isolar (a sandbox)”** (o `.tar.gz` em um Ubuntu recente). Digite uma vez as duas linhas que aparecem, ou instale o `.deb`.

## Com Node.js ou por um arquivo de início

**“Para iniciar, instale o Node.js 20 ou mais novo”, e você já tem.** Ou a sua versão é anterior à 20, ou o Node.js foi instalado com uma ferramenta como o nvm, que os dois cliques não enxergam. Abra um terminal na pasta e digite `sh start.sh`.

**A janela de texto abre, mas o navegador não.** Copie para o navegador o endereço inteiro que aparece nessa janela.

## O programa diz o motivo

**“O <!-- name -->SimCityBusiness<!-- /name --> já está aberto neste computador”** (ou “já está rodando”). Feche a outra janela, ou a janela de texto do arquivo de início. Se não houver nada aberto (depois de uma queda de energia, por exemplo), apague o arquivo `lock` na pasta que a mensagem indica e abra o programa de novo.

**“Sua conta não tem permissão para ler ou gravar aqui”.** A mensagem diz a pasta ou o arquivo. Dê à sua conta permissão para gravar ali.

**“O disco está cheio.”** Libere espaço e abra de novo. Nada do que foi registrado se perde.

**“O disco não deixa gravar.”** O disco onde está a sua pasta está somente para leitura ou com defeito. Reinicie o computador. Se a mensagem voltar, confira o disco, ou abra o programa por um terminal com `--data` e uma pasta em outro disco.

**“Esta empresa foi salva por uma versão mais nova do <!-- name -->SimCityBusiness<!-- /name -->”.** Baixe a versão mais recente e instale por cima desta.

## A demonstração funciona, o trabalho real não

**“Não foi possível acessar o serviço de IA”.** Confira a sua conexão. A rede de um hotel ou uma rede pública pode pedir que você se identifique antes. O programa não usa os ajustes de proxy da rede de uma empresa: em uma rede assim, o trabalho real pode não passar. A demonstração não precisa de rede.

## Para remover

Veja [o README](../README.pt-BR.md#começar-em-dois-minutos). A sua empresa e a sua chave ficam na pasta `.simcitybusiness` da sua pasta pessoal até você mesmo apagar.
