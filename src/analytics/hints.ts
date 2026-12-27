/** One-line mental-math techniques per category. Shown on the dashboard only, never on the play screen. */
const MUL: Record<number, string> = {
  2: '×2: double, splitting tens and ones (2×37 = 60 + 14).',
  3: '×3: double plus once more (3×47 = 94 + 47 = 141).',
  4: '×4: double twice (4×38 → 76 → 152).',
  5: '×5: ×10 then halve (5×46 = 460/2 = 230).',
  6: '×6: ×5 plus one more (6×47 = 235 + 47), or ×3 then double.',
  7: '×7: ×5 + ×2 (7×38 = 190 + 76), or ×10 − ×3 for large b.',
  8: '×8: double three times (8×37 → 74 → 148 → 296).',
  9: '×9: ×10 − once (9×46 = 460 − 46 = 414).',
  10: '×10: append a zero.',
  11: '×11: ×10 + once (11×47 = 470 + 47); for 2-digit b, insert the digit sum (11×43 = 473).',
  12: '×12: ×10 + ×2 (12×37 = 370 + 74 = 444).',
};

const DIV_GENERIC = 'For ÷, think "a × ? = n": estimate the tens digit from a×10, a×20…, then fix the ones digit (it must make a×ones end in n\'s last digit).';

const DIV: Record<number, string> = {
  2: '÷2: halve tens and ones separately (174/2 = 50 + 37).',
  3: '÷3: chunk out 30s / 60s / 90s, then the rest (231 = 210 + 21 → 70 + 7).',
  4: '÷4: halve twice.',
  5: '÷5: double, then drop a zero (235/5 = 470/10 = 47).',
  6: '÷6: halve, then ÷3.',
  7: '÷7: chunk out 70s / 140s / 210s / 280s / 350s, then the rest.',
  8: '÷8: halve three times.',
  9: '÷9: chunk out 90s / 180s / 270s… then the rest, or think "×10 − 1".',
  10: '÷10: drop the zero.',
  11: '÷11: chunk out 110s / 220s…; for answers < 100 the outer digits of n give the answer.',
  12: '÷12: chunk out 120s / 240s…; or halve then ÷6.',
};

const TAGS: Record<string, string> = {
  'add:carry': 'Carry: add the tens first, then the ones (47+38 → 77 + 8 = 85).',
  'add:double-carry': 'Double carry: round one operand up (68+57 = 70+57 − 2 = 125).',
  'add:both>50': 'Both > 50: the answer is over 100. Add tens, drop the 100 mentally, then add ones.',
  'add:cross100': 'Crossing 100: make 100 first (78+46 = 100 + 24).',
  'add:ones-make-10': 'Ones sum to 10: the answer ends in 0. Add tens, then +10.',
  'add:no-carry': 'No carry: read tens then ones left-to-right as you type.',
  'add:1-digit': '1-digit operand: count up to the next 10, then the rest (67+8 = 70+5).',
  'sub:borrow': 'Borrow: subtract a rounded number, then add back (83−47 = 83−50+3 = 36).',
  'sub:from-round': 'From a round number: complement to 10 on the ones, 9 on the tens (100−37 = 63).',
  'sub:cross100': 'From ≥100 to below 100: count up from the subtrahend (132−67: 67→100 is 33, +32 = 65).',
  'sub:both>50': 'Large subtrahend: count up instead of down (124−68 → 68+? = 124).',
  'sub:no-borrow': 'No borrow: tens then ones, left-to-right.',
  'sub:1-digit': '1-digit subtrahend: step down to the 10, then the rest (63−8 = 60−5).',
};

export function hintFor(key: string): string | null {
  if (TAGS[key]) return TAGS[key];
  let m = /^mul:×(\d+)/.exec(key);
  if (m) return MUL[+m[1]] ?? null;
  m = /^div:÷(\d+)/.exec(key);
  if (m) return DIV[+m[1]] ?? DIV_GENERIC;
  if (key.startsWith('div:')) return DIV_GENERIC;
  if (/^\d+÷\d+$/.exec(key)) return DIV_GENERIC;
  m = /^(\d+)×(\d+)$/.exec(key);
  if (m) return MUL[+m[1]] ?? null;
  return null;
}
