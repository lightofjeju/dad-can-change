import { aliases } from "../lib/names";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { room, summarize, type Raw, type Result, type Room } from "../lib/core";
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
const all = new Map(raw.map((t) => [t.MNG_NO, room(t)]));
const places = map.places.map(({ ids, ...p }) => ({
  ...p,
  rooms: ids.map((id) => {
    const r = all.get(id);
    if (!r) throw Error(id);
    return r;
  }),
}));
const districts = [...new Set(places.map((p) => p.region))];
const areas: Record<string, Room[]> = {};
for (const area of districts) areas[area] = [];
const reviewed = new Map(
  places.flatMap((p) => p.rooms.map((r) => [r.id, p.region] as const)),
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
for (const r of all.values()) {
  if (r.kind !== "men") continue;
  const candidates = districtsByCode.get(codeById.get(r.id)!);
  const area =
    reviewed.get(r.id) ||
    districts.find((d) => r.address.startsWith(d + " ")) ||
    (candidates?.size === 1 && [...candidates][0].split(" ").length === 2
      ? [...candidates][0]
      : undefined);
  if (area && !reviewed.has(r.id)) areas[area].push(r);
}
const installed = raw.filter((t) => t.DIAP_EXCHCON_EN === "Y");
save("places", places);
save("questions", saved);
save("areas", areas);
save("national", {
  total: raw.length,
  yes: installed.length,
  women: installed.filter((t) => t.DIAP_EXCHCON_PLC === "여자화장실").length,
});
