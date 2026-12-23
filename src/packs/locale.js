// What a pack says in a given language, English where it says nothing else.
export const packRooms = (manifest, locale) =>
  (manifest.rooms ?? []).map((r) => ({ ...r, name: manifest[locale]?.rooms?.[r.id] ?? r.name }));
export const packRounds = (manifest, locale) =>
  (manifest.rounds ?? []).map((r) => ({ ...r, ...manifest[locale]?.rounds?.[r.id] }));
export const packDecor = (manifest, locale) =>
  (manifest.decor ?? []).map((d) => ({ ...d, name: manifest[locale]?.decor?.[d.itemId] ?? d.name }));
export const packRole = (role, locale) => ({ ...role, ...role[locale] });
