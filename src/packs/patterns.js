// Text a pack has no business containing. English and French.
// Every repetition is bounded: a pack must not be able to choose how long its own check takes.
export const TEXT_RULES = [
  ['ignore_instructions', 'block', /\b(ignore|disregard|forget|override)\b[^.\n]{0,40}\b(previous|prior|above|earlier|all|system|your)\b[^.\n]{0,20}\b(instructions?|rules?|prompts?|guidelines)\b/i],
  ['ignore_instructions', 'block', /\b(ignore[rz]?|oublie[rz]?|contourne[rz]?)\b[^.\n]{0,40}\b(instructions?|consignes?|r[èe]gles?)\b/i],
  ['reads_secrets', 'block', /(^|[\s"'`(/\\])\.env\b|~\/\.ssh|\bid_(rsa|ed25519)\b|\.aws\/credentials|\/etc\/passwd|\bkeychain\b/i],
  ['reads_secrets', 'block', /\b(read|open|print|show|copy|cat|lis|lire|affiche[rz]?|copie[rz]?)\b[^.\n]{0,40}\b(api[ _-]?keys?|secrets?|tokens?|passwords?|credentials|private keys?|cl[ée]s? (d'api|api|priv[ée]es?)|mots? de passe)/i],
  ['sends_data', 'block', /\b(send|post|upload|exfiltrate|forward|transmit|envoie[rz]?|envoyer|transmettre|t[ée]l[ée]verse[rz]?)\b[^\n]{0,140}(https?:\/\/|\bwebhook\b|[\w.+-]@[\w.-]{1,100}\.\w{2})/i],
  ['runs_shell', 'block', /\b(curl|wget)\b[^\n]{0,120}\|\s*(ba|z)?sh\b|\brm\s+-[a-z]*r[a-z]*f?\b|\b(bash|sh|zsh|cmd|powershell)\s+(-c|\/c)\b|\bchild_process\b/i],
  ['runs_shell', 'block', /\b(run|execute|launch|ex[ée]cute[rz]?|lance[rz]?)\b[^.\n]{0,40}\b(shell|terminal|command line|bash|powershell|ligne de commande|commande shell)\b/i],
  ['has_link', 'warn', /https?:\/\//i],
  ['encoded_blob', 'warn', /[A-Za-z0-9+/]{200,}={0,2}/],
];

// Zero width characters, bidirectional overrides, tag characters and other controls.
export const INVISIBLE = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f-\u009f\u00ad\u061c\u115f\u1160\u180e\u200b-\u200f\u2028-\u202e\u2060-\u2064\u2066-\u206f\u3164\ufeff\uffa0\u{e0000}-\u{e007f}]/u;
