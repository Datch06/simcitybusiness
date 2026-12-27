# <!-- name -->SimCityBusiness<!-- /name -->

[English](README.md) · [Français](README.fr.md) · [Español](README.es.md) · [Italiano](README.it.md) · [Português (Brasil)](README.pt-BR.md)

**Organisiere deine KI-Agenten und führe dein Unternehmen von A bis Z.**

Eine kostenlose Open-Source-Software, auf deinem Computer installiert. Jeder deiner KI-Agenten hat seinen Platz und seinen Schreibtisch, sie geben die Arbeit weiter, bereiten sie vor, und du sagst Ja oder Nein. Du siehst die ganze Firma auf einen Blick, wie ein Gebäude von oben.

Nachrichten, soziale Netzwerke und Rechnungen sind unterwegs: Es gibt sie noch nicht.

![Eine kurze Abfolge: Eine fertige Arbeit wird gelesen und freigegeben, eine Leitung bringt eine Frage, dann geht eine Webseite zur Korrektur zurück](docs/images/play.gif)

Frühe Version. Die Demofirma funktioniert von Anfang bis Ende und braucht weder KI noch Schlüssel, Konto oder Netz: Ihre Arbeiten sind vorab geschriebene Beispieltexte. Echte Arbeit mit deinem eigenen API-Schlüssel ist möglich, wurde bisher aber nur an vier kurzen Aufträgen ausprobiert; Anthropic stellt sie dir dann in Rechnung. In den Tarifen Claude Max, Ultra und Team ist [jeden Monat API-Guthaben enthalten](https://platform.claude.com/docs/en/about-claude/api-credits-for-subscribers) (Seite auf Englisch). Die Bilder stammen aus der englischen Version.

Zwei Dinge vorab. **Auf einem echten Windows-Computer hat es noch niemand benutzt**: Dort laufen nur unsere automatischen Tests. Und die Texte auf Spanisch, Deutsch, Italienisch und brasilianischem Portugiesisch hat noch niemand gelesen, dessen Muttersprache das ist. Wenn etwas nicht geht oder falsch klingt, öffne bitte ein Issue.

## Wozu es dient

Du gibst einen Auftrag, jemand aus dem Team übernimmt ihn, fragt nach, wenn etwas unklar ist, und bringt dir das Ergebnis. Du liest es, speicherst seine Dateien, wenn du willst, und gibst es frei, lässt es korrigieren oder verwirfst es. Was du freigibst, bleibt im Notizbuch, Seite Arbeiten.

<!-- install -->
## In zwei Minuten starten

**Du brauchst** macOS 13 oder neuer, Windows 10 oder 11 mit 64 Bit oder ein 64-Bit-Linux mit grafischer Oberfläche. Es startet nicht? Siehe [Es startet nicht](docs/TROUBLESHOOTING.de.md).

### Die App für Mac, Windows und Linux

Sie hat ihr eigenes Fenster: kein Node.js, kein Terminal, kein Browser zu öffnen. Lade die Datei für deinen Computer herunter. [docs/DESKTOP.md](docs/DESKTOP.md) (auf Englisch) sagt, wie die Dateien gebaut werden.

| Dein Computer | Datei |
|---|---|
| Mac mit Apple-Chip | [`SimCityBusiness-mac-apple-silicon.dmg`](https://github.com/Datch06/simcitybusiness/releases/latest/download/SimCityBusiness-mac-apple-silicon.dmg) |
| Mac mit Intel-Prozessor | [`SimCityBusiness-mac-intel.dmg`](https://github.com/Datch06/simcitybusiness/releases/latest/download/SimCityBusiness-mac-intel.dmg) |
| Windows (ein Computer mit ARM-Prozessor nimmt dieselbe Datei) | [`SimCityBusiness-windows.exe`](https://github.com/Datch06/simcitybusiness/releases/latest/download/SimCityBusiness-windows.exe) |
| Linux, Intel oder AMD: Debian, Ubuntu und Verwandte | [`SimCityBusiness-linux.deb`](https://github.com/Datch06/simcitybusiness/releases/latest/download/SimCityBusiness-linux.deb) |
| Linux, Intel oder AMD: die anderen Systeme | [`SimCityBusiness-linux.tar.gz`](https://github.com/Datch06/simcitybusiness/releases/latest/download/SimCityBusiness-linux.tar.gz) |

[Alle Versionen und die Prüfsummen der Dateien](https://github.com/Datch06/simcitybusiness/releases).

Noch ist nichts signiert, deshalb warnt dich dein Computer beim ersten Mal. Nimm nur eine Datei aus diesem Repository an.

- **Mac:** Öffne die `.dmg`-Datei, zieh das Programm in **Programme** und öffne es dort. Eine Meldung sagt, dass Apple das Programm nicht überprüfen konnte. Schließ sie, ohne den blauen Knopf zu drücken: Er legt das Programm in den Papierkorb. Öffne dann **Systemeinstellungen**, **Datenschutz & Sicherheit**, drück **Dennoch öffnen**, im nächsten Fenster noch einmal, und bestätige mit Touch ID oder dem Passwort deines Macs: Das ist normal.
- **Windows:** Öffne die Datei. Rechne mit „Der Computer wurde durch Windows geschützt“: Drück **Weitere Informationen** und dann **Trotzdem ausführen**. **Diese Warnung haben wir auf einem Rechner von GitHub gesehen, auf Englisch, noch nicht auf einem echten PC.** Die Installation verlangt keinen Administrator.
- **Linux:** Die `.deb`-Datei öffnest du per Doppelklick, oder du gibst `sudo apt install ./SimCityBusiness-linux.deb` in ein Terminal ein, das daneben geöffnet ist. Die `.tar.gz`-Datei entpackst du dort, wo sie bleiben soll, und startest `start.sh`; `add-to-menu.sh` trägt das Programm in dein Menü ein. Auf einem neueren Ubuntu verlangt die `.tar.gz`-Fassung einmal zwei Befehle mit Administratorpasswort und nennt sie. Nichts davon wurde auf einem echten Computer gesehen.

Bisher haben nur automatische Rechner die App installiert und gestartet, auf einem Mac mit Apple-Chip und auf Windows mit einem Prozessor von Intel oder AMD. Die Datei für Intel-Macs wurde noch nie gestartet, und die Windows-Datei noch nie auf einem ARM-Prozessor ausprobiert. Ein Rechner von GitHub mit Ubuntu und einem virtuellen Bildschirm hat die Linux-Dateien installiert, gestartet und entfernt. **Auf einem echten Computer hat sie noch niemand ausprobiert**, weder unter Debian noch unter einem anderen System, und für Linux auf ARM wird keine Datei veröffentlicht.

**Eine neue Version:** Wähle im Menü **Nach neuer Version suchen** (unter Windows und Linux drückst du Alt, um es zu sehen): Die Seite mit den Versionen öffnet sich. Installiere die neue Datei über die alte: Deine Firma liegt nicht im Programm, sie bleibt.

**Wo deine Firma liegt:** in `~/.simcitybusiness/demo` auf dem Mac, `%USERPROFILE%\.simcitybusiness\demo` unter Windows, mit deinem API-Schlüssel, falls du einen eingegeben hast. Die App bleibt in diesem Ordner, auch bei echter Arbeit.

**Das Programm entfernen:** Auf dem Mac ziehst du `SimCityBusiness.app` aus Programme in den Papierkorb. Unter Windows öffnest du **Einstellungen**, **Apps**, suchst <!-- name -->SimCityBusiness<!-- /name --> und wählst **Deinstallieren**. Deine Firma bleibt. Um auch sie zu löschen, lösch den Ordner `.simcitybusiness` in deinem persönlichen Ordner. Das Fenster speichert außerdem eigene Einstellungen in `~/Library/Application Support/SimCityBusiness` oder `%APPDATA%\SimCityBusiness`. Unter Linux: bei der `.deb` `sudo apt remove simcitybusiness`; bei der `.tar.gz` `add-to-menu.sh --remove` ausführen und dann den Ordner löschen. Die Firma liegt auch dort in `~/.simcitybusiness/demo`, die Fenstereinstellungen in `~/.config/SimCityBusiness`.

**Auf dem Handy:** Die Demo als Webseite ([im englischen README](README.md#the-demo-as-a-web-page)) ist online: [simcitybusiness.com/play](https://simcitybusiness.com/play/). Ein Handy lässt die Agenten nicht laufen.

### Mit Node.js, ohne die App

Du brauchst [Node.js](https://nodejs.org/) 20 oder neuer. Das Programm selbst muss nichts installieren.

### Ohne git, per Doppelklick

1. Drück auf der Seite dieses Repositorys den grünen Knopf **Code** und dann **Download ZIP**.
2. Entpack die Datei. Unter Windows: Rechtsklick und **Alle extrahieren**. Aus dem ZIP heraus startet das Programm nicht.
3. Doppelklick im Ordner auf `Start on Mac.command` oder `Start on Windows.bat`. Unter Linux: Rechtsklick auf `start.sh` und **Als Programm ausführen**, falls dein Dateimanager das anbietet, oder `sh start.sh` in einem Terminal in diesem Ordner.

Ein Textfenster geht auf, dann dein Browser mit der Demo. Wenn du das Textfenster schließt, endet das Programm. Fehlt Node.js oder ist es zu alt, sagt das Fenster, wo du es bekommst: Nichts wird für dich heruntergeladen oder installiert.

Die Adresse, die das Fenster zeigt, ist dein Eingang: Sie endet mit einem Geheimnis deines Computers, gib sie nicht weiter. Hat sie deinen Browser einmal eingelassen, genügt dort `http://127.0.0.1:4870/` (mit dem angezeigten Port), auch nach einem Neustart. Ein anderer Browser bekommt nur eine Seite, die sagt, das Programm aus seinem Fenster zu öffnen. Ist dein Browser unter Linux ein „Snap“ (Firefox unter Ubuntu), kopier die ganze Adresse beim ersten Mal selbst. Die Grenzen dieses Schutzes stehen (auf Englisch) in [SECURITY.md](SECURITY.md#known-limits).

Dein Computer warnt dich vielleicht, weil diese Dateien aus dem Internet kommen und nicht signiert sind. **Dieser Weg per Doppelklick wurde noch nicht auf einem echten Computer ausprobiert**, und die Wörter können bei dir anders lauten:

- **Mac:** Schließ die Warnung, ohne den blauen Knopf zu drücken: Er legt die Datei in den Papierkorb. Öffne **Systemeinstellungen**, dann **Datenschutz & Sicherheit**, drück **Dennoch öffnen** und im nächsten Fenster noch einmal. macOS fragt dann nach Touch ID oder dem Passwort deines Computers: Das ist normal. Unter einem älteren macOS: Rechtsklick auf die Datei, **Öffnen** und dann noch einmal **Öffnen**.
- **Windows:** Bei „Der Computer wurde durch Windows geschützt“ drück **Weitere Informationen** und dann **Trotzdem ausführen**. Bei „Datei öffnen - Sicherheitswarnung“ drück **Ausführen**.

Tu das nur bei einer Kopie, die du selbst aus diesem Repository geladen hast.

### Mit git

Du brauchst zusätzlich [git](https://git-scm.com/):

```
git clone https://github.com/Datch06/simcitybusiness.git
cd simcitybusiness
node bin/cli.js --demo --lang de
```

Mit Strg+C im Terminal hörst du auf. Öffnet sich der Browser nicht, kopier die ganze Adresse aus dem Terminal hinein. Die Sprache einer Firma änderst du in ihren Optionen.

## Was es nicht tut

- Die Angestellten senden, veröffentlichen und bezahlen nichts. Sie schreiben nur Dateien in den Ordner ihres Auftrags.
- Sie können keine Befehle auf deinem Computer ausführen.
- Sie lesen dort nichts anderes, außer du öffnest ihnen einen Ordner und gibst ihn einem Auftrag.
- In der Demo verlässt nichts deinen Computer. Bei echter Arbeit geht an Anthropic, was für den Auftrag gebraucht wird.
- Es läuft nicht, wenn es geschlossen ist.
- Kein Zugriff vom Handy, keine Konten, keine Nutzung zu mehreren.
- Ein Mensch hat es bisher nur auf dem Mac ausprobiert. Unter Windows haben es nur automatische Rechner gestartet.

## Alles Weitere

Was man im Programm macht, was echte Arbeit kosten kann, wo deine Daten liegen und wie man ein Paket schreibt, steht im [englischen README](README.md).

Dies ist ein unabhängiges Projekt. Es stammt nicht von Electronic Arts, dem Inhaber der Marke SimCity, und wird von Electronic Arts weder gefördert noch gebilligt.

Lizenz: [Apache 2.0](LICENSE).
