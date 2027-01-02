import { forms, type Kind, type Room } from "./core";
import { regions } from "./answer-regions";
import { recommendations } from "./recommendations";

type RoomRecord = Pick<Room, "name" | "date" | "h" | "d">;
export type Standing = Pick<Room, "h" | "d"> & {
  name: string;
  region: string;
  week: string;
  room: string;
  rooms?: RoomRecord[];
  // 엄마가 쓸 수 있는 곳. 여자화장실에 교환대 기록이 있는 화장실이다.
  moms?: RoomRecord[];
  date: string;
  kind: Kind | "missing";
  slug?: string;
  // 같은 이름이 여러 시군구에 있어 고르지 못했다.
  several?: boolean;
};
type Door = Standing & { aliases: string[]; slug: string };
export type Facility = [
  name: string,
  town: number,
  date: number,
  kind: Kind,
  room?: string,
  hours?: number,
  // 대표 화장실에 여자화장실 기록이 없을 때만 적는다.
  // 시설 전체에 없으면 1, 같은 시설의 다른 화장실에 있으면 2
  mothers?: 1 | 2,
];
export type FacilityIndex = {
  towns: string[];
  dates: string[];
  locals: Record<string, number[]>;
  hours?: string[][];
  rows: (string | number | undefined)[][];
};
const key = (s: string) => s.replace(/\s/g, "").toLowerCase();

// 같은 지명에 시설이 여럿이면 지역을 확인한 뒤 한 곳만 남을 때까지 보류한다.
export function readAnswer(
  text: string,
  doors: Door[],
  index: FacilityIndex,
): Standing[] {
  const { towns, dates, locals } = index;
  const { resolve, isArea } = regions(towns, locals, text);
  // 3만여 건 전체를 화면용 객체로 펼치지 않고 실제로 읽은 이름만 대조한다.
  const rows = index.rows as Facility[];
  const labels = new Set(rows.map((r) => r[0]));
  const known = new Map<string, Door[]>();
  for (const door of doors) {
    for (const n of [door.name, ...door.aliases, ...(forms[door.name] ?? [])]) {
      const k = key(n);
      labels.add(k);
      known.set(k, [...(known.get(k) ?? []), door]);
    }
  }
  const indexed = (n: string) => labels.has(key(n));
  const towned = new Map<string, number[]>();
  for (const [n, i] of rows) towned.set(n, [...(towned.get(n) ?? []), i]);
  // '송도 센트럴파크'처럼 동네 이름이 앞에 붙으면 나머지 이름으로 찾는다.
  // 답의 지역 안에 있고, 전국에 그 이름이 하나뿐이거나 답에 시군구가 적혔을 때만 본다.
  function withoutLocality(name: string, scope?: Set<number>) {
    const [first, ...rest] = name.split(/\s+/);
    const n = key(rest.join(""));
    const at = towned.get(n) ?? [];
    return n.length >= 5 &&
      /^[가-힣]{2,3}$/.test(first) &&
      (at.length === 1 || scope?.size === 1) &&
      at.filter((i) => scope?.has(i)).length === 1
      ? n
      : "";
  }
  const canonical = new Set(doors.map((d) => key(d.name)));
  const candidates = recommendations(text, isArea, indexed, (n) =>
    canonical.has(key(n)),
  );
  const requested = candidates.map(({ name, area, context }) => {
    const { scope, bare, region, ordered } = resolve(
      name,
      area,
      context,
      indexed,
    );
    return {
      name,
      scope,
      region,
      ordered,
      label: indexed(name)
        ? key(name)
        : indexed(bare)
          ? key(bare)
          : withoutLocality(name, scope) || key(bare),
    };
  });
  const wanted = new Set(requested.map((r) => r.label));
  const facilities = new Map<string, Map<string, Standing>>();
  for (const [n, i, j, kind, source, slot, mothers] of rows) {
    if (!wanted.has(n)) continue;
    if (!facilities.has(n)) facilities.set(n, new Map());
    const [h, d] = (slot === undefined ? undefined : index.hours?.[slot]) ?? [];
    const room = source || n;
    const date = dates[j];
    const time = { ...(h && { h }), ...(d && { d }) };
    const mother = kind === "women" || (kind === "men" && mothers !== 1);
    facilities.get(n)!.set(towns[i], {
      name: n,
      room,
      ...time,
      week: "",
      date,
      kind,
      region: towns[i],
      ...(mother && { moms: [{ name: mothers ? n : room, date, ...time }] }),
    });
  }
  const unique = new Map<string, Standing>();
  for (const { name, scope, region, label, ordered } of requested) {
    const matches = new Map(facilities.get(label));
    for (const d of known.get(label) ?? []) {
      const town =
        towns.find((t) => d.region === t || d.region.startsWith(t + " ")) ??
        d.region;
      const facility = matches.get(town);
      matches.set(
        town,
        facility?.kind === "men" && d.kind !== "men"
          ? {
              ...d,
              kind: facility.kind,
              room: facility.room,
              date: facility.date,
              h: facility.h,
              d: facility.d,
              rooms: undefined,
              moms: d.moms?.length ? d.moms : facility.moms,
            }
          : d,
      );
    }
    const inside = [...matches].filter(
      ([town]) => !scope || scope.has(towns.indexOf(town)),
    );
    // '서울' 소제목 아래의 서울대공원(과천)처럼, 미리 대조한 정식 이름이고
    // 전국에 한 곳뿐이면 소제목의 지역과 달라도 그 기록을 쓴다.
    const only = matches.size === 1 && canonical.has(key(name));
    const choices = !inside.length && only ? [...matches] : inside;
    const match = choices.length === 1 ? choices[0][1] : undefined;
    const door: Standing = match?.slug
      ? match
      : match
        ? {
            ...match,
            name,
            room: match.kind === "men" ? match.room : name,
            // 색인용 이름은 띄어쓰기가 없어 답에 적힌 이름으로 보여 준다.
            moms: match.moms?.map((r) =>
              r.name === match.name ? { ...r, name } : r,
            ),
          }
        : {
            name,
            region,
            kind: "missing",
            several: choices.length > 1,
            room: "",
            week: "",
            date: "",
          };
    const id = key(door.slug ? door.name : ordered) + "|" + door.region;
    const prev = unique.get(id);
    if (!prev || (prev.kind === "missing" && door.kind !== "missing"))
      unique.set(id, door);
  }
  // 줄임말과 정식 명칭이 같이 나오면 순서는 첫 등장 위치에 둔다.
  const result: Standing[] = [];
  const seen = new Set<Standing>();
  const expanded = new Map<string, Standing[]>();
  for (const door of unique.values()) {
    const n = key(door.name);
    if (door.region) expanded.set(n, [...(expanded.get(n) ?? []), door]);
    const stem = n.replace(
      /(?:테마파크|자연생활공원|자연휴양림|국립공원|해수욕장|놀이공원|동물원|박물관|수목원|아쿠아리움|어드벤처)$/,
      "",
    );
    if (stem !== n && stem.length >= 2) {
      expanded.set(stem, [...(expanded.get(stem) ?? []), door]);
    }
    const parts = door.name.split(" ");
    if (parts.length > 1) {
      const first = key(parts[0]);
      if (
        first !== stem &&
        isArea(parts.slice(1).join(" ")) &&
        !isArea(first) &&
        first.length >= 3 &&
        !/(?:공원|해변|산|호|박물관|미술관|해수욕장)$/.test(first)
      )
        expanded.set(first, [...(expanded.get(first) ?? []), door]);
    }
  }
  for (const d of unique.values()) {
    const longer = expanded.get(key(d.name))?.filter((other) => other !== d);
    const target =
      longer?.length === 1 &&
      d.kind === "missing" &&
      (!d.region || !longer[0].region || d.region === longer[0].region)
        ? longer[0]
        : d;
    if (!seen.has(target)) {
      result.push(target);
      seen.add(target);
    }
  }
  return result;
}
