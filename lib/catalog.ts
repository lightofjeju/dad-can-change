import data from "../data/places.json";
import questions from "../data/questions.json";
import areas from "../data/areas.json";
import totals from "../data/national.json";
import { hours, isOpen, nextSaturday, shift, weekendClosed } from "./hours";
import {
  classify,
  primary,
  priority,
  mergeRooms,
  forMom,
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
export function wallRecord(p: Place) {
  const r = primary(p.rooms, p.name);
  const ordered = [r, ...p.rooms.filter((o) => o !== r)];
  const brief = ({ name, date, h, d }: Room) => ({ name, date, h, d });
  const rooms = ordered.filter((o) => o.kind === "men").map(brief);
  const moms = ordered.filter(forMom).map(brief);
  return {
    name: p.name,
    region: p.region,
    room: r.name,
    date: r.date,
    kind: r.kind,
    rooms,
    moms,
  };
}
export function references(p: Place, rows: Question[]) {
  return rows
    .filter((q) => q.names.some((n) => lookup.get(n)?.name === p.name))
    .sort((a, b) => b.week.localeCompare(a.week));
}
export function alternatives(p: Place, saturday?: string) {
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
    .map((room) => ({
      room,
      closed: Number(weekendClosed(room, saturday)),
      rank: priority(p.rooms, room),
    }))
    .sort((a, b) => a.closed - b.closed || a.rank - b.rank)
    .map(({ room }) => room);
}
// 몇 시에 가든 그때 여는 곳이 들어 있도록, 앞의 세 곳에 시각마다 가장 앞선 곳을 더한다.
export function spares(list: Room[], saturday = nextSaturday()) {
  const keep = new Set(list.slice(0, 3));
  for (const date of [saturday, shift(saturday, 1)]) {
    const spans = list.map((room) => hours(room, date));
    for (let minute = 0; minute < 1440; minute += 30) {
      const i = spans.findIndex((s) => isOpen(s, minute));
      if (i >= 0) keep.add(list[i]);
    }
  }
  return list.filter((room) => keep.has(room));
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
const routes = new WeakMap<Question[], Map<string, Place>>();
function doorRoute(rows: Question[]) {
  const doors = places.map((place, index) => ({
    index,
    place,
    men: classify(place.rooms) === "men",
    province: place.region.split(" ")[0],
    questions: new Set<string>(),
  }));
  const byPlace = new Map(doors.map((d) => [d.place, d]));
  for (const q of rows)
    for (const name of q.names) {
      const place = lookup.get(name);
      if (place) byPlace.get(place)?.questions.add(q.slug);
    }
  type Door = (typeof doors)[number];
  function closest(from: Door, candidates?: Set<Door>) {
    const questions = [...from.questions];
    let best: Door | undefined;
    let highest = -1;
    // 동점이면 저장본의 다음 장소부터 고른다.
    for (let offset = 1; offset < doors.length; offset++) {
      const d = doors[(from.index + offset) % doors.length];
      if (candidates && !candidates.has(d)) continue;
      if (!from.men && !d.men) continue;
      const shared = questions.filter((slug) => d.questions.has(slug)).length;
      // 같은 시군구, 공통 질문 유무, 같은 시도, 공통 질문 수 순이다.
      const rank =
        Number(d.place.region === from.place.region) * 4 +
        Number(shared > 0) * 2 +
        Number(d.province === from.province) +
        shared / (questions.length + 1);
      if (rank > highest) {
        highest = rank;
        best = d;
      }
    }
    return best;
  }
  // 남자화장실 기록이 있는 문을 모두 포함하는 한 바퀴를 만든다.
  // 한 바퀴에 들어가지 못한 문에서도 바로 그 경로에 합류한다.
  const route = new Map<string, Place>();
  const start = doors.find((d) => d.men);
  if (!start) return route;
  const remaining = new Set(doors);
  let current = start;
  while (remaining.delete(current)) {
    const next = closest(current, remaining);
    route.set(current.place.name, (next ?? start).place);
    if (!next) break;
    current = next;
  }
  for (const d of remaining) route.set(d.place.name, closest(d)!.place);
  return route;
}
export function nextPlace(p: Place, rows: Question[]) {
  let route = routes.get(rows);
  if (!route) {
    route = doorRoute(rows);
    routes.set(rows, route);
  }
  return route.get(p.name);
}
