// What a pack says in a given language, English where it says nothing else.
// An entry may be called "constructor": only what the pack itself wrote counts.
const own = (words, id) => (words && Object.hasOwn(words, id) ? words[id] : undefined);

export const packRooms = (manifest, locale) =>
  (manifest.rooms ?? []).map((r) => ({ ...r, name: own(manifest[locale]?.rooms, r.id) ?? r.name }));
export const packRounds = (manifest, locale) =>
  (manifest.rounds ?? []).map((r) => ({ ...r, ...own(manifest[locale]?.rounds, r.id) }));
export const packDecor = (manifest, locale) =>
  (manifest.decor ?? []).map((d) => ({ ...d, name: own(manifest[locale]?.decor, d.itemId) ?? d.name }));
export const packRole = (role, locale) => ({ ...role, ...role[locale] });
export const packSample = (sample, locale) => ({ ...sample, ...sample[locale] });
export const packWords = (manifest, locale) => ({ name: manifest[locale]?.name ?? manifest.name, about: manifest[locale]?.about ?? manifest.about ?? '' });
