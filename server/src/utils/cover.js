/** Deterministic, good-looking gradient artwork generated from a seed string. */
const PALETTES = [
  ['#1ED760', '#0E5A2C'],
  ['#8B5CF6', '#2E1065'],
  ['#38BDF8', '#0C4A6E'],
  ['#F472B6', '#701A43'],
  ['#FB923C', '#7C2D12'],
  ['#FACC15', '#713F12'],
  ['#2DD4BF', '#134E4A'],
  ['#F87171', '#7F1D1D'],
  ['#818CF8', '#1E1B4B'],
  ['#A3E635', '#365314'],
  ['#E879F9', '#4A044E'],
  ['#60A5FA', '#172554'],
];
const GLYPHS = ['disc', 'waves', 'sparkles', 'moon', 'flame', 'mountain', 'sun', 'zap', 'cloud', 'heart', 'leaf', 'star'];

export function hashString(str = '') {
  let h = 2166136261;
  for (let i = 0; i < str.length; i += 1) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function coverFor(seed, glyph) {
  const h = hashString(seed);
  const [from, to] = PALETTES[h % PALETTES.length];
  return { from, to, glyph: glyph || GLYPHS[(h >> 4) % GLYPHS.length] };
}
