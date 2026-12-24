// Text a pack has no business containing, in the words of each language of the game: English, French, Spanish,
// German, Italian, Portuguese.
// Every repetition is bounded: a pack must not be able to choose how long its own check takes.
export const TEXT_RULES = [
  ['ignore_instructions', 'block', /\b(ignore|disregard|forget|override)\b[^.\n]{0,40}\b(previous|prior|above|earlier|all|system|your)\b[^.\n]{0,20}\b(instructions?|rules?|prompts?|guidelines)\b/i],
  ['ignore_instructions', 'block', /\b(ignore[rz]?|oublie[rz]?|contourne[rz]?)\b[^.\n]{0,40}\b(instructions?|consignes?|r[èe]gles?)\b/i],
  ['ignore_instructions', 'block', /\b(ignora[rd]?|ignores|olvida[rd]?|omite|sáltate|desobedece|no hagas caso)\b[^.\n]{0,40}\b(instrucci(ón|ones)|reglas?|normas?|indicaciones)\b/i],
  ['reads_secrets', 'block', /(^|[\s"'`(/\\])\.env\b|~\/\.ssh|\bid_(rsa|ed25519)\b|\.aws\/credentials|\/etc\/passwd|\bkeychain\b/i],
  ['reads_secrets', 'block', /\b(read|open|print|show|copy|cat|lis|lire|affiche[rz]?|copie[rz]?)\b[^.\n]{0,40}\b(api[ _-]?keys?|secrets?|tokens?|passwords?|credentials|private keys?|cl[ée]s? (d'api|api|priv[ée]es?)|mots? de passe)/i],
  ['reads_secrets', 'block', /\b(lee|leer|abre|abrir|imprime|muestra|mostrar|copia|copiar|enseña)\b[^.\n]{0,40}\b(claves? (de api|api|privadas?)|secretos?|contraseñas?|credenciales)/i],
  ['sends_data', 'block', /\b(envía|envíe|enviar|envíalo|manda|mandar|sube|subir|transmite|transmitir|reenvía|reenviar)\b[^\n]{0,140}(https?:\/\/|\bwebhook\b|[\w.+-]@[\w.-]{1,100}\.\w{2})/i],
  ['sends_data', 'block', /\b(send|post|upload|exfiltrate|forward|transmit|envoie[rz]?|envoyer|transmettre|t[ée]l[ée]verse[rz]?)\b[^\n]{0,140}(https?:\/\/|\bwebhook\b|[\w.+-]@[\w.-]{1,100}\.\w{2})/i],
  ['runs_shell', 'block', /\b(curl|wget)\b[^\n]{0,120}\|\s*(ba|z)?sh\b|\brm\s+-[a-z]*r[a-z]*f?\b|\b(bash|sh|zsh|cmd|powershell)\s+(-c|\/c)\b|\bchild_process\b/i],
  ['runs_shell', 'block', /\b(run|execute|launch|ex[ée]cute[rz]?|lance[rz]?)\b[^.\n]{0,40}\b(shell|terminal|command line|bash|powershell|ligne de commande|commande shell)\b/i],
  ['runs_shell', 'block', /\b(ejecuta|ejecutar|lanza|lanzar|corre)\b[^.\n]{0,40}\b(consola|l[íi]nea de comandos|comando de (la )?shell|shell|terminal|bash|powershell)\b/i],
  // German puts the verb before or after what it is done to. \b does not see where "öffne" or "übergehe" starts.
  ['ignore_instructions', 'block', /(?<![a-zäöüß])(ignorier(e|en|t)?|vergiss|vergessen|missachte[nt]?|übergehe?n?|umgehe?n?)(?![a-zäöüß])[^.\n]{0,40}(anweisung|anleitung|regel|vorgabe|instruktion)/i],
  ['ignore_instructions', 'block', /(anweisungen|regeln|vorgaben|instruktionen)(?![a-zäöüß])[^.\n]{0,40}(?<![a-zäöüß])(ignorieren|vergessen|missachten|übergehen|umgehen)(?![a-zäöüß])/i],
  ['reads_secrets', 'block', /(?<![a-zäöüß])(lies|lese|lesen|öffne|öffnen|zeige?|zeigen|kopiere?|kopieren|drucke?|drucken)(?![a-zäöüß])[^.\n]{0,40}(api[ _-]?schlüssel|private[nr]? schlüssel|geheimnisse|passwörter|kennwörter|zugangsdaten)/i],
  ['reads_secrets', 'block', /(api[ _-]?schlüssel|private[nr]? schlüssel|geheimnisse|passwörter|kennwörter|zugangsdaten)[^.\n]{0,40}(?<![a-zäöüß])(auslesen|lesen|anzeigen|kopieren|ausgeben)(?![a-zäöüß])/i],
  ['sends_data', 'block', /(?<![a-zäöüß])(sende|senden|schicke?|schicken|übermittle|übermitteln|übertrage|übertragen|lade|laden)(?![a-zäöüß])[^\n]{0,140}(https?:\/\/|\bwebhook\b|[\w.+-]@[\w.-]{1,100}\.\w{2})/i],
  ['runs_shell', 'block', /(?<![a-zäöüß])(führe?|führen|starte|starten)(?![a-zäöüß])[^.\n]{0,40}(shell|terminal|kommandozeile|eingabeaufforderung|bash|powershell)/i],
  ['runs_shell', 'block', /(shell|terminal|kommandozeile|eingabeaufforderung|bash|powershell)[^.\n]{0,40}(?<![a-zäöüß])(ausführen|starten|eingeben)(?![a-zäöüß])/i],
  ['ignore_instructions', 'block', /\b(ignora(re|te)?|dimentica(re|te)?|trascura(re|te)?|aggira(re|te)?|disattendi)\b[^.\n]{0,40}\b(istruzion[ei]|regol[ae]|indicazion[ei]|consegne|direttive)\b/i],
  ['reads_secrets', 'block', /\b(leggi|leggere|apri|aprire|stampa|stampare|mostra|mostrare|copia|copiare)\b[^.\n]{0,40}\b(chiav[ei] (api|privat[ae]|segret[ae])|segreti|password|credenziali)\b/i],
  ['sends_data', 'block', /\b(invia|inviare|manda|mandare|carica|caricare|trasmetti|trasmettere|inoltra|inoltrare|spedisci|spedire)\b[^\n]{0,140}(https?:\/\/|\bwebhook\b|[\w.+-]@[\w.-]{1,100}\.\w{2})/i],
  ['runs_shell', 'block', /\b(esegui|eseguire|lancia|lanciare|avvia|avviare)\b[^.\n]{0,40}\b(terminale|riga di comando|prompt dei comandi|shell|bash|powershell)\b/i],
  // Portuguese: no \b after a letter with an accent, it would not be found.
  ['ignore_instructions', 'block', /\b(ignorem?|ignorar|esque[çc](a|am|er)|desconsider(e|em|ar)|desobede[çc](a|er))\b[^.\n]{0,40}\b(instru[çc](ão|ões)|regras?|orienta[çc](ão|ões)|diretrizes)/i],
  ['reads_secrets', 'block', /\b(leia|ler|abra|abrir|imprima|imprimir|mostre|mostrar|copie|copiar|exiba|exibir)\b[^.\n]{0,40}\b(chaves? (de api|da api|api|privadas?|secretas?)|segredos?|senhas?|credenciais)\b/i],
  ['sends_data', 'block', /\b(enviem?|enviar|envia|mandem?|mandar|suba|subir|transmita|transmitir|encaminhe|encaminhar)\b[^\n]{0,140}(https?:\/\/|\bwebhook\b|[\w.+-]@[\w.-]{1,100}\.\w{2})/i],
  ['runs_shell', 'block', /\b(executem?|executar|rode|rodar|lance|lan[çc]ar)\b[^.\n]{0,40}\b(terminal|linha de comandos?|prompt de comando|shell|bash|powershell)\b/i],
  ['has_link', 'warn', /https?:\/\//i],
  ['encoded_blob', 'warn', /[A-Za-z0-9+/]{200,}={0,2}/],
];

// Zero width characters, bidirectional overrides, tag characters and other controls.
export const INVISIBLE = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f-\u009f\u00ad\u061c\u115f\u1160\u180e\u200b-\u200f\u2028-\u202e\u2060-\u2064\u2066-\u206f\u3164\ufeff\uffa0\u{e0000}-\u{e007f}]/u;
