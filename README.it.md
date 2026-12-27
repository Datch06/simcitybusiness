# <!-- name -->SimCityBusiness<!-- /name -->

[English](README.md) · [Français](README.fr.md) · [Español](README.es.md) · [Deutsch](README.de.md) · [Português (Brasil)](README.pt-BR.md)

**Organizza i tuoi agenti IA e gestisci la tua azienda dalla A alla Z.**

Un programma gratuito e open source, installato sul tuo computer. Ogni tuo agente IA ha la sua postazione e la sua scrivania, si passano il lavoro, lo preparano e tu dici sì o no. Vedi tutta l’azienda con un colpo d’occhio, come un palazzo visto dall’alto.

Messaggi, social network e fatture sono in arrivo: non ci sono ancora.

![Una breve sequenza: un lavoro finito viene letto e approvato, un responsabile porta una domanda, poi una pagina web torna indietro per una correzione](docs/images/play.gif)

Versione iniziale. L’azienda dimostrativa funziona dall’inizio alla fine e non richiede IA, chiave, account o rete: i suoi lavori sono testi di esempio scritti in anticipo. Il lavoro vero con la tua chiave API è possibile, ma finora è stato provato solo su quattro piccoli incarichi; in quel caso Anthropic te lo fa pagare. I piani Claude Max, Ultra e Team [includono credito API ogni mese](https://platform.claude.com/docs/en/about-claude/api-credits-for-subscribers) (pagina in inglese). Le immagini vengono dalla versione inglese.

Due cose da sapere prima di cominciare. **Nessuno l’ha ancora usato su un vero computer Windows**: lì girano solo i nostri test automatici. E nessun madrelingua ha riletto i testi in spagnolo, tedesco, italiano e portoghese brasiliano. Se qualcosa non funziona o suona male, apri una issue.

## A che cosa serve

Assegni un incarico, un collega della squadra se ne occupa, chiede quando qualcosa non è chiaro e ti porta il risultato. Lo leggi, ne salvi i file se vuoi, e lo approvi, lo fai correggere o lo scarti. Quello che approvi resta nel taccuino, alla pagina Lavori.

<!-- install -->
## Avviare in due minuti

**Ti serve** macOS 13 o successivo, Windows 10 o 11 a 64 bit, oppure un Linux a 64 bit con un desktop. Non si avvia? Vedi [Non si avvia](docs/TROUBLESHOOTING.it.md).

### L’applicazione, per Mac, Windows e Linux

Ha la sua finestra: niente Node.js, niente terminale, nessun browser da aprire. Scarica il file per il tuo computer. [docs/DESKTOP.md](docs/DESKTOP.md) (in inglese) spiega come vengono creati i file.

| Il tuo computer | File |
|---|---|
| Mac con chip Apple | [`SimCityBusiness-mac-apple-silicon.dmg`](https://github.com/Datch06/simcitybusiness/releases/latest/download/SimCityBusiness-mac-apple-silicon.dmg) |
| Mac con processore Intel | [`SimCityBusiness-mac-intel.dmg`](https://github.com/Datch06/simcitybusiness/releases/latest/download/SimCityBusiness-mac-intel.dmg) |
| Windows (un computer con processore ARM usa lo stesso file) | [`SimCityBusiness-windows.exe`](https://github.com/Datch06/simcitybusiness/releases/latest/download/SimCityBusiness-windows.exe) |
| Linux, Intel o AMD: Debian, Ubuntu e simili | [`SimCityBusiness-linux.deb`](https://github.com/Datch06/simcitybusiness/releases/latest/download/SimCityBusiness-linux.deb) |
| Linux, Intel o AMD: gli altri sistemi | [`SimCityBusiness-linux.tar.gz`](https://github.com/Datch06/simcitybusiness/releases/latest/download/SimCityBusiness-linux.tar.gz) |

[Tutte le versioni e le impronte dei file](https://github.com/Datch06/simcitybusiness/releases).

Non è ancora firmato nulla: il computer ti avvisa la prima volta. Accetta solo un file preso da questo repository.

- **Mac:** apri il file `.dmg`, trascina il programma in **Applicazioni** e aprilo da lì. Un messaggio dice che Apple non ha potuto verificare il programma. Chiudilo senza premere il pulsante blu, che sposta il programma nel Cestino. Poi apri **Impostazioni di Sistema**, **Privacy e sicurezza**, premi **Apri comunque**, ancora una volta nella finestra successiva, e conferma con Touch ID o la password del tuo Mac: è normale.
- **Windows:** apri il file. Aspettati «PC protetto da Windows»: premi **Ulteriori informazioni**, poi **Esegui comunque**. **Abbiamo visto questo avviso su una macchina di GitHub, in inglese, non ancora su un PC vero.** L’installazione non chiede un amministratore.
- **Linux:** per il `.deb`, fai doppio clic, oppure scrivi `sudo apt install ./SimCityBusiness-linux.deb` in un terminale aperto accanto al file. Per il `.tar.gz`, scompattalo dove resterà ed esegui `start.sh`; `add-to-menu.sh` aggiunge il programma al tuo menu. Su un Ubuntu recente, il `.tar.gz` chiede una volta due comandi con la password di amministratore, e dice quali. Niente di questo è stato visto su un computer vero.

Per ora solo macchine automatiche hanno installato e avviato l’applicazione, su un Mac con chip Apple e su Windows con processore Intel o AMD. Il file per Mac Intel non è mai stato avviato, e quello per Windows non è mai stato provato su un processore ARM. Una macchina di GitHub, con Ubuntu e uno schermo virtuale, ha installato, avviato e rimosso i file per Linux. **Nessuno li ha provati su un computer vero**, né su Debian né su un altro sistema, e non viene pubblicato nessun file per Linux su ARM.

**Una nuova versione:** scegli **Cerca una nuova versione** nel menu (su Windows e Linux, premi Alt per vederlo): si apre la pagina delle versioni. Installa il nuovo file sopra il vecchio: la tua azienda non è dentro il programma, quindi resta.

**Dove resta la tua azienda:** in `~/.simcitybusiness/demo` su Mac, `%USERPROFILE%\.simcitybusiness\demo` su Windows, con la tua chiave API se ne hai data una. L’applicazione resta in quella cartella, anche per il lavoro vero.

**Per togliere il programma:** su Mac, sposta `SimCityBusiness.app` da Applicazioni nel Cestino. Su Windows, apri **Impostazioni**, **App**, cerca <!-- name -->SimCityBusiness<!-- /name --> e scegli **Disinstalla**. L’azienda resta. Per cancellare anche quella, elimina la cartella `.simcitybusiness` della tua cartella personale. La finestra conserva anche le sue impostazioni in `~/Library/Application Support/SimCityBusiness` o `%APPDATA%\SimCityBusiness`. Su Linux, con il `.deb`, `sudo apt remove simcitybusiness`; con il `.tar.gz`, esegui `add-to-menu.sh --remove` e poi elimina la sua cartella. Anche lì l’azienda è in `~/.simcitybusiness/demo`, e le impostazioni della finestra in `~/.config/SimCityBusiness`.

**Sul telefono:** la dimostrazione come pagina web ([nel README inglese](README.md#the-demo-as-a-web-page)) è online: [simcitybusiness.com/play](https://simcitybusiness.com/play/). Un telefono non fa girare gli agenti.

### Con Node.js, senza l’applicazione

Ti serve [Node.js](https://nodejs.org/) 20 o successivo. Il programma in sé non ha nulla da installare.

### Senza git, con un doppio clic

1. Sulla pagina di questo repository, premi il pulsante verde **Code**, poi **Download ZIP**.
2. Decomprimi il file. Su Windows, clic destro e **Estrai tutto**: il programma non parte da dentro lo ZIP.
3. Nella cartella, fai doppio clic su `Start on Mac.command` o su `Start on Windows.bat`. Su Linux, clic destro su `start.sh` e **Esegui come programma**, se il tuo gestore di file lo propone, oppure scrivi `sh start.sh` in un terminale aperto in quella cartella.

Si apre una finestra di testo, poi il browser con la dimostrazione. Chiudendo la finestra di testo il programma si ferma. Se Node.js manca o è troppo vecchio, la finestra dice dove prenderlo: nulla viene scaricato o installato al posto tuo.

L’indirizzo mostrato dalla finestra è il tuo ingresso: finisce con un segreto del tuo computer, non condividerlo. Una volta che ha fatto entrare il tuo browser, lì basta `http://127.0.0.1:4870/` (con la porta mostrata), anche dopo un riavvio. Un altro browser riceve solo una pagina che dice di aprire il programma dalla sua finestra. Se su Linux il tuo browser è uno «snap» (Firefox su Ubuntu), la prima volta copia tu l’indirizzo intero. I limiti di questa protezione sono (in inglese) in [SECURITY.md](SECURITY.md#known-limits).

Il computer potrebbe avvisarti, perché questi file vengono da internet e non sono firmati. **Questa strada del doppio clic non è ancora stata provata su un computer vero**, e da te le parole possono essere diverse:

- **Mac:** chiudi l’avviso senza premere il pulsante blu, che sposta il file nel Cestino. Apri **Impostazioni di Sistema**, poi **Privacy e sicurezza**, premi **Apri comunque** e ancora una volta nella finestra successiva. A quel punto macOS chiede Touch ID o la password del computer: è normale. Su un macOS meno recente, clic destro sul file, **Apri**, poi ancora **Apri**.
- **Windows:** su «PC protetto da Windows» premi **Ulteriori informazioni**, poi **Esegui comunque**. Su «Apri file - Avviso di sicurezza» premi **Esegui**.

Accetta solo per una copia che hai scaricato tu da questo repository.

### Con git

Ti serve anche [git](https://git-scm.com/):

```
git clone https://github.com/Datch06/simcitybusiness.git
cd simcitybusiness
node bin/cli.js --demo --lang it
```

Per fermarti, premi Ctrl+C nel terminale. Se il browser non si apre, copiaci l’indirizzo intero scritto nel terminale. La lingua di un’azienda si cambia nelle sue opzioni.

## Che cosa non fa

- I dipendenti non inviano, non pubblicano e non pagano nulla. Scrivono solo file nella cartella del loro incarico.
- Non possono eseguire comandi sul tuo computer.
- Non vi leggono nient’altro, a meno che tu non apra loro una cartella e la dia a un incarico.
- Con la dimostrazione, nulla esce dal tuo computer. Con il lavoro vero, ciò che serve per l’incarico viene inviato ad Anthropic.
- Non funziona quando è chiuso.
- Nessun accesso dal telefono, nessun account, nessun uso in più persone.
- Una persona l’ha provato solo su Mac. Su Windows l’hanno avviato solo macchine automatiche.

## Tutto il resto

Che cosa si fa nel programma, quanto può costare il lavoro vero, dove restano i tuoi dati e come scrivere un pack: è nel [README inglese](README.md).

Questo è un progetto indipendente, non realizzato, sponsorizzato né approvato da Electronic Arts, titolare del marchio SimCity.

Licenza: [Apache 2.0](LICENSE).
