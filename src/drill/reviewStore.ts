import { db } from '../logging/db';
import type { CarryItem } from './spaced';

/** Reviews due now (or earlier), most overdue first. */
export async function loadDueReviews(now = Date.now(), limit = 30): Promise<{ key: string; box: number }[]> {
  const rows = await db.reviews.where('due').belowOrEqual(now).sortBy('due');
  return rows.slice(0, limit).map((r) => ({ key: r.key, box: r.box }));
}

export async function saveCarryOver(items: CarryItem[], now = Date.now()): Promise<void> {
  const retire = items.filter((i) => i.box < 0).map((i) => i.key);
  const keep = items.filter((i) => i.box >= 0).map((i) => ({ key: i.key, box: i.box, due: i.due, updatedAt: now }));
  await db.transaction('rw', db.reviews, async () => {
    if (retire.length) await db.reviews.bulkDelete(retire);
    if (keep.length) await db.reviews.bulkPut(keep);
  });
}

export async function reviewCount(): Promise<{ due: number; total: number }> {
  const [due, total] = await Promise.all([db.reviews.where('due').belowOrEqual(Date.now()).count(), db.reviews.count()]);
  return { due, total };
}
