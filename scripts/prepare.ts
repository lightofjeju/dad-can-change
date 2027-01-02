import { aliases } from "../lib/names";
import { buildTowns, weekend } from "./towns";
import { hours, isOpen } from "../lib/hours";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import {
  mergeRooms,
  room,
  summarize,
  type Raw,
  type Result,
  type Room,
} from "../lib/core";
import map from "../data/place-map.json";
const dir = process.argv[2];
if (!dir) throw Error("원본 폴더를 지정하세요");
const load = (name: string) =>
  JSON.parse(readFileSync(join(dir, name + ".json"), "utf8"));
function save(name: string, x: unknown) {
  writeFileSync("data/" + name + ".json", JSON.stringify(x) + "\n");
}
const slugs = new Set(
  "attractions-families-ko beaches-families-ko entertainment-best-general-14 entertainment-best-general-10 entertainment-best-general-12 entertainment-best-general-13 educational-attractions-families-ko campsites-best-general-2 hot-spring-water-parks-kids places-best-general travel-attractions-best-general-2 travel-attractions-best-general cultural-best-general-8 shopping-best-general-3".split(
    " ",
  ),
);
type Tuple = [string, string, Result];
const rows: Tuple[] = [
  ...load("weeks"),
  ...load("pull").filter(([s, w]: Tuple) => w === "2026-12-27" && slugs.has(s)),
];
const seen = new Set<string>();
const saved = rows.map(([s, w, x]) => {
  if (
    seen.has(s + w) ||
    !slugs.has(s) ||
    s !== x.question.slug ||
    w !== x.week_start
  )
    throw Error(s + w);
  seen.add(s + w);
  return summarize(x, aliases);
});
const raw: Raw[] = load("toilets");
const towns = buildTowns(raw);
const all = new Map(raw.map((t) => [t.MNG_NO, room(t)]));
const places = map.places.map(({ ids, ...p }) => ({
  ...p,
  rooms: mergeRooms(
    ids.map((id) => {
      const r = all.get(id);
      if (!r) throw Error(id);
      return r;
    }),
  ),
}));
const districts = [...new Set(places.map((p) => p.region))];
const areas: Record<string, Room[]> = {};
for (const area of districts) areas[area] = [];
const reviewed = new Map(
  map.places.flatMap((p) => p.ids.map((id) => [id, p.region] as const)),
);
const districtsByCode = new Map<string, Set<string>>();
for (const t of raw) {
  const district = reviewed.get(t.MNG_NO);
  if (!district || !t.OPN_ATMY_GRP_CD) continue;
  const set = districtsByCode.get(t.OPN_ATMY_GRP_CD) ?? new Set();
  set.add(district);
  districtsByCode.set(t.OPN_ATMY_GRP_CD, set);
}
const codeById = new Map(raw.map((t) => [t.MNG_NO, t.OPN_ATMY_GRP_CD]));
// 옛 중구의 관리기관 코드만으로는 섬과 내륙을 나눌 수 없다.
function incheon(r: Room) {
  if (!/^인천(?:광역시)? 중구 /.test(r.address)) return;
  const island =
    /^(?:용유서로|을왕로|하나개로|대무의로|큰무리로|선녀바위로|마시란로|영종대로|영종해안남로|하늘달빛로|미단중앙로|잠진도길|신도시북로|운남로|쪽빛하늘로|영종진로|공항로|영종해안북로|용유로|운서로|하늘중앙로)/.test(
      r.road,
    ) || /^(?:을왕|무의|덕교|남북|운서|운남|운북|중산)동$/.test(r.dong);
  return island ? "인천광역시 영종구" : "인천광역시 제물포구";
}
for (const r of all.values()) {
  if (r.kind !== "men") continue;
  const candidates = districtsByCode.get(codeById.get(r.id)!);
  const area =
    reviewed.get(r.id) ||
    incheon(r) ||
    districts.find((d) => r.address.startsWith(d + " ")) ||
    (candidates?.size === 1 &&
    [...candidates][0].split(" ").length === 2 &&
    !candidates.has("인천광역시 영종구")
      ? [...candidates][0]
      : undefined);
  if (area && !reviewed.has(r.id)) areas[area].push(r);
}
for (const area of districts) areas[area] = mergeRooms(areas[area]);
const installed = raw.filter((t) => t.DIAP_EXCHCON_EN === "Y");
const saturday = towns.flatMap((town) =>
  town.rooms.map((r) => hours(r, weekend[0])),
);
save("towns", towns);
save("places", places);
save("questions", saved);
save("areas", areas);
save("national", {
  received: "2026-12-31",
  total: raw.length,
  yes: installed.length,
  women: installed.filter((t) => t.DIAP_EXCHCON_PLC === "여자화장실").length,
  mom: installed.filter((t) => t.DIAP_EXCHCON_PLC?.includes("여자화장실"))
    .length,
  saturday: {
    total: saturday.length,
    closed: saturday.filter((intervals) => intervals?.length === 0).length,
    unknown: saturday.filter((intervals) => intervals === null).length,
    open: Array.from(
      { length: 48 },
      (_, i) =>
        saturday.filter((intervals) => isOpen(intervals, i * 30)).length,
    ),
  },
});
const quotes = map.places.flatMap(({ name, aliases }) => {
  const lines = saved.flatMap((q) =>
    q.answers.flatMap((a) =>
      [name, ...aliases].map((n) => a.lines[n]).filter(Boolean),
    ),
  );
  return [...new Set(lines)].map((line) => name + " | " + line);
});
writeFileSync("docs/quotes.txt", quotes.join("\n") + "\n");
