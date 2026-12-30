import { classify, type Place, type Question } from "./core";
export type Citation = Pick<Question, "week" | "slug" | "text">;
export const cite = ({ week, slug, text }: Citation): Citation => ({
  week,
  slug,
  text,
});
export function period(rows: Citation[]) {
  const weeks = [...new Set(rows.map((q) => q.week))].sort();
  const latest = weeks.at(-1);
  const count = rows.filter((q) => q.week === latest).length;
  const partial =
    count < new Set(rows.map((q) => q.slug)).size
      ? ` · 질문 ${count}개 기준`
      : "";
  return { weeks, latest, count, partial };
}
export function weekLabel(week: string, now = Date.now()) {
  const day = Math.floor((now + 9 * 3600000) / 86400000);
  const sunday = new Date((day - ((day + 4) % 7)) * 86400000)
    .toISOString()
    .slice(0, 10);
  return week === sunday ? "이번 주" : week + " 주";
}
export function tally(items: Place[]) {
  const counts = { men: 0, women: 0, none: 0, unknown: 0 };
  for (const p of items) counts[classify(p.rooms)]++;
  return counts;
}
export function oldRecord(date: string, now = Date.now()) {
  const yearAgo = new Date(now + 9 * 3600000);
  yearAgo.setUTCFullYear(yearAgo.getUTCFullYear() - 1);
  return !!date && date < yearAgo.toISOString().slice(0, 10);
}
