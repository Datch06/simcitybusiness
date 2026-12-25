# <!-- name -->SimCityBusiness<!-- /name -->

[English](README.md) · [Français](README.fr.md) · [Español](README.es.md) · [Deutsch](README.de.md) · [Português (Brasil)](README.pt-BR.md)

**Un gioco gestionale in cui i tuoi dipendenti sono agenti IA: loro fanno il lavoro, e tu dici sì o no.**

![Una breve partita: un responsabile porta una domanda, vengono approvati due lavori, poi si scopre un errore e lo si rimanda indietro](docs/images/play.gif)

Versione iniziale. L’azienda dimostrativa funziona dall’inizio alla fine e non richiede IA, chiave, account o rete: i suoi lavori sono testi di esempio scritti in anticipo. Il lavoro vero con la tua chiave API è possibile; in quel caso Anthropic te lo fa pagare. Le immagini vengono dalla versione inglese.

Due cose da sapere prima di cominciare. **Nessuno ci ha ancora giocato su un vero computer Windows**: lì girano solo i nostri test automatici. E nessun madrelingua ha riletto i testi in spagnolo, tedesco, italiano e portoghese brasiliano. Se qualcosa non funziona o suona male, apri una issue.

## Avviare in due minuti

Ti serve [Node.js](https://nodejs.org/) 20 o successivo. Il gioco in sé non ha nulla da installare.

### Senza git, con un doppio clic

1. Sulla pagina di questo repository, premi il pulsante verde **Code**, poi **Download ZIP**.
2. Decomprimi il file. Su Windows, clic destro e **Estrai tutto**: il gioco non parte da dentro lo ZIP.
3. Nella cartella, fai doppio clic su `Start on Mac.command` o su `Start on Windows.bat`. Su Linux, clic destro su `start.sh` e **Esegui come programma**, se il tuo gestore di file lo propone, oppure scrivi `sh start.sh` in un terminale aperto in quella cartella.

Si apre una finestra di testo, poi il browser con la dimostrazione. Chiudendo la finestra di testo il gioco si ferma. Se Node.js manca o è troppo vecchio, la finestra dice dove prenderlo: nulla viene scaricato o installato al posto tuo.

Il computer potrebbe avvisarti, perché questi file vengono da internet e non sono firmati. **Questa strada del doppio clic non è ancora stata provata su un computer vero**, e da te le parole possono essere diverse:

- **Mac:** chiudi l’avviso, apri **Impostazioni di Sistema**, poi **Privacy e sicurezza**, e premi **Apri comunque**. A quel punto macOS chiede la password del computer: è normale. Su un macOS meno recente, clic destro sul file, **Apri**, poi ancora **Apri**.
- **Windows:** su «PC protetto da Windows» premi **Ulteriori informazioni**, poi **Esegui comunque**. Su «Apri file - Avviso di sicurezza» premi **Esegui**.

Accetta solo per una copia che hai scaricato tu da questo repository.

### Con git

Ti serve anche [git](https://git-scm.com/):

```
git clone https://github.com/Datch06/simcitybusiness.git
cd simcitybusiness
node bin/cli.js --demo --lang it
```

Per fermarti, premi Ctrl+C nel terminale. Se il browser non si apre, apri l’indirizzo scritto nel terminale. La lingua di un’azienda si cambia nelle sue opzioni.

## Che cosa non fa

- I dipendenti non inviano, non pubblicano e non pagano nulla. Scrivono solo file nella cartella del loro incarico.
- Non possono eseguire comandi sul tuo computer.
- Con la dimostrazione, nulla esce dal tuo computer. Con il lavoro vero, ciò che serve per l’incarico viene inviato ad Anthropic.
- Non funziona quando è chiuso.
- Nessun accesso dal telefono, nessun account, nessun gioco di squadra.
- Finora è stato provato solo su macOS.

## Tutto il resto

Che cosa si fa nel gioco, quanto può costare il lavoro vero, dove restano i tuoi dati e come scrivere un pack: è nel [README inglese](README.md).

Questo gioco è un progetto indipendente. Non è realizzato, sponsorizzato né approvato da Electronic Arts, titolare del marchio SimCity.

Licenza: [Apache 2.0](LICENSE).
