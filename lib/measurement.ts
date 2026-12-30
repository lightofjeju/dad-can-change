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

export function answerFact({
  refs,
  total,
  men,
}: {
  refs: Citation[];
  total: number;
  men: number;
}) {
  const questions = new Set(refs.map((q) => q.slug)).size;
  return `화장실을 따로 묻지 않은 나들이 질문 ${questions}개의 답 ${total}편 중 남자화장실을 말한 답은 ${men}편`;
}

// 장기간 빠진 질문의 과거 응답은 최근 네 주의 추천 수에 더하지 않는다.
export function measuredRows(rows: Question[]) {
  const weeks = new Set(period(rows).weeks.slice(-4));
  return rows.filter((row) => weeks.has(row.week));
}

export function yearRange(earliest: string, latest: string) {
  const from = earliest.slice(0, 4),
    to = latest.slice(0, 4);
  return (from === to ? to : from + "~" + to) + "년";
}
