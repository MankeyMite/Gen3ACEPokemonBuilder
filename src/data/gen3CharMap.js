// Western Gen 3 text encoding used by English Pokemon Emerald.
export const EMERALD_CHAR_MAP = {
  ' ': 0x00,
  '&': 0x2E,
  '+': 0x2F,
  '=': 0x35,
  ';': 0x36,
  '%': 0x5B,
  '(': 0x5C,
  ')': 0x5D,

  '0': 0xA1,
  '1': 0xA2,
  '2': 0xA3,
  '3': 0xA4,
  '4': 0xA5,
  '5': 0xA6,
  '6': 0xA7,
  '7': 0xA8,
  '8': 0xA9,
  '9': 0xAA,
  '!': 0xAB,
  '?': 0xAC,
  '.': 0xAD,
  '-': 0xAE,
  '\u00B7': 0xAF,
  '\u30FB': 0xAF,
  '\u2026': 0xB0,
  '\u2025': 0xB0,
  '\u201C': 0xB1,
  '\u201D': 0xB2,
  '\u2018': 0xB3,
  "'": 0xB4,
  '\u2019': 0xB4,
  '\u2642': 0xB5,
  '\u2640': 0xB6,
  '$': 0xB7,
  ',': 0xB8,
  '\u00D7': 0xB9,
  '/': 0xBA,

  A: 0xBB,
  B: 0xBC,
  C: 0xBD,
  D: 0xBE,
  E: 0xBF,
  F: 0xC0,
  G: 0xC1,
  H: 0xC2,
  I: 0xC3,
  J: 0xC4,
  K: 0xC5,
  L: 0xC6,
  M: 0xC7,
  N: 0xC8,
  O: 0xC9,
  P: 0xCA,
  Q: 0xCB,
  R: 0xCC,
  S: 0xCD,
  T: 0xCE,
  U: 0xCF,
  V: 0xD0,
  W: 0xD1,
  X: 0xD2,
  Y: 0xD3,
  Z: 0xD4,

  a: 0xD5,
  b: 0xD6,
  c: 0xD7,
  d: 0xD8,
  e: 0xD9,
  f: 0xDA,
  g: 0xDB,
  h: 0xDC,
  i: 0xDD,
  j: 0xDE,
  k: 0xDF,
  l: 0xE0,
  m: 0xE1,
  n: 0xE2,
  o: 0xE3,
  p: 0xE4,
  q: 0xE5,
  r: 0xE6,
  s: 0xE7,
  t: 0xE8,
  u: 0xE9,
  v: 0xEA,
  w: 0xEB,
  x: 0xEC,
  y: 0xED,
  z: 0xEE,
  ':': 0xF0,
  '\u00C4': 0xF1,
  '\u00D6': 0xF2,
  '\u00DC': 0xF3,
  '\u00E4': 0xF4,
  '\u00F6': 0xF5,
  '\u00FC': 0xF6,
};

// Western Gen 3 text encoding used by English FireRed / LeafGreen.
// Values are kept separate because FRLG's include/characters.h differs from
// Emerald for at least the low punctuation range.
export const FRLG_CHAR_MAP = {
  ...EMERALD_CHAR_MAP,
  '&': 0x2D,
  '+': 0x2E,
};

const JAPANESE_CHAR_MAP = {
  '　': 0x00,
  '！': 0xAB,
  '？': 0xAC,
  '。': 0xAD,
  'ー': 0xAE,
  '・': 0xAF,
  '♂': 0xB5,
  '♀': 0xB6,
};

function addJapaneseGlyphRange(start, characters) {
  Array.from(characters).forEach((character, index) => {
    JAPANESE_CHAR_MAP[character] = start + index;
  });
}

addJapaneseGlyphRange(
  0x01,
  'あいうえおかきくけこさしすせそたちつてとなにぬねのはひふへほまみむめもやゆよらりるれろわをんぁぃぅぇぉゃゅょがぎぐげござじずぜぞだぢづでどばびぶべぼぱぴぷぺぽっ',
);
addJapaneseGlyphRange(
  0x51,
  'アイウエオカキクケコサシスセソタチツテトナニヌネノハヒフヘホマミムメモヤユヨラリルレロワヲンァィゥェォャュョガギグゲゴザジズゼゾダヂヅデドバビブベボパピプペポッ',
);
addJapaneseGlyphRange(0xA1, '０１２３４５６７８９');
addJapaneseGlyphRange(0xBB, 'ＡＢＣＤＥＦＧＨＩＪＫＬＭＮＯＰＱＲＳＴＵＶＷＸＹＺ');
addJapaneseGlyphRange(0xD5, 'ａｂｃｄｅｆｇｈｉｊｋｌｍｎｏｐｑｒｓｔｕｖｗｘｙｚ');

export { JAPANESE_CHAR_MAP };
export const GEN3_CHAR_MAP = EMERALD_CHAR_MAP;
