# <!-- name -->SimCityOffice<!-- /name -->

[English](README.md)

**Un jeu de gestion où tes employés sont des agents IA : ils font le travail, et tu dis oui ou non.**

![Une courte partie : un chef apporte une question, deux travaux sont validés, puis une erreur est repérée et renvoyée](docs/images/play.gif)


Première version. L'entreprise de démonstration marche du début à la fin. Le travail réel avec une clé d'IA marche aussi, mais n'a été essayé que sur quatre petites missions.
Les images viennent de la version anglaise.

## Lancer en deux minutes

Il te faut [git](https://git-scm.com/) et [Node.js](https://nodejs.org/) 20 ou plus. Il n'y a rien à installer.
Copie l'adresse de ce dépôt avec le bouton vert **Code**, et mets-la à la place de `REPOSITORY_ADDRESS` :

```
git clone REPOSITORY_ADDRESS simcityoffice
cd simcityoffice
node bin/cli.js --demo --lang fr
```

Ton navigateur s'ouvre sur une petite entreprise déjà au travail. Sinon, ouvre l'adresse écrite dans le terminal.
Ctrl+C dans le terminal arrête le jeu.

**La démonstration ne demande ni IA, ni clé, ni compte, ni réseau.** Son travail est un texte d'exemple, fait pour montrer le jeu.

## Ce qu'on y fait

1. **Donner une mission.** Choisis une idée, ou écris une phrase dans la case du bas. Tu peux y joindre jusqu'à cinq fichiers texte (`.txt`, `.md`, `.csv`, `.json`, `.html`, 200 Ko chacun) : avec le trombone, ou en les déposant sur la case. Le travail réel les lit ; la démonstration dit seulement qu'elle les a reçus.
2. **Voir qui la prend.** Clique sur une personne pour voir ce qu'elle fait.
3. **Répondre aux questions qui montent jusqu'à toi.** Les employés demandent d'abord à leur chef.
4. **Juger la pièce finie.** Elle est montrée en entier, avec ce que tu avais demandé. Valide, demande une correction, ou abandonne. Dans la démonstration, certaines pièces cachent une erreur : la repérer rapporte.
5. **Grandir.** Le travail validé rapporte des pièces et des niveaux. Chaque niveau ajoute quelque chose qui se voit : une enseigne, un terrain à bâtir, un food truck, un étang. Les pièces servent à embaucher, à construire et à décorer. Elles ne s'achètent pas. Ton prochain objectif est toujours en haut du bureau, et un petit objectif revient chaque jour.
6. **Faire venir une équipe.** Un pack, c'est une équipe toute prête avec son bureau. Tu vois qui arrive et un travail fini avant de dire oui.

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

```
node bin/cli.js key
node bin/cli.js --lang fr
```

La première commande demande la clé sans l'afficher. La seconde ouvre ta propre entreprise, à part de la démonstration.
Dans le jeu, ouvre **Le carnet**, puis **Réglages**, et choisis **Vrai travail**. Le jeu dit ce qui est envoyé, ce que coûte souvent une mission et où il s'arrête, puis il attend ton oui.

**Ce que tu reçois.** Un fichier fini, relu par le chef avant toi, avec la liste de ce que l'employé n'a pas pu vérifier. Un fait que personne n'a donné est marqué `[à compléter]`, pas inventé. Cela reste une IA : vérifie les chiffres et les faits.

**Quand ça s'arrête** (pas de réseau, clé refusée, limite atteinte), rien n'est perdu. Le jeu dit pourquoi en une phrase, et le travail reprend là où il en était.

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

- Tout s'écrit dans `~/.simcityoffice`, dans ton dossier personnel. La démonstration utilise `~/.simcityoffice/demo`. `--data DOSSIER` en choisit un autre.
- Ta clé est dans le fichier `key` de ce dossier, lisible par toi seul. La page ne la reçoit jamais.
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

Une entreprise que tu as déjà n'est jamais remplacée : ajoute `--data DOSSIER` pour ouvrir l'autre à côté.

## Ce qu'il ne fait pas

- Il n'envoie, ne publie et ne paie rien. Les employés écrivent seulement des fichiers dans le dossier de leur mission.
- Ils ne peuvent lancer aucune commande sur ton ordinateur.
- Fermé, il ne travaille pas. Les tâches régulières attendent son ouverture.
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

[CONTRIBUTING.md](CONTRIBUTING.md) pour changer le jeu, [SECURITY.md](SECURITY.md) pour signaler un défaut de sécurité.

Ce jeu est un projet indépendant. Il n’est ni fait, ni parrainé, ni approuvé par Electronic Arts, propriétaire de la marque SimCity.

## Licence

[Apache 2.0](LICENSE). La vue 3D utilise [three.js](web/vendor/three/) r187 sous licence MIT, voir [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
