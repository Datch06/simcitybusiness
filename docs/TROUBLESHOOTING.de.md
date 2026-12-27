# Es startet nicht

Such, was du siehst, und mach, was darunter steht. Hilft nichts davon, eröffne ein Issue in diesem Repository: Nenne dein System, die heruntergeladene Datei und den genauen Wortlaut auf dem Bildschirm. Füge nie deinen API-Schlüssel ein und auch nicht die Adresse, die mit einem langen Geheimnis endet.

**Was dein Computer für die App braucht:** macOS 13 oder neuer, Windows 10 oder 11 mit 64 Bit oder ein 64-Bit-Linux mit grafischer Oberfläche (Intel oder AMD). Der andere Weg, mit Node.js, braucht Node.js 20 oder neuer.

## Mac

**Der Mac meldet, dass Apple das Programm nicht überprüfen kann.** Es ist noch nicht signiert. Schließ die Meldung, ohne den blauen Knopf zu drücken (er legt die Datei in den Papierkorb). Öffne die **Systemeinstellungen**, dann **Datenschutz & Sicherheit**, klick auf **Dennoch öffnen**, bestätige im nächsten Fenster und nimm Touch ID oder dein Passwort. Ein Mac, den eine Firma verwaltet, kann das verweigern: Frag die Person, die ihn verwaltet. Apple erklärt es [hier](https://support.apple.com/de-de/102445).

**Die App öffnet sich gar nicht, oder der Mac sagt, dass sie auf diesem Mac nicht verwendet werden kann.** Prüf im Apple-Menü unter **Über diesen Mac** zwei Dinge. Die Version muss macOS 13 oder neuer sein. Steht dort **Chip**, brauchst du die Datei für Apple-Chips; steht dort **Prozessor**, die Intel-Datei ([Apple](https://support.apple.com/de-de/116943)).

**Der Mac will die alte Version nicht ersetzen.** Beende zuerst <!-- name -->SimCityBusiness<!-- /name --> und zieh dann die neue in **Programme**.

## Windows

**„Der Computer wurde durch Windows geschützt“.** Das Programm ist noch nicht signiert. Klick auf **Weitere Informationen** und dann auf **Trotzdem ausführen**.

**Smart App Control hat es blockiert.** Windows 11 kann jedes unsignierte Programm blockieren, und [laut Microsoft](https://support.microsoft.com/de-de/windows/smart-app-control-faq-285ea03d-fa88-4d56-882e-6698afdb7003) lässt sich kein einzelnes Programm davon ausnehmen. Wir raten dir nicht, diesen Schutz für uns abzuschalten: Nimm [die Demo als Webseite](https://simcitybusiness.com/play/) und warte auf eine signierte Version.

**Dein Virenschutz hat die Datei entfernt oder blockiert.** Nimm nur eine Datei von der Versionsseite dieses Repositorys an. Schalte den Virenschutz nicht ab. Sag uns, welcher es ist und was er angezeigt hat. Bei Microsoft Defender kannst du [die Datei an Microsoft senden](https://www.microsoft.com/en-us/wdsi/filesubmission) (Seite auf Englisch), als fälschlich erkannt.

**Das Installationsprogramm sagt, dass es auf diesem Computer nicht ausgeführt werden kann.** Es braucht ein Windows mit 64 Bit. Auf einem Computer mit ARM-Prozessor braucht es Windows 11: [Windows 10 auf ARM kann es nicht ausführen](https://learn.microsoft.com/de-de/windows/arm/apps-on-arm-x86-emulation).

**„Entpacke zuerst das ganze ZIP“.** Du hast eine Datei aus dem ZIP heraus gestartet. Rechtsklick auf das ZIP, **Alle extrahieren** wählen und dann die Datei im neuen Ordner starten.

**Das Update meldet, dass es nicht alle Anwendungen schließen konnte.** <!-- name -->SimCityBusiness<!-- /name --> ist noch offen. Schließ das Fenster mit dem Kreuz und lass es dann noch einmal versuchen. Ignoriere den Fehler nicht. Deine Firma bleibt erhalten.

**Es fehlen Dateien, oder die Startdatei ist nicht da.** Der Ordner liegt zu tief für Windows, das dann Dateien auslassen kann, ohne es zu sagen. Lösch diese Kopie und entpacke das ZIP noch einmal unter **Downloads**.

**„Cannot find module“ mit der Startdatei.** Benenne die Ordner um, die ein `%` im Namen haben, oder verschieb den Ordner nach **Downloads**.

## Linux

**Es passiert nichts.** Die App braucht eine grafische Oberfläche. Auf einem Server ohne Oberfläche nimm den Weg mit Node.js: Das Programm zeigt seine Adresse an.

**Es meldet, dass es „nicht starten“ kann, weil sich seine Engine nicht abschotten darf (ihre Sandbox)** (die `.tar.gz`-Fassung auf einem neueren Ubuntu). Gib die zwei angezeigten Zeilen einmal ein, oder installiere die `.deb`.

## Mit Node.js oder über eine Startdatei

**„Zum Starten installiere Node.js 20 oder neuer“, obwohl du es schon hast.** Entweder ist deine Version älter als 20, oder Node.js wurde mit einem Werkzeug wie nvm installiert, das beim Doppelklick nicht gefunden wird. Öffne ein Terminal im Ordner und gib `sh start.sh` ein.

**Das Textfenster geht auf, aber kein Browser.** Kopier die ganze Adresse aus diesem Fenster in deinen Browser.

## Das Programm sagt, warum

**„<!-- name -->SimCityBusiness<!-- /name --> läuft auf diesem Computer schon“** (oder „läuft schon auf diesem Computer“). Schließ das andere Fenster oder das Textfenster der Startdatei. Ist nichts offen (zum Beispiel nach einem Stromausfall), lösche die Datei `lock` in dem Ordner, den die Meldung nennt, und öffne das Programm erneut.

**„Dein Konto darf hier nicht lesen oder schreiben“.** Die Meldung nennt den Ordner oder die Datei. Gib deinem Konto dort das Schreibrecht.

**„Die Festplatte ist voll.“** Schaff Platz und starte neu. Nichts Gespeichertes geht verloren.

**„Auf die Festplatte lässt sich nicht schreiben.“** Das Laufwerk mit deinem Ordner ist schreibgeschützt oder defekt. Starte den Computer neu. Kommt die Meldung wieder, prüf das Laufwerk oder starte das Programm aus einem Terminal mit `--data` und einem Ordner auf einem anderen Laufwerk.

**„Diese Firma wurde von einer neueren Version von <!-- name -->SimCityBusiness<!-- /name --> gespeichert“.** Lade die neueste Version herunter und installiere sie über diese.

## Die Demo läuft, die echte Arbeit nicht

**„Der KI-Dienst war nicht erreichbar“.** Prüf deine Verbindung. Im Hotel oder in einem öffentlichen Netz musst du dich vielleicht erst anmelden. Das Programm nutzt die Proxy-Einstellungen eines Firmennetzes nicht: In so einem Netz kommt echte Arbeit unter Umständen nicht durch. Die Demo braucht kein Netz.

## Entfernen

Siehe [das README](../README.de.md#in-zwei-minuten-starten). Deine Firma und dein Schlüssel bleiben im Ordner `.simcitybusiness` in deinem persönlichen Ordner, bis du ihn selbst löschst.
