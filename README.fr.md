# <!-- name -->SimCityBusiness<!-- /name -->

[English](README.md) · [Español](README.es.md) · [Deutsch](README.de.md) · [Italiano](README.it.md) · [Português (Brasil)](README.pt-BR.md)

**Organise tes agents IA et gère ton entreprise de A à Z.**

Un logiciel gratuit, à code ouvert, installé sur ton ordinateur. Tes agents IA ont chacun leur poste et leur bureau, ils se passent le travail, ils préparent, et c’est toi qui dis oui ou non. Tu vois toute l’entreprise d’un coup d’œil, comme un immeuble vu de haut.

Les messages, les réseaux sociaux et les factures sont en route : ils n’y sont pas encore.

![Une courte séquence : un travail fini est lu et validé, quelqu’un pose une question au patron, puis une page web est renvoyée pour correction](docs/images/play.gif)


Première version. L'entreprise de démonstration marche du début à la fin. Le travail réel avec une clé d'IA marche aussi, mais n'a été essayé que sur quatre petites missions.
Les images viennent de la version anglaise.

Deux choses à savoir avant de commencer. **Personne ne l'a encore utilisé sur un vrai ordinateur Windows** : seuls nos essais automatiques y tournent. Et les textes en espagnol, en allemand, en italien et en portugais du Brésil n'ont été relus par personne dont c'est la langue. Si quelque chose casse ou sonne faux, ouvre un ticket (« issue »).

## À quoi il sert

1. **Donner une mission.** Choisis une idée, ou écris une phrase dans la case du bas. Tu peux y joindre jusqu'à cinq fichiers texte (`.txt`, `.md`, `.csv`, `.json`, `.html`, 200 Ko chacun) : avec le trombone, ou en les déposant sur la case. Le travail réel les lit ; la démonstration dit seulement qu'elle les a reçus.
2. **Voir qui la prend.** Clique sur une personne pour voir ce qu'elle fait.
3. **Répondre aux questions qui montent jusqu'à toi.** Les employés demandent d'abord à leur chef.
4. **Juger la pièce finie.** Elle est montrée avec ce que tu avais demandé ; chaque fichier s'enregistre en entier, même quand un très long est coupé à l'écran. Valide, demande une correction, ou abandonne. Quand elle revient corrigée, la version d'avant peut encore être enregistrée. Ce que tu valides reste dans le carnet, page Travaux. Dans la démonstration, certaines pièces cachent une erreur : la repérer rapporte.
5. **Grandir.** Le travail validé rapporte des pièces et des niveaux. Chacun des dix premiers niveaux ajoute quelque chose qui se voit : une enseigne, un terrain à bâtir, un food truck, un étang. Les pièces servent à embaucher, à construire et à décorer. Elles ne s'achètent pas. Ton prochain objectif est toujours en haut du bureau, et un petit objectif revient chaque jour.
6. **Faire venir une équipe.** Un pack, c'est une équipe toute prête avec son bureau. Tu vois qui arrive et un travail fini avant de dire oui.
7. **Régler les choses une fois.** Coche « Toujours répondre ça » pour garder une réponse comme règle maison. Une tâche régulière revient les jours et à l'heure que tu choisis.

Dans ta propre entreprise, deux personnes travaillent en même temps (de 1 à 8, dans les réglages) et 20 nouvelles missions peuvent démarrer chaque jour. L'entreprise de démonstration en a trois à la fois et 100 missions.

Le logiciel s’utilise au clavier et nomme ses boutons pour les lecteurs d'écran ; il n'a pas été vérifié avec un vrai lecteur d'écran. Si ton système demande moins d'animations, personne ne marche dans le bureau et il n'y a pas de confettis.

![Un travail fini, avec les trois choix](docs/images/review.png)

![Embaucher un employé](docs/images/hire.png)

![L'écran des packs : qui arrive, ce qu'ils savent faire, et un travail fini](docs/images/packs.png)

![La mise en page des petits écrans](docs/images/phone.png)

La dernière image est la mise en page des écrans étroits. On ne peut pas encore ouvrir le logiciel depuis un téléphone : il n'écoute que sur ton ordinateur.

<!-- install -->
## Lancer en deux minutes

**Il te faut** macOS 13 ou plus, Windows 10 ou 11 en 64 bits, ou un Linux 64 bits avec un bureau graphique. Ça ne démarre pas ? Voir [Ça ne démarre pas](docs/TROUBLESHOOTING.fr.md).

### L’application, pour Mac, Windows et Linux

Elle a sa propre fenêtre : pas de Node.js, pas de terminal, pas de navigateur à ouvrir. Télécharge le fichier de ton ordinateur. [docs/DESKTOP.md](docs/DESKTOP.md) (en anglais) dit comment les fichiers sont fabriqués.

| Ton ordinateur | Fichier |
|---|---|
| Mac avec une puce Apple | [`SimCityBusiness-mac-apple-silicon.dmg`](https://github.com/Datch06/simcitybusiness/releases/latest/download/SimCityBusiness-mac-apple-silicon.dmg) |
| Mac avec un processeur Intel | [`SimCityBusiness-mac-intel.dmg`](https://github.com/Datch06/simcitybusiness/releases/latest/download/SimCityBusiness-mac-intel.dmg) |
| Windows (un ordinateur à processeur ARM prend le même fichier) | [`SimCityBusiness-windows.exe`](https://github.com/Datch06/simcitybusiness/releases/latest/download/SimCityBusiness-windows.exe) |
| Linux, Intel ou AMD : Debian, Ubuntu et proches | [`SimCityBusiness-linux.deb`](https://github.com/Datch06/simcitybusiness/releases/latest/download/SimCityBusiness-linux.deb) |
| Linux, Intel ou AMD : les autres systèmes | [`SimCityBusiness-linux.tar.gz`](https://github.com/Datch06/simcitybusiness/releases/latest/download/SimCityBusiness-linux.tar.gz) |

[Toutes les versions, et les empreintes des fichiers](https://github.com/Datch06/simcitybusiness/releases).

Rien n’est encore signé : ton ordinateur t’avertit la première fois. N’accepte qu’un fichier pris dans ce dépôt.

- **Mac :** ouvre le fichier `.dmg`, glisse le logiciel dans **Applications** et ouvre-le de là. Un message dit « Apple n’a pas pu confirmer » que le programme est sans danger. Ferme avec **Terminé**, pas avec le bouton bleu : il met le logiciel à la corbeille. Ouvre ensuite **Réglages Système**, **Confidentialité et sécurité**, appuie sur **Ouvrir quand même**, puis encore sur **Ouvrir quand même** dans la fenêtre suivante, et confirme avec Touch ID ou le mot de passe de ton Mac : c’est normal.
- **Windows :** ouvre le fichier. Attends-toi à « Windows a protégé votre ordinateur » : appuie sur **Informations complémentaires**, puis sur **Exécuter quand même**. **Nous avons vu cet avertissement sur une machine de GitHub, en anglais, pas encore sur un vrai PC.** L’installation ne demande pas d’administrateur.
- **Linux :** pour le `.deb`, double-clique dessus, ou tape `sudo apt install ./SimCityBusiness-linux.deb` dans un terminal ouvert à côté. Pour le `.tar.gz`, décompresse-le là où il restera et lance `start.sh` ; `add-to-menu.sh` ajoute le logiciel à ton menu. Sur un Ubuntu récent, le `.tar.gz` demande une fois deux commandes avec un mot de passe administrateur, et dit lesquelles. Rien de cela n’a été vu sur un vrai ordinateur.

Pour l’instant, seules des machines automatiques ont installé et lancé l’application, sur un Mac à puce Apple et sur un Windows à processeur Intel ou AMD. Le fichier pour Mac Intel n’a jamais été lancé, et celui de Windows n’a jamais été essayé sur un processeur ARM. Une machine de GitHub, sous Ubuntu avec un écran virtuel, a installé, lancé et retiré les fichiers Linux. **Personne ne les a essayés sur un vrai ordinateur**, ni sur Debian ni sur un autre système, et aucun fichier n’est publié pour Linux sur ARM.

**Une nouvelle version :** choisis **Chercher une nouvelle version** dans le menu (sous Windows et Linux, appuie sur Alt pour le voir) : la page des versions s’ouvre. Installe le nouveau fichier par-dessus l’ancien : ton entreprise n’est pas dans le programme, elle reste.

**Où est rangée ton entreprise :** dans `~/.simcitybusiness/demo` sur Mac, `%USERPROFILE%\.simcitybusiness\demo` sous Windows, avec ta clé d’API si tu en as donné une. L’application reste sur ce dossier, même pour le vrai travail.

**Pour enlever le logiciel :** sur Mac, mets `SimCityBusiness.app` à la corbeille depuis Applications. Sous Windows, ouvre **Paramètres**, **Applications**, cherche <!-- name -->SimCityBusiness<!-- /name --> et choisis **Désinstaller**. Ton entreprise reste. Pour l’effacer aussi, supprime le dossier `.simcitybusiness` de ton dossier personnel. La fenêtre garde aussi ses propres réglages dans `~/Library/Application Support/SimCityBusiness` ou `%APPDATA%\SimCityBusiness`. Sous Linux, avec le `.deb`, `sudo apt remove simcitybusiness` ; avec le `.tar.gz`, lance `add-to-menu.sh --remove`, puis supprime son dossier. L’entreprise est là aussi dans `~/.simcitybusiness/demo`, et les réglages de la fenêtre dans `~/.config/SimCityBusiness`.

**Sur un téléphone :** la démonstration en page web ([plus bas](#la-démonstration-en-page-web)) est en ligne : [simcitybusiness.com/play](https://simcitybusiness.com/play/). Un téléphone ne fait pas tourner les agents.

### Avec Node.js, sans l’application

Il te faut [Node.js](https://nodejs.org/) 20 ou plus. Le logiciel lui-même n'a rien à installer.

### Sans git, par double-clic

1. Sur la page de ce dépôt, appuie sur le bouton vert **Code**, puis sur **Download ZIP**.
2. Décompresse le fichier. Sous Windows, fais un clic droit dessus et choisis **Extraire tout** : le logiciel ne démarre pas depuis l'intérieur du ZIP.
3. Dans le dossier, double-clique sur `Start on Mac.command` ou `Start on Windows.bat`. Sous Linux, fais un clic droit sur `start.sh` et choisis **Exécuter comme un programme** si ton gestionnaire de fichiers le propose, ou tape `sh start.sh` dans un terminal ouvert dans ce dossier.

Une fenêtre de texte s'ouvre, puis ton navigateur, sur la démonstration. Fermer la fenêtre de texte arrête le logiciel. Si Node.js manque ou est trop ancien, la fenêtre dit où le prendre : rien n'est téléchargé ni installé à ta place.

Ton ordinateur peut t'avertir, parce que ces fichiers viennent d'internet et ne sont pas signés. **Ce chemin par double-clic n'a pas encore été essayé sur un vrai ordinateur**, et les mots peuvent être différents chez toi :

- **Mac :** ferme l'avertissement avec **Terminé**, pas avec le bouton bleu : il met le fichier à la corbeille. Ouvre **Réglages Système**, puis **Confidentialité et sécurité**, appuie sur **Ouvrir quand même**, puis encore sur **Ouvrir quand même** dans la fenêtre suivante. macOS te demande alors Touch ID ou le mot de passe de ton ordinateur : c'est normal. Sur un macOS plus ancien, fais un clic droit sur le fichier, choisis **Ouvrir**, puis encore **Ouvrir**.
- **Windows :** sur « Windows a protégé votre ordinateur », appuie sur **Informations complémentaires**, puis sur **Exécuter quand même**. Sur « Fichier ouvert - Avertissement de sécurité », appuie sur **Exécuter**.

N'accepte que pour une copie que tu as téléchargée toi-même depuis ce dépôt.

### Un seul fichier, avec Node.js dedans

**Aucun paquet de ce genre n'est encore publié.** Le dépôt sait en fabriquer un par système, à décompresser puis à lancer par double-clic, sans Node.js à installer et sans Docker :

```
node scripts/package.js mac-arm64
```

Les systèmes sont `mac-arm64` (puce Apple), `mac-x64` (Mac Intel), `windows-x64`, `windows-arm64`, `linux-x64` et `linux-arm64`. La commande télécharge Node.js depuis [nodejs.org/dist](https://nodejs.org/dist/) et écrit un dossier et un ZIP (`tar.gz` pour Linux) dans `dist-package/`. Le workflow **package**, lancé à la main dans l'onglet Actions, fabrique les six et les garde comme fichiers de son exécution.

**Ce qu'il y a dedans :**

- le logiciel, sans ses essais ;
- le Node.js officiel, sans changement, dans `runtime/`, avec sa licence dans `runtime/LICENSE` et son adresse d'origine dans `runtime/ORIGIN.txt` ;
- le fichier de démarrage de ce système. Il prend d'abord le Node.js de `runtime/`, puis celui de ton ordinateur, et dit quoi installer quand aucun des deux ne marche.

Pour le travail réel, écris `./runtime/node` (Mac et Linux) ou `.\runtime\node.exe` (Windows) là où cette page écrit `node`, dans un terminal ouvert dans le dossier du logiciel : `./runtime/node bin/cli.js key`.

**Vérifie le fichier que tu as.** Chaque paquet arrive avec un second fichier, du même nom terminé par `.sha256`. Les deux dans un même dossier :

- Mac : `shasum -a 256 -c NOM.zip.sha256`
- Linux : `sha256sum -c NOM.tar.gz.sha256`
- Windows, dans PowerShell : `Get-FileHash NOM.zip`, puis compare avec les lettres et chiffres de `NOM.zip.sha256` (les majuscules ne comptent pas).

Cela montre que le fichier est arrivé entier, pas qui l'a fait : prends les deux à un endroit sûr. Le Node.js contenu est vérifié à la fabrication : son archive doit avoir l'empreinte écrite dans [scripts/node-pinned.json](scripts/node-pinned.json), sinon rien n'est fabriqué. Tu peux comparer ce fichier avec le `SHASUMS256.txt` que nodejs.org publie pour la même version.

Les paquets ne sont pas signés : ton ordinateur peut t'avertir comme ci-dessus. **Aucun paquet n'a encore été fabriqué avec le vrai Node.js ni essayé sur un vrai ordinateur.**

### Avec git

Il te faut aussi [git](https://git-scm.com/) :

```
git clone https://github.com/Datch06/simcitybusiness.git
cd simcitybusiness
node bin/cli.js --demo --lang fr
```

Ctrl+C dans le terminal arrête le logiciel. `--lang fr` crée une nouvelle entreprise de démonstration en français. La langue d'une entreprise se change dans ses réglages.

`node bin/cli.js --help` liste les options. Le logiciel prend le port 4870, ou le suivant qui est libre ; `--port` en choisit un autre, `--no-open` laisse le navigateur fermé, et `--speed 2` fait travailler l'équipe de démonstration deux fois plus vite.

### Ensuite

Ton navigateur s'ouvre sur une petite entreprise déjà au travail. Sinon, copies-y l'adresse entière écrite dans la fenêtre de texte ou dans le terminal.

**Cette adresse est ton entrée.** Elle finit par un secret de ton ordinateur : ne la partage pas. Elle fait entrer ton navigateur, puis quitte la barre d'adresse. Ensuite `http://127.0.0.1:4870/` (avec le port affiché) suffit dans ce navigateur : mets-la en favori si tu veux, elle marche encore après un redémarrage. Un navigateur qui n'est jamais entré ne reçoit qu'une page qui dit d'ouvrir le logiciel depuis sa fenêtre. Un navigateur qui efface les données des sites en se fermant, ou une fenêtre privée, redemande l'adresse entière. Sous Linux, si ton navigateur est un « snap » (Firefox sous Ubuntu), copie l'adresse entière la première fois : le logiciel ne peut pas l'y faire entrer lui-même. Ce que cela ne protège pas est dit dans [SECURITY.md](SECURITY.md#known-limits) (en anglais).

**La démonstration ne demande ni IA, ni clé, ni compte, ni réseau.** Son travail est un texte d'exemple, fait pour montrer le logiciel.

## Le travail réel avec ta clé

Le logiciel sait appeler l'API d'Anthropic avec **ta** clé. C'est alors **toi** qu'Anthropic facture.
**Avec une formule Claude Max, Ultra ou Team**, du crédit d'API est compris chaque mois ([100 $ avec Max, 200 $ avec Ultra](https://platform.claude.com/docs/en/about-claude/api-credits-for-subscribers), lu le 27 décembre 2026, page en anglais). Relie-le une fois à ton compte Console, dans les réglages de facturation de claude.ai : tes missions sont alors payées d'abord avec lui. Les formules Free, Pro et Enterprise n'en ont pas.

**L'essai avec une vraie clé n'a duré qu'un jour**, le 24 décembre 2026, fait par ses auteurs, sur un Mac, avec le modèle par défaut. Quatre petites missions inventées ont toutes été rendues :

| Mission | Compté par le logiciel | Durée |
|---|---|---|
| Une courte fiche produit, puis une correction | 0,11 $ | 18 s, puis 10 s |
| Une page web pour un stand de marché | 0,15 $ | 41 s |
| Un tableau de prix, avec recherches sur le web | 0,39 $ | 55 s |
| Une carte de Noël, avec une question au patron | 0,06 $ | 21 s, sans compter l'attente de la réponse |

Ces montants n'ont pas été comparés à la facture d'Anthropic, et aucune mission n'a atteint une limite avec une vraie clé. Surveille donc ta première facture.

Tape ces deux commandes dans un terminal ouvert dans le dossier du logiciel (sans git : le dossier décompressé) :

```
node bin/cli.js key
node bin/cli.js
```

La première commande demande la clé sans l'afficher. La seconde ouvre ta propre entreprise, à part de la démonstration. Sa page prend la langue de ton navigateur.

Tu peux aussi te passer de la première commande et coller la clé dans la page, dans un champ masqué. Au premier lancement, la personne de l'accueil te demande, une question à la fois : démonstration ou vrai travail, le nom de ton entreprise, ta clé, ce que l'équipe peut lire et ton plafond de dépense. Chaque question se passe, se refait ou se retire. C'est une liste écrite dans le logiciel : aucune IA n'est appelée et aucune clé n'est nécessaire pour la parcourir. Pour y revenir : **Le carnet**, **Réglages**, **Accès et outils**.

Dans les réglages, tu peux aussi choisir **Vrai travail** directement. Le logiciel dit ce qui est envoyé, ce que coûte souvent une mission et où il s'arrête, puis il attend ton oui. Ces questions n'ont pas encore été essayées dans un vrai navigateur.

**Ce que tu reçois.** Un fichier fini, avec la liste de ce que l'employé n'a pas pu vérifier. Quand le service a un chef, il relit le travail de son équipe avant toi (tu peux l'enlever), et la page le dit quand il n'a pas pu. L'employé a pour consigne de marquer `[à compléter]` un fait que personne n'a donné, pas de l'inventer. Cela reste une IA : vérifie les chiffres et les faits.

**Quand ça s'arrête** (pas de réseau, clé refusée, limite atteinte), rien n'est perdu. Le logiciel dit pourquoi en une phrase, et le travail reprend là où il en était. Si la ligne est coupée après le départ d'une demande, elle peut quand même être facturée : la mission s'arrête et c'est toi qui décides de continuer.

**Ce que ça peut coûter.** Au départ, le logiciel s'arrête avant de dépasser 0,50 dollar pour une mission ou 2 dollars dans la journée. Les deux se changent. Le prix s'affiche avant, pendant et après chaque mission. Une seule chose peut dépasser ces limites : une recherche web, car personne ne sait d'avance combien elle rapporte. Elle est comptée, puis le logiciel s'arrête.
Ce sont des estimations faites par le logiciel : seule la facture d'Anthropic compte. Mets aussi une limite de dépense dans ton compte Anthropic.
Lire un fichier joint coûte de l'argent, et un gros fichier peut arrêter une mission : avec le modèle par défaut, envoyer un fichier de 200 Ko à l'IA demande de mettre de côté plus que la limite par défaut d'une mission : elle s'arrête et te demande davantage.

| Modèle | Entrée, par million de jetons | Sortie, par million de jetons |
|---|---|---|
| `claude-opus-5-6` (par défaut) | 4 $ | 20 $ |
| `claude-sonnet-5-6` | 2 $ | 10 $ |
| `claude-haiku-5-5` (demandes jusqu'à 100 000 jetons) | 0,10 $ | 0,50 $ |

Une recherche sur le web coûte 0,01 $. Prix lus le 24/12/2026 sur la [page officielle](https://platform.claude.com/docs/en/about-claude/pricing) ; ils peuvent changer. Détails (en anglais) : [docs/ENGINES.md](docs/ENGINES.md).

### Dossiers ouverts à l'équipe

Avec le vrai travail seulement. Dans **Réglages**, sous **Dossiers ouverts à l'équipe**, écris le chemin d'un dossier, ou appuie sur **Documents**, **Bureau** ou **Téléchargements**. Le logiciel dit que ce que l'équipe y lit est envoyé à Anthropic avec ta clé, puis il attend ton oui. Trois dossiers au plus.
Sur un Mac, le système peut refuser un dossier au logiciel. Le logiciel dit alors où l'autoriser, propose d'ouvrir ces réglages et revérifie quand tu le demandes. Cela n'a pas encore été essayé sur un Mac.

Un dossier n'est pas lu par toutes les missions : quand tu en écris une, coche **Peut lire** sous la case. Une telle mission **n'a pas la recherche sur le web**. Elle peut lister le dossier et lire ses fichiers `.txt`, `.md`, `.csv`, `.json` et `.html`, 200 Ko chacun. Elle ne peut rien y changer, et les fichiers cachés et les liens sont refusés. La pièce rendue donne la liste des fichiers lus. Lire coûte de l'argent, comme les fichiers joints.

**Retirer** ferme un dossier tout de suite, même en pleine mission. Ce qui est déjà parti ne se reprend pas, et repart avec chaque demande de cette mission tant que tu ne l'arrêtes pas. La démonstration et la page web n'ont pas cette option, et elle n'a pas encore été essayée avec une vraie clé.

## Où restent les données

- Tout s'écrit dans `~/.simcitybusiness`, dans ton dossier personnel. La démonstration utilise `~/.simcitybusiness/demo`. `--data DOSSIER`, ou la variable `SIMCITYBUSINESS_DATA`, en choisit un autre : la démonstration est alors dans son sous-dossier `demo`.
- Ta clé est dans le fichier `key` de ce dossier. Sur Mac et Linux, il n'est lisible que par toi ; sous Windows, le logiciel ne règle ni ne vérifie qui peut le lire. Si tu la colles dans la page, elle part une seule fois vers le logiciel sur ton ordinateur, qui l'écrit dans ce fichier : le logiciel ne la renvoie jamais à la page et ne la met ni dans son état, ni dans son journal, ni dans ses messages, ni dans ses fichiers enregistrés. Un gestionnaire de mots de passe ou ton navigateur peut quand même proposer de garder ce que tu colles.
- Le fichier `page-secret` de ce dossier est ce qui fait entrer un navigateur dans ton entreprise. Ne le partage pas.
- Quand la variable `ANTHROPIC_API_KEY` est définie, elle sert à la place de ce fichier. `node bin/cli.js key --forget` efface le fichier.
- Avec la démonstration, rien ne sort de ton ordinateur.
- Avec le travail réel, ce dont l'employé a besoin (la mission, ses fichiers, ceux que tu as joints, tes règles maison, et ce qu'il lit dans un dossier donné à cette mission) est envoyé à Anthropic.
- Les fichiers joints sont copiés dans le dossier de la mission, sous `attached`. Ils ne font partie du travail rendu que si l'employé les a modifiés.
- Le logiciel n'envoie rien à ses auteurs. Aucune mesure d'usage.
- Pour repartir de zéro, arrête le logiciel et efface le dossier.

## La démonstration en page web

Pour ceux qui n'installeront rien, une commande fabrique la démonstration sous forme de simple page web :

```
node scripts/build-web.js --serve
```

Elle s'ouvre à l'adresse écrite dans le terminal, et les fichiers sont dans `dist-web/`. Pose-les chez n'importe quel hébergeur de fichiers, dans un sous-dossier si tu veux. Il n'y a aucun serveur à faire tourner.
L'entreprise de chaque personne reste dans son navigateur. La page n'envoie rien, et le travail réel n'y est pas.

Dans les réglages de cette page, « Enregistrer dans un fichier » donne un fichier que le logiciel installé sait ouvrir :

```
node bin/cli.js open FICHIER
```

Cette commande ne remplace jamais une entreprise que tu as déjà : ajoute `--data DOSSIER` pour ouvrir l'autre à côté. Pour retrouver cette entreprise plus tard, lance `node bin/cli.js` (avec le même `--data` si tu en as donné un) : le double-clic ouvre la démonstration, qui est à part.

Le logiciel installé a les deux dans ses réglages : « Enregistrer dans un fichier » et « Ouvrir un fichier enregistré ». Là, ton entreprise est d'abord copiée dans le dossier `backups` de tes données. Seule une démonstration tient dans un fichier : après du vrai travail, ferme le logiciel et copie plutôt son dossier, sans les fichiers `key`, qui contient ta clé d’API, et `page-secret`, qui ouvre ton entreprise.

## Ce qu'il ne fait pas

- Il n'envoie, ne publie et ne paie rien. Les employés écrivent seulement des fichiers dans le dossier de leur mission.
- Ils ne peuvent lancer aucune commande sur ton ordinateur.
- Ils n'y lisent rien d'autre, sauf si tu leur ouvres un dossier et le donnes à une mission.
- Fermé, il ne travaille pas. Une tâche régulière dont l'heure est passée part si tu ouvres le logiciel plus tard le même jour ; les jours manqués ne sont pas rattrapés.
- Pas d'accès depuis le téléphone, pas de compte, pas d’usage à plusieurs.
- Une personne ne l’a essayé que sur Mac. Sous Windows, seules des machines automatiques l’ont lancé.

## Écrire un pack

Un pack ajoute un métier entier : ses rôles, son bureau, son équipe, des exemples de travail fini, des tâches régulières. C'est un dossier de fichiers texte, et rien n'y est jamais exécuté :

```
boulangerie/
  pack.json
  roles/notes-du-boulanger.md
```

[docs/PACKS.md](docs/PACKS.md) (en anglais) donne un exemple complet et le contrôle de sécurité. Quatre packs sont fournis, gratuits : une petite boutique, un petit restaurant, un studio de contenu et un artisan du bâtiment. Ils sont dans `packs/`.

## Gratuit et payant

Le logiciel sur ton ordinateur est gratuit et le reste. Plus tard, nous pensons vendre ce qui nous coûte à faire tourner ou à tenir à jour : décider depuis son téléphone, et des packs métiers entretenus. Ni l'un ni l'autre n'existe aujourd'hui.

## Aider

[CONTRIBUTING.md](CONTRIBUTING.md) pour changer le logiciel, [docs/LANGUAGES.md](docs/LANGUAGES.md) (en anglais) pour ajouter une langue, [SECURITY.md](SECURITY.md) pour signaler un défaut de sécurité.

C’est un projet indépendant, ni fait, ni parrainé, ni approuvé par Electronic Arts, propriétaire de la marque SimCity.

## Licence

[Apache 2.0](LICENSE). La vue 3D utilise [three.js](web/vendor/three/) r187 sous licence MIT, avec earcut sous licence ISC, voir [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
