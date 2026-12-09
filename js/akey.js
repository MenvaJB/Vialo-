// Maps a Spanish string to its pre-recorded audio file (shared by the app and the generator script).
export const speechText = (s) => String(s).replace(/___/g, '…').replace(/\s+/g, ' ').trim();
function fnv(bytes, h) {
  for (const b of bytes) { h ^= b; h = Math.imul(h, 16777619) >>> 0; }
  return h.toString(16).padStart(8, '0');
}
export function audioKey(s) {
  const b = new TextEncoder().encode(speechText(s).normalize('NFC'));
  return fnv(b, 2166136261) + fnv(b, 3735928559);
}
export const audioPath = (s) => { const k = audioKey(s); return `audio/${k.slice(0, 2)}/${k}.m4a`; };
