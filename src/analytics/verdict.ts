const MULDIV = /^(mul|div):[×÷](\d+):[bq](\d+)-(\d+)$/;
const dash = (s: string) => s.replace(/(\d)-(\d)/g, '$1–$2');

/** Sentence-style names for addition and subtraction categories. */
export const ADDSUB_NAMES: Record<string, string> = {
  'add:carry': 'Addition with a carry',
  'add:no-carry': 'Addition without a carry',
  'add:double-carry': 'Addition with two carries',
  'add:both>50': 'Addition with both numbers over 50',
  'add:cross100': 'Addition that crosses 100',
  'add:ones-make-10': 'Addition where the ones make 10',
  'add:1-digit': 'Addition with a one-digit number',
  'sub:borrow': 'Subtraction with borrowing',
  'sub:no-borrow': 'Subtraction without borrowing',
  'sub:both>50': 'Subtraction with both numbers over 50',
  'sub:cross100': 'Subtraction across 100',
  'sub:from-round': 'Subtraction from a round number',
  'sub:1-digit': 'Subtraction with a one-digit number',
};

/** Short, plain name for any category key, for tables ("÷7, answers 51–100", "Subtraction with borrowing"). */
export function plainLabel(key: string, label: (k: string) => string): string {
  const m = MULDIV.exec(key);
  if (m) return m[1] === 'div' ? `÷${m[2]}, answers ${m[3]}–${m[4]}` : `×${m[2]} with ${m[3]}–${m[4]}`;
  return ADDSUB_NAMES[key] ?? dash(label(key));
}
