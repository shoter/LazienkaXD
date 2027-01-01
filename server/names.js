// Names and chat of strangers: kept to letters, digits and a little punctuation, in one line, without anything invisible or that changes the direction of writing.
export const NAME_MIN = 2, NAME_MAX = 16, CHAT_MAX = 120;
/** A name fit to be shown, or null. */
export function cleanName(raw) {
  if (typeof raw !== 'string' || raw.length > 64) return null; const s = [...raw.normalize('NFKC').replace(/[^\p{L}\p{N} _.'-]/gu, '').replace(/\s+/g, ' ').trim()].slice(0, NAME_MAX).join('').trim();
  return [...s].length >= NAME_MIN && /[\p{L}\p{N}]/u.test(s) ? s : null;
}
/** The same name again gets a number. taken: names in use, lower case. */
export function ownName(name, taken) { let s = name; for (let i = 2; taken.has(s.toLowerCase()); i++) s = `${[...name].slice(0, NAME_MAX - 3).join('').trim()} ${i}`; return s; }
export function cleanChat(raw) { if (typeof raw !== 'string' || raw.length > CHAT_MAX * 2) return null; const s = [...raw.normalize('NFKC').replace(/[\p{C}\p{Zl}\p{Zp}\p{M}]/gu, c => /\p{M}/u.test(c) ? '' : ' ').replace(/\s+/g, ' ').trim()].slice(0, CHAT_MAX).join(''); return s || null; }
