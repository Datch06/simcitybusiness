# Non si avvia

Cerca quello che vedi e fai quello che c'è scritto sotto. Se non basta, apri una issue in questo repository: indica il tuo sistema, il file che hai scaricato e le parole esatte sullo schermo. Non incollare mai la tua chiave API né l'indirizzo che finisce con un lungo segreto.

**Che cosa serve al tuo computer per l'applicazione:** macOS 13 o successivo, Windows 10 o 11 a 64 bit, oppure un Linux a 64 bit con un desktop (Intel o AMD). L'altra strada, con Node.js, richiede Node.js 20 o successivo.

## Mac

**Il Mac dice che Apple non può verificare il programma.** Non è ancora firmato. Chiudi l'avviso senza premere il pulsante blu (sposta il file nel Cestino). Apri **Impostazioni di Sistema**, **Privacy e sicurezza**, fai clic su **Apri comunque**, conferma nella finestra successiva e usa Touch ID o la password. Un Mac gestito da un'azienda può rifiutare: chiedi a chi lo gestisce. Apple lo spiega [qui](https://support.apple.com/it-it/102445).

**L'applicazione non si apre proprio, o il Mac dice che non si può usare su questo Mac.** Controlla due cose nel menu Apple, **Informazioni su questo Mac**. La versione deve essere macOS 13 o successivo. Se c'è scritto **Chip**, ti serve il file per il chip Apple; se c'è scritto **Processore**, quello Intel ([Apple](https://support.apple.com/it-it/116943)).

**Il Mac non lascia sostituire la vecchia versione.** Chiudi prima <!-- name -->SimCityBusiness<!-- /name -->, poi trascina la nuova in **Applicazioni**.

## Windows

**«PC protetto da Windows».** Il programma non è ancora firmato. Premi **Ulteriori informazioni**, poi **Esegui comunque**.

**L'ha bloccato il Controllo intelligente delle app (Smart App Control).** Windows 11 può bloccare qualsiasi programma non firmato, e [Microsoft spiega](https://support.microsoft.com/it-it/windows/smart-app-control-faq-285ea03d-fa88-4d56-882e-6698afdb7003) che non si può fare un'eccezione per un solo programma. Non ti consigliamo di disattivare questa protezione per noi: usa [la dimostrazione come pagina web](https://simcitybusiness.com/play/) e aspetta una versione firmata.

**L'antivirus ha rimosso o bloccato il file.** Accetta solo un file preso dalla pagina delle versioni di questo repository. Non disattivare l'antivirus. Dicci qual è e che cosa ha mostrato. Con Microsoft Defender puoi [inviare il file a Microsoft](https://www.microsoft.com/en-us/wdsi/filesubmission) (pagina in inglese) come rilevato per errore.

**L'installazione dice che non si può eseguire su questo computer.** Serve Windows a 64 bit. Su un computer con processore ARM serve Windows 11: [Windows 10 su ARM non riesce a eseguirlo](https://learn.microsoft.com/it-it/windows/arm/apps-on-arm-x86-emulation).

**«Prima estrai tutto lo ZIP».** Hai aperto un file da dentro lo ZIP. Clic destro sullo ZIP, scegli **Estrai tutto**, poi avvia il file nella nuova cartella.

**L'aggiornamento dice che non è riuscito a chiudere tutte le applicazioni.** <!-- name -->SimCityBusiness<!-- /name --> è ancora aperto. Chiudi la sua finestra con la croce, poi scegli di riprovare. Non ignorare l'errore. La tua azienda resta com'è.

**Mancano dei file, o il file di avvio non c'è.** La cartella è troppo annidata per Windows, che può tralasciare dei file senza dirlo. Elimina quella copia ed estrai di nuovo lo ZIP in **Download**.

**«Cannot find module» con il file di avvio.** Rinomina le cartelle che hanno un `%` nel nome, oppure sposta la cartella in **Download**.

## Linux

**Non succede niente.** L'applicazione ha bisogno di un desktop. Su un server senza desktop usa la strada con Node.js: il programma mostra il suo indirizzo.

**Dice che «non può avviarsi: questo sistema non permette al suo motore di isolarsi (la sua sandbox)»** (il `.tar.gz` su un Ubuntu recente). Scrivi una volta le due righe che mostra, oppure installa il `.deb`.

## Con Node.js o da un file di avvio

**«Per iniziare, installa Node.js 20 o successivo», ma ce l'hai già.** O la tua versione è precedente alla 20, o Node.js è stato installato con uno strumento come nvm, che il doppio clic non vede. Apri un terminale nella cartella e scrivi `sh start.sh`.

**Si apre la finestra di testo ma non il browser.** Copia nel browser tutto l'indirizzo scritto in quella finestra.

## Il programma dice perché

**«<!-- name -->SimCityBusiness<!-- /name --> è già in funzione su questo computer».** Chiudi l'altra finestra, o la finestra di testo del file di avvio. Se non c'è niente di aperto (dopo un'interruzione di corrente, per esempio), elimina il file `lock` nella cartella indicata dal messaggio e riapri il programma.

**«Il tuo account non ha il permesso di leggere o scrivere qui».** Il messaggio nomina la cartella o il file. Dai al tuo account il permesso di scriverci.

**«Il disco è pieno.»** Libera spazio e riavvia. Nulla di ciò che è registrato va perso.

**«Il disco rifiuta di scrivere.»** Il disco che contiene la tua cartella è in sola lettura o si sta guastando. Riavvia il computer. Se il messaggio torna, controlla il disco, oppure avvia il programma da un terminale con `--data` e una cartella su un altro disco.

**«Questa azienda è stata salvata da una versione più recente di <!-- name -->SimCityBusiness<!-- /name -->».** Scarica l'ultima versione e installala sopra questa.

## La dimostrazione funziona, il lavoro vero no

**«Non è stato possibile raggiungere il servizio di IA».** Controlla la connessione. La rete di un albergo o una rete pubblica può chiederti prima di identificarti. Il programma non usa le impostazioni proxy di una rete aziendale: su una rete così il lavoro vero potrebbe non passare. La dimostrazione non ha bisogno della rete.

## Toglierlo

Vedi [il README](../README.it.md#avviare-in-due-minuti). La tua azienda e la tua chiave restano nella cartella `.simcitybusiness` della tua cartella personale finché non la elimini tu.
