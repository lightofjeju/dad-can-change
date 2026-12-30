import data from "../data/places.json";
import questions from "../data/questions.json";
import areas from "../data/areas.json";
import totals from "../data/national.json";
import {
  priority,
  mergeRooms,
  type Referral,
  type Place,
  type Room,
  type Question,
} from "./core";
export const places = data as Place[];
export const saved: Question[] = questions;
export const national = totals;
export const regions = [...new Set(places.map((p) => p.region))].sort((a, b) =>
  a.localeCompare(b, "ko"),
);
export const lookup = new Map(
  places.flatMap((p) => [p.name, ...p.aliases].map((n) => [n, p] as const)),
);
export const firstPlace = lookup.get("전주 한옥마을")!;
export function references(p: Place, rows: Question[]) {
  return rows
    .filter((q) => q.names.some((n) => lookup.get(n)?.name === p.name))
    .sort((a, b) => b.week.localeCompare(a.week));
}
export function alternatives(p: Place) {
  const local = places
    .filter((a) => a.region === p.region && a.name !== p.name)
    .flatMap((a) =>
      a.rooms
        .filter((r) => r.kind === "men")
        .map((r) => ({ ...r, placeName: a.name })),
    );
  const used = new Set(p.rooms.flatMap((r) => r.ids ?? [r.id]));
  return mergeRooms([
    ...local,
    ...((areas as Record<string, Room[]>)[p.region] ?? []),
  ])
    .filter((r) => !(r.ids ?? [r.id]).some((id) => used.has(id)))
    .sort((a, b) => priority(p.rooms, a) - priority(p.rooms, b));
}
export function evidence(p: Place, rows: Question[]): Referral {
  const refs = references(p, rows);
  const hits = refs
    .flatMap((q) =>
      q.answers
        .filter((a) => a.names.some((n) => lookup.get(n)?.name === p.name))
        .map((a) => ({ q, a })),
    )
    .sort((x, y) => y.q.week.localeCompare(x.q.week) || y.a.time - x.a.time);
  const counts = {
    total: hits.length,
    // 기존 저장본은 질문별 남자화장실 언급이 모두 0이다.
    men: hits.some(
      ({ q, a }) => q.men > 0 && a.mentioned && a.hasMen === undefined,
    )
      ? undefined
      : hits.filter(({ a }) => a.hasMen).length,
    mentioned: hits.filter((h) => h.a.mentioned).length,
  };
  for (const { q, a } of hits) {
    if (!a.model) continue;
    for (const name of a.names) {
      const quote = a.lines[name];
      if (quote && lookup.get(name)?.name === p.name)
        return {
          ...counts,
          slug: q.slug,
          week: q.week,
          text: q.text,
          model: a.model,
          quote,
        };
    }
  }
  const latest = refs[0];
  return {
    ...counts,
    slug: latest?.slug ?? "",
    week: latest?.week ?? "",
    text: latest?.text ?? "",
    model: "",
    quote: "",
  };
}
export function newcomers(rows: Question[]) {
  const weeks = [...new Set(rows.map((q) => q.week))].sort().slice(-4);
  if (
    weeks.length !== 4 ||
    Date.parse(weeks[3]) - Date.parse(weeks[0]) !== 21 * 86400000
  )
    return [];
  const latest = weeks[3];
  return places.filter((p) => {
    const refs = references(
      p,
      rows.filter((q) => weeks.includes(q.week)),
    );
    return refs.length && refs.every((q) => q.week === latest);
  });
}
export function nextPlace(p: Place, rows: Question[]) {
  function next(group: Place[]) {
    return group.length > 1
      ? group[(group.findIndex((a) => a.name === p.name) + 1) % group.length]
      : undefined;
  }
  const local = next(places.filter((other) => other.region === p.region));
  if (local) return local;
  for (const slug of new Set(references(p, rows).map((q) => q.slug))) {
    const group = rows.filter((q) => q.slug === slug);
    const other = next(
      places.filter((place) => references(place, group).length),
    );
    if (other) return other;
  }
}
