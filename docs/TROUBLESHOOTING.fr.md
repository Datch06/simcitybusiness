# Ça ne démarre pas

Cherche ce que tu vois, puis fais ce qui est écrit dessous. Si rien ne t'aide, ouvre un ticket (« issue ») sur ce dépôt : indique ton système, le fichier que tu as téléchargé et les mots exacts affichés à l'écran. Ne colle jamais ta clé d'API, ni l'adresse qui finit par un long secret.

**Ce qu'il faut à ton ordinateur pour l'application :** macOS 13 ou plus récent, Windows 10 ou 11 en 64 bits, ou un Linux 64 bits avec un bureau graphique (Intel ou AMD). L'autre voie, avec Node.js, demande Node.js 20 ou plus récent.

## Mac

**Le Mac dit qu'il n'a pas pu vérifier le programme (« Apple n'a pas pu confirmer »).** Le logiciel n'est pas encore signé. Ferme avec **Terminé**, pas avec le bouton bleu (il met le fichier à la corbeille). Ouvre **Réglages Système**, **Confidentialité et sécurité**, clique sur **Ouvrir quand même**, confirme dans la fenêtre suivante, puis utilise Touch ID ou ton mot de passe. Un Mac géré par une entreprise peut refuser : demande à la personne qui le gère. Apple l'explique [ici](https://support.apple.com/fr-fr/102445).

**L'application ne s'ouvre pas du tout, ou le Mac dit qu'on ne peut pas l'utiliser sur ce Mac.** Regarde deux choses dans le menu Pomme, **À propos de ce Mac**. La version doit être macOS 13 ou plus récent. S'il est écrit **Puce**, prends le fichier pour puce Apple ; s'il est écrit **Processeur**, prends le fichier Intel ([Apple](https://support.apple.com/fr-fr/116943)).

**Le Mac refuse de remplacer l'ancienne version.** Quitte d'abord <!-- name -->SimCityBusiness<!-- /name -->, puis glisse la nouvelle dans **Applications**.

## Windows

**« Windows a protégé votre ordinateur ».** Le programme n'est pas encore signé. Clique sur **Informations complémentaires**, puis sur **Exécuter quand même**.

**Le contrôle intelligent des applications (Smart App Control) l'a bloqué.** Windows 11 peut bloquer tout programme non signé, et [Microsoft indique](https://support.microsoft.com/fr-fr/windows/smart-app-control-faq-285ea03d-fa88-4d56-882e-6698afdb7003) qu'on ne peut pas faire d'exception pour un seul programme. Nous te déconseillons de couper cette protection pour nous : utilise [la démonstration en page web](https://simcitybusiness.com/play/) et attends une version signée.

**Ton antivirus a supprimé ou bloqué le fichier.** N'accepte qu'un fichier pris sur la page des versions de ce dépôt. Ne coupe pas ton antivirus. Dis-nous lequel c'est et ce qu'il a affiché. Avec Microsoft Defender, tu peux [envoyer le fichier à Microsoft](https://www.microsoft.com/en-us/wdsi/filesubmission) (page en anglais) comme détecté à tort.

**L'installateur dit qu'il ne peut pas s'exécuter sur cet ordinateur.** Il faut un Windows 64 bits. Sur un ordinateur à processeur ARM, il faut Windows 11 : [Windows 10 sur ARM ne sait pas le lancer](https://learn.microsoft.com/fr-fr/windows/arm/apps-on-arm-x86-emulation).

**« Extrais d'abord tout le ZIP ».** Tu as lancé un fichier depuis l'intérieur du ZIP. Fais un clic droit sur le ZIP, choisis **Extraire tout**, puis lance le fichier du nouveau dossier.

**La mise à jour dit qu'elle n'a pas pu fermer toutes les applications.** <!-- name -->SimCityBusiness<!-- /name --> est encore ouvert. Ferme sa fenêtre avec la croix, puis choisis de réessayer. N'ignore pas l'erreur. Ton entreprise est gardée.

**Il manque des fichiers, ou le fichier de démarrage n'est pas là.** Le dossier est trop profond pour Windows, qui peut laisser des fichiers de côté sans le dire. Supprime cette copie et extrais à nouveau le ZIP dans **Téléchargements**.

**« Cannot find module » avec le fichier de démarrage.** Renomme les dossiers dont le nom contient un `%`, ou déplace le dossier dans **Téléchargements**.

## Linux

**Rien ne se passe.** L'application a besoin d'un bureau graphique. Sur un serveur sans bureau, passe par Node.js : le programme affiche son adresse.

**Le programme dit « ne peut pas démarrer : ce système empêche son moteur de s'enfermer (son bac à sable) »** (le `.tar.gz` sur un Ubuntu récent). Tape une fois les deux lignes qu'il affiche, ou installe le `.deb`.

## Avec Node.js, ou par un fichier de démarrage

**« Pour commencer, installe Node.js 20 ou plus », alors que tu l'as déjà.** Soit ta version est plus ancienne que la 20, soit Node.js a été installé avec un outil comme nvm, que le double-clic ne voit pas. Ouvre un terminal dans le dossier et tape `sh start.sh`.

**La fenêtre de texte s'ouvre, mais pas le navigateur.** Copie dans ton navigateur l'adresse entière écrite dans cette fenêtre.

## Le logiciel dit pourquoi

**« <!-- name -->SimCityBusiness<!-- /name --> tourne déjà sur cet ordinateur ».** Ferme l'autre fenêtre, ou la fenêtre de texte du fichier de démarrage. Si rien n'est ouvert (après une coupure de courant, par exemple), supprime le fichier `lock` dans le dossier indiqué par le message, puis rouvre le programme.

**« Ton compte n'a pas le droit de lire ou d'écrire ici ».** Le message nomme le dossier ou le fichier. Donne à ton compte le droit d'y écrire.

**« Le disque est plein. »** Libère de la place, puis relance. Rien de ce qui est enregistré n'est perdu.

**« Le disque refuse d'écrire. »** Le disque qui porte ton dossier est en lecture seule ou défaillant. Redémarre l'ordinateur. S'il le redit, vérifie le disque, ou lance le programme depuis un terminal avec `--data` et un dossier sur un autre disque.

**« Cette entreprise a été écrite par une version plus récente de <!-- name -->SimCityBusiness<!-- /name --> ».** Télécharge la dernière version et installe-la par-dessus celle-ci.

## La démonstration marche, pas le travail réel

**« Impossible de joindre le service d'IA ».** Vérifie ta connexion. Un réseau d'hôtel ou un réseau public demande parfois de s'identifier d'abord. Le programme n'utilise pas les réglages de proxy d'un réseau d'entreprise : sur un tel réseau, le travail réel peut ne pas passer. La démonstration n'a pas besoin de réseau.

## L'enlever

Voir [le README](../README.fr.md#lancer-en-deux-minutes). Ton entreprise et ta clé restent dans le dossier `.simcitybusiness` de ton dossier personnel tant que tu ne le supprimes pas toi-même.
