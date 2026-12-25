# <!-- name -->SimCityBusiness<!-- /name -->

[English](README.md) · [Español](README.es.md) · [Deutsch](README.de.md) · [Italiano](README.it.md) · [Português (Brasil)](README.pt-BR.md)

**Un jeu de gestion où tes employés sont des agents IA : ils font le travail, et tu dis oui ou non.**

![Une courte partie : un chef apporte une question, deux travaux sont validés, puis une erreur est repérée et renvoyée](docs/images/play.gif)


Première version. L'entreprise de démonstration marche du début à la fin. Le travail réel avec une clé d'IA marche aussi, mais n'a été essayé que sur quatre petites missions.
Les images viennent de la version anglaise.

Deux choses à savoir avant de commencer. **Personne n'y a encore joué sur un vrai ordinateur Windows** : seuls nos essais automatiques y tournent. Et les textes en espagnol, en allemand, en italien et en portugais du Brésil n'ont été relus par personne dont c'est la langue. Si quelque chose casse ou sonne faux, ouvre un ticket (« issue »).

## Lancer en deux minutes

Il te faut [Node.js](https://nodejs.org/) 20 ou plus. Le jeu lui-même n'a rien à installer.

### Sans git, par double-clic

1. Sur la page de ce dépôt, appuie sur le bouton vert **Code**, puis sur **Download ZIP**.
2. Décompresse le fichier. Sous Windows, fais un clic droit dessus et choisis **Extraire tout** : le jeu ne démarre pas depuis l'intérieur du ZIP.
3. Dans le dossier, double-clique sur `Start on Mac.command` ou `Start on Windows.bat`. Sous Linux, fais un clic droit sur `start.sh` et choisis **Exécuter comme un programme** si ton gestionnaire de fichiers le propose, ou tape `sh start.sh` dans un terminal ouvert dans ce dossier.

Une fenêtre de texte s'ouvre, puis ton navigateur, sur la démonstration. Fermer la fenêtre de texte arrête le jeu. Si Node.js manque ou est trop ancien, la fenêtre dit où le prendre : rien n'est téléchargé ni installé à ta place.

Ton ordinateur peut t'avertir, parce que ces fichiers viennent d'internet et ne sont pas signés. **Ce chemin par double-clic n'a pas encore été essayé sur un vrai ordinateur**, et les mots peuvent être différents chez toi :

- **Mac :** ferme l'avertissement, ouvre **Réglages Système**, puis **Confidentialité et sécurité**, et appuie sur **Ouvrir quand même**. macOS te demande alors le mot de passe de ton ordinateur : c'est normal. Sur un macOS plus ancien, fais un clic droit sur le fichier, choisis **Ouvrir**, puis encore **Ouvrir**.
- **Windows :** sur « Windows a protégé votre ordinateur », appuie sur **Informations complémentaires**, puis sur **Exécuter quand même**. Sur « Fichier ouvert - Avertissement de sécurité », appuie sur **Exécuter**.

N'accepte que pour une copie que tu as téléchargée toi-même depuis ce dépôt.

### Avec git

Il te faut aussi [git](https://git-scm.com/) :

```
git clone https://github.com/Datch06/simcitybusiness.git
cd simcitybusiness
node bin/cli.js --demo --lang fr
```

Ctrl+C dans le terminal arrête le jeu. `--lang fr` crée une nouvelle entreprise de démonstration en français. La langue d'une entreprise se change dans ses réglages.

`node bin/cli.js --help` liste les options. Le jeu prend le port 4870, ou le suivant qui est libre ; `--port` en choisit un autre, `--no-open` laisse le navigateur fermé, et `--speed 2` fait travailler l'équipe de démonstration deux fois plus vite.

### Ensuite

Ton navigateur s'ouvre sur une petite entreprise déjà au travail. Sinon, ouvre l'adresse écrite dans la fenêtre de texte ou dans le terminal.

**La démonstration ne demande ni IA, ni clé, ni compte, ni réseau.** Son travail est un texte d'exemple, fait pour montrer le jeu.

## Ce qu'on y fait

1. **Donner une mission.** Choisis une idée, ou écris une phrase dans la case du bas. Tu peux y joindre jusqu'à cinq fichiers texte (`.txt`, `.md`, `.csv`, `.json`, `.html`, 200 Ko chacun) : avec le trombone, ou en les déposant sur la case. Le travail réel les lit ; la démonstration dit seulement qu'elle les a reçus.
2. **Voir qui la prend.** Clique sur une personne pour voir ce qu'elle fait.
3. **Répondre aux questions qui montent jusqu'à toi.** Les employés demandent d'abord à leur chef.
4. **Juger la pièce finie.** Elle est montrée avec ce que tu avais demandé ; un fichier très long est coupé à l'écran et peut s'enregistrer en entier. Valide, demande une correction, ou abandonne. Dans la démonstration, certaines pièces cachent une erreur : la repérer rapporte.
5. **Grandir.** Le travail validé rapporte des pièces et des niveaux. Chacun des dix premiers niveaux ajoute quelque chose qui se voit : une enseigne, un terrain à bâtir, un food truck, un étang. Les pièces servent à embaucher, à construire et à décorer. Elles ne s'achètent pas. Ton prochain objectif est toujours en haut du bureau, et un petit objectif revient chaque jour.
6. **Faire venir une équipe.** Un pack, c'est une équipe toute prête avec son bureau. Tu vois qui arrive et un travail fini avant de dire oui.
7. **Régler les choses une fois.** Coche « Toujours répondre ça » pour garder une réponse comme règle maison. Une tâche régulière revient les jours et à l'heure que tu choisis.

Dans ta propre entreprise, deux personnes travaillent en même temps (de 1 à 8, dans les réglages) et 20 nouvelles missions peuvent démarrer chaque jour. L'entreprise de démonstration en a trois à la fois et 100 missions.

Le jeu se joue au clavier et nomme ses boutons pour les lecteurs d'écran ; il n'a pas été vérifié avec un vrai lecteur d'écran. Si ton système demande moins d'animations, personne ne marche dans le bureau et il n'y a pas de confettis.

![Un travail fini, avec les trois choix](docs/images/review.png)

![Embaucher un employé](docs/images/hire.png)

![L'écran des packs : qui arrive, ce qu'ils savent faire, et un travail fini](docs/images/packs.png)

![La mise en page des petits écrans](docs/images/phone.png)

La dernière image est la mise en page des écrans étroits. On ne peut pas encore ouvrir le jeu depuis un téléphone : il n'écoute que sur ton ordinateur.

## Le travail réel avec ta clé

Le jeu sait appeler l'API d'Anthropic avec **ta** clé. C'est alors **toi** qu'Anthropic facture.
**L'essai avec une vraie clé n'a duré qu'un jour**, le 24 décembre 2026, fait par ses auteurs, sur un Mac, avec le modèle par défaut. Quatre petites missions inventées ont toutes été rendues :

| Mission | Compté par le jeu | Durée |
|---|---|---|
| Une courte fiche produit, puis une correction | 0,10 $ | 18 s, puis 10 s |
| Une page web pour un stand de marché | 0,15 $ | 41 s |
| Un tableau de prix, avec recherches sur le web | 0,39 $ | 55 s |
| Une carte de Noël, avec une question au patron | 0,06 $ | 21 s, sans compter l'attente de la réponse |

Ces montants n'ont pas été comparés à la facture d'Anthropic, et aucune mission n'a atteint une limite avec une vraie clé. Surveille donc ta première facture.

Tape ces deux commandes dans un terminal ouvert dans le dossier du jeu (sans git : le dossier décompressé) :

```
node bin/cli.js key
node bin/cli.js
```

La première commande demande la clé sans l'afficher. La seconde ouvre ta propre entreprise, à part de la démonstration. Sa page prend la langue de ton navigateur.
Dans le jeu, ouvre **Le carnet**, puis **Réglages**, et choisis **Vrai travail**. Le jeu dit ce qui est envoyé, ce que coûte souvent une mission et où il s'arrête, puis il attend ton oui.

**Ce que tu reçois.** Un fichier fini, avec la liste de ce que l'employé n'a pas pu vérifier. Quand le service a un chef, il relit le travail de son équipe avant toi (tu peux l'enlever), et la page le dit quand il n'a pas pu. L'employé a pour consigne de marquer `[à compléter]` un fait que personne n'a donné, pas de l'inventer. Cela reste une IA : vérifie les chiffres et les faits.

**Quand ça s'arrête** (pas de réseau, clé refusée, limite atteinte), rien n'est perdu. Le jeu dit pourquoi en une phrase, et le travail reprend là où il en était. Si la ligne est coupée après le départ d'une demande, elle peut quand même être facturée : la mission s'arrête et c'est toi qui décides de continuer.

**Ce que ça peut coûter.** Au départ, le jeu s'arrête avant de dépasser 0,50 dollar pour une mission ou 2 dollars dans la journée. Les deux se changent. Le prix s'affiche avant, pendant et après chaque mission. Une seule chose peut dépasser ces limites : une recherche web, car personne ne sait d'avance combien elle rapporte. Elle est comptée, puis le jeu s'arrête.
Ce sont des estimations faites par le jeu : seule la facture d'Anthropic compte. Mets aussi une limite de dépense dans ton compte Anthropic.
Lire un fichier joint coûte de l'argent, et un gros fichier peut arrêter une mission : avec le modèle par défaut, envoyer un fichier de 200 Ko à l'IA demande de mettre de côté plus que la limite par défaut d'une mission : elle s'arrête et te demande davantage.

| Modèle | Entrée, par million de jetons | Sortie, par million de jetons |
|---|---|---|
| `claude-opus-5-6` (par défaut) | 4 $ | 20 $ |
| `claude-sonnet-5-6` | 2 $ | 10 $ |
| `claude-haiku-5-5` (demandes jusqu'à 100 000 jetons) | 0,10 $ | 0,50 $ |

Une recherche sur le web coûte 0,01 $. Prix lus le 24/12/2026 sur la [page officielle](https://platform.claude.com/docs/en/about-claude/pricing) ; ils peuvent changer. Détails (en anglais) : [docs/ENGINES.md](docs/ENGINES.md).

## Où restent les données

- Tout s'écrit dans `~/.simcitybusiness`, dans ton dossier personnel. La démonstration utilise `~/.simcitybusiness/demo`. `--data DOSSIER`, ou la variable `SIMCITYBUSINESS_DATA`, en choisit un autre : la démonstration est alors dans son sous-dossier `demo`.
- Ta clé est dans le fichier `key` de ce dossier. Sur Mac et Linux, il n'est lisible que par toi ; sous Windows, le jeu ne règle ni ne vérifie qui peut le lire. La page ne reçoit jamais la clé.
- Quand la variable `ANTHROPIC_API_KEY` est définie, elle sert à la place de ce fichier. `node bin/cli.js key --forget` efface le fichier.
- Avec la démonstration, rien ne sort de ton ordinateur.
- Avec le travail réel, ce dont l'employé a besoin (la mission, ses fichiers, ceux que tu as joints, tes règles maison) est envoyé à Anthropic.
- Les fichiers joints sont copiés dans le dossier de la mission, sous `attached`. Ils ne font partie du travail rendu que si l'employé les a modifiés.
- Le jeu n'envoie rien à ses auteurs. Aucune mesure d'usage.
- Pour repartir de zéro, arrête le jeu et efface le dossier.

## La démonstration en page web

Pour ceux qui n'installeront rien, une commande fabrique la démonstration sous forme de simple page web :

```
node scripts/build-web.js --serve
```

Elle s'ouvre à l'adresse écrite dans le terminal, et les fichiers sont dans `dist-web/`. Pose-les chez n'importe quel hébergeur de fichiers, dans un sous-dossier si tu veux. Il n'y a aucun serveur à faire tourner.
L'entreprise de chaque joueur reste dans son navigateur. La page n'envoie rien, et le travail réel n'y est pas.

Dans les réglages de cette page, « Enregistrer dans un fichier » donne un fichier que le jeu installé sait ouvrir :

```
node bin/cli.js open FICHIER
```

Cette commande ne remplace jamais une entreprise que tu as déjà : ajoute `--data DOSSIER` pour ouvrir l'autre à côté. Pour retrouver cette entreprise plus tard, lance `node bin/cli.js` (avec le même `--data` si tu en as donné un) : le double-clic ouvre la démonstration, qui est à part.

Le jeu installé a les deux dans ses réglages : « Enregistrer dans un fichier » et « Ouvrir une partie ». Là, ton entreprise est d'abord copiée dans le dossier `backups` de tes données. Seule une démonstration tient dans un fichier : après du vrai travail, ferme le jeu et copie plutôt son dossier, sans le fichier `key`, qui contient ta clé d’API.

## Ce qu'il ne fait pas

- Il n'envoie, ne publie et ne paie rien. Les employés écrivent seulement des fichiers dans le dossier de leur mission.
- Ils ne peuvent lancer aucune commande sur ton ordinateur.
- Fermé, il ne travaille pas. Une tâche régulière dont l'heure est passée part si tu ouvres le jeu plus tard le même jour ; les jours manqués ne sont pas rattrapés.
- Pas d'accès depuis le téléphone, pas de compte, pas de jeu à plusieurs.
- Il n'a été essayé que sur macOS.

## Écrire un pack

Un pack ajoute un métier entier : ses rôles, son bureau, son équipe, des exemples de travail fini, des tâches régulières. C'est un dossier de fichiers texte, et rien n'y est jamais exécuté :

```
boulangerie/
  pack.json
  roles/notes-du-boulanger.md
```

[docs/PACKS.md](docs/PACKS.md) (en anglais) donne un exemple complet et le contrôle de sécurité. Quatre packs sont fournis, gratuits : une petite boutique, un petit restaurant, un studio de contenu et un artisan du bâtiment. Ils sont dans `packs/`.

## Gratuit et payant

Le jeu sur ton ordinateur est gratuit et le reste. Plus tard, nous pensons vendre ce qui nous coûte à faire tourner ou à tenir à jour : décider depuis son téléphone, et des packs métiers entretenus. Ni l'un ni l'autre n'existe aujourd'hui.

## Aider

[CONTRIBUTING.md](CONTRIBUTING.md) pour changer le jeu, [docs/LANGUAGES.md](docs/LANGUAGES.md) (en anglais) pour ajouter une langue, [SECURITY.md](SECURITY.md) pour signaler un défaut de sécurité.

Ce jeu est un projet indépendant. Il n’est ni fait, ni parrainé, ni approuvé par Electronic Arts, propriétaire de la marque SimCity.

## Licence

[Apache 2.0](LICENSE). La vue 3D utilise [three.js](web/vendor/three/) r187 sous licence MIT, avec earcut sous licence ISC, voir [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
