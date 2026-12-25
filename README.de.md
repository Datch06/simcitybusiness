# <!-- name -->SimCityBusiness<!-- /name -->

[English](README.md) · [Français](README.fr.md) · [Español](README.es.md) · [Italiano](README.it.md) · [Português (Brasil)](README.pt-BR.md)

**Ein Managementspiel, in dem deine Angestellten KI-Agenten sind: Sie machen die Arbeit, und du sagst Ja oder Nein.**

![Eine kurze Partie: Eine Teamleitung bringt eine Frage, zwei Arbeiten werden freigegeben, dann wird ein Fehler entdeckt und zurückgegeben](docs/images/play.gif)

Frühe Version. Die Demofirma funktioniert von Anfang bis Ende und braucht weder KI noch Schlüssel, Konto oder Netz: Ihre Arbeiten sind vorab geschriebene Beispieltexte. Echte Arbeit mit deinem eigenen API-Schlüssel ist möglich; Anthropic stellt sie dir dann in Rechnung. Die Bilder stammen aus der englischen Version.

Zwei Dinge vorab. **Auf einem echten Windows-Computer hat es noch niemand gespielt**: Dort laufen nur unsere automatischen Tests. Und die Texte auf Spanisch, Deutsch, Italienisch und brasilianischem Portugiesisch hat noch niemand gelesen, dessen Muttersprache das ist. Wenn etwas nicht geht oder falsch klingt, öffne bitte ein Issue.

## In zwei Minuten starten

Du brauchst [Node.js](https://nodejs.org/) 20 oder neuer. Das Spiel selbst muss nichts installieren.

### Ohne git, per Doppelklick

1. Drück auf der Seite dieses Repositorys den grünen Knopf **Code** und dann **Download ZIP**.
2. Entpack die Datei. Unter Windows: Rechtsklick und **Alle extrahieren**. Aus dem ZIP heraus startet das Spiel nicht.
3. Doppelklick im Ordner auf `Start on Mac.command` oder `Start on Windows.bat`. Unter Linux: Rechtsklick auf `start.sh` und **Als Programm ausführen**, falls dein Dateimanager das anbietet, oder `sh start.sh` in einem Terminal in diesem Ordner.

Ein Textfenster geht auf, dann dein Browser mit der Demo. Wenn du das Textfenster schließt, endet das Spiel. Fehlt Node.js oder ist es zu alt, sagt das Fenster, wo du es bekommst: Nichts wird für dich heruntergeladen oder installiert.

Dein Computer warnt dich vielleicht, weil diese Dateien aus dem Internet kommen und nicht signiert sind. **Dieser Weg per Doppelklick wurde noch nicht auf einem echten Computer ausprobiert**, und die Wörter können bei dir anders lauten:

- **Mac:** Schließ die Warnung, öffne **Systemeinstellungen**, dann **Datenschutz & Sicherheit**, und drück **Dennoch öffnen**. macOS fragt dann nach dem Passwort deines Computers: Das ist normal. Unter einem älteren macOS: Rechtsklick auf die Datei, **Öffnen** und dann noch einmal **Öffnen**.
- **Windows:** Bei „Der Computer wurde durch Windows geschützt“ drück **Weitere Informationen** und dann **Trotzdem ausführen**. Bei „Datei öffnen - Sicherheitswarnung“ drück **Ausführen**.

Tu das nur bei einer Kopie, die du selbst aus diesem Repository geladen hast.

### Mit git

Du brauchst zusätzlich [git](https://git-scm.com/):

```
git clone https://github.com/Datch06/simcitybusiness.git
cd simcitybusiness
node bin/cli.js --demo --lang de
```

Mit Strg+C im Terminal hörst du auf. Öffnet sich der Browser nicht, ruf die Adresse aus dem Terminal auf. Die Sprache einer Firma änderst du in ihren Optionen.

## Was es nicht tut

- Die Angestellten senden, veröffentlichen und bezahlen nichts. Sie schreiben nur Dateien in den Ordner ihres Auftrags.
- Sie können keine Befehle auf deinem Computer ausführen.
- In der Demo verlässt nichts deinen Computer. Bei echter Arbeit geht an Anthropic, was für den Auftrag gebraucht wird.
- Es läuft nicht, wenn es geschlossen ist.
- Kein Zugriff vom Handy, keine Konten, kein Spielen im Team.
- Bisher wurde es nur unter macOS ausprobiert.

## Alles Weitere

Was man im Spiel macht, was echte Arbeit kosten kann, wo deine Daten liegen und wie man ein Paket schreibt, steht im [englischen README](README.md).

Dieses Spiel ist ein unabhängiges Projekt. Es stammt nicht von Electronic Arts, dem Inhaber der Marke SimCity, und wird von Electronic Arts weder gefördert noch gebilligt.

Lizenz: [Apache 2.0](LICENSE).
