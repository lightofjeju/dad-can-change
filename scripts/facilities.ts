import { readFileSync, writeFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { forMom, primary, room, type Raw, type Room } from "../lib/core";
import { hours } from "../lib/hours";
import type { Facility } from "../lib/own";
import { buildTowns, weekend } from "./towns";

// 나들이 시설과 혼동하기 쉬운 주변 업소·관공서 등은 색인에서 뺀다.
const unrelated =
  /주유소|충전소|보건지소|보건진료소|보건소|경찰서|치안센터|파출소|지구대|주민센터|행정복지센터|우체국|신협|농협|면사무소|읍사무소|동사무소|의원|병원|빌딩|경로당|소방서|치안센타|복지센터|주민자치센터|마을회관|새마을금고|보건의료원|은행지점|주차장|건너편|맞은편|공사중|도로변|버스정류장|119안전센터/;

// 넓은 야외 시설은 구역 이름 자체가 고유명사일 수 있다.
const grounds =
  /(?:공원|수목원|식물원|동물원|해변|해수욕장|유원지|관광지|휴양림|항|파크|랜드|정원|숲|습지|스카이워크|캠핑장|야영장|운동장|경기장|골프장|시장|광장|계곡|산책로|둘레길)$/;
const internal =
  /(?:정문|후문|남문|북문|동문|서문|입구|출구|매표소|안내소|광장|놀이터|매점|운동장|피크닉장|관리동|관리소|관리사무소|분수|산책로|구역|쉼터|전망대|본관|신관|별관|로비|야외|실내|지하|\d+층|[남여]성전용)$/;
function withoutLocation(name: string) {
  return name.replace(
    /\s*\(([^()]+)\)$/,
    (whole, note: string, offset: number) => {
      const base = name.slice(0, offset).replace(/\s/g, "");
      const detail = note.replace(/\s/g, "");
      if (
        /(?:역|휴게소|졸음쉼터)$/.test(base) ||
        /장례식장|청사|호선|방향|지점$|분점$/.test(detail)
      )
        return whole;
      const numbered =
        /(?:관|장|동|정|마을|도로|로드)$/.test(base) && /^\d+$/.test(detail);
      return grounds.test(base) ||
        internal.test(detail) ||
        numbered ||
        /^(?:지[하상])?\d+층/.test(detail)
        ? ""
        : whole;
    },
  );
}

export const excludedFacility = (raw: string) =>
  unrelated.test(raw.replace(/\s/g, ""));
export function facilityName(raw: string) {
  if (excludedFacility(raw)) return "";
  // 전체 시설명으로만 조회한다. '공원'이나 '해수욕장' 뒤를 잘라 버리면
  // 주변 상가·다른 시설과 합쳐지므로 화장실과 내부 위치 표기만 걷어낸다.
  const label = raw
    .trim()
    .toLowerCase()
    .replace(/（/g, "(")
    .replace(/）/g, ")")
    .replace(
      /(?:공중|개방|공용|간이|이동식|공공)?\s*화장실\s*(?:\([^()]*\)|\d+호?)?$/,
      "",
    )
    .trim();
  const name = withoutLocation(label)
    .replace(/\s*(?:지[하상])?\d+층$/, "")
    .replace(/(호|호수|저수지)\s+[가-힣]{1,4}바위$/, "$1")
    .replace(/\s+(?:[동서남북]측|정문|후문|입구|로비|본관|별관|야외|실내)$/, "")
    .replace(/(공원|해수욕장|해변|유원지)(?:[- ]?제?\d+호?)$/, "$1")
    .replace(/\s/g, "");
  if (name.length < 2 || !/[가-힣a-z]/.test(name)) return "";
  return name;
}

// 시설당 한 건만 담으므로 자료를 받은 달에 토·일 합계가 가장 긴 곳을 쓴다.
// 남자화장실 기록이 있으면 그중에서, 없으면 여자화장실 기록 중에서 고른다.
function representative(rooms: Room[]) {
  const usable = ["men", "women"]
    .map((kind) => rooms.filter((r) => r.kind === kind))
    .find((list) => list.length);
  if (!usable || usable.length < 2) return usable?.[0] ?? primary(rooms);
  const durations = usable.map((r) => {
    const spans = weekend.flatMap((date) => hours(r, date) ?? []);
    return spans.reduce((total, [start, end]) => total + end - start, 0);
  });
  const longest = Math.max(...durations);
  return primary(
    usable.filter((_, i) => durations[i] === longest),
    "",
    weekend[0],
  );
}
export function buildFacilities(raw: Raw[]) {
  const towns: string[] = [],
    dates: string[] = [],
    rows: Facility[] = [];
  const locals: Record<string, number[]> = {};
  const times: string[][] = [];
  const byTime = new Map<string, number>();
  const changed: { row: Facility; date: string }[] = [];
  const grouped = Map.groupBy(raw, (t) => t.OPN_ATMY_GRP_CD);
  for (const { name, code } of buildTowns(raw)) {
    const town = towns.push(name) - 1;
    const matches = new Map<string, Room[]>();
    const prefix = new RegExp(
      "^" +
        name.replace(" ", "\\s*") +
        "\\s+(?:[가-힣]+구\\s+)?([가-힣]{2,5})[읍면]\\s",
    );
    for (const t of grouped.get(code)!) {
      const local =
        t.LCTN_LOTNO_ADDR?.trim().match(prefix)?.[1] ??
        t.LCTN_ROAD_NM_ADDR?.trim().match(prefix)?.[1];
      if (local) {
        const list = (locals[local] ??= []);
        if (!list.includes(town)) list.push(town);
      }
      const key = facilityName(t.RSTRM_NM);
      if (!key) continue;
      const group = matches.get(key) ?? [];
      group.push(room(t));
      matches.set(key, group);
    }
    for (const key of [...matches.keys()].sort()) {
      const group = matches.get(key)!;
      const chosen = representative(group);
      const { date, kind, name: source, h = "", d = "" } = chosen;
      // 기존 기준일 번호가 밀리지 않도록 새 대표의 날짜는 끝에 추가한다.
      const latest = group.reduce(
        (last, r) => (r.kind === kind && r.date > last ? r.date : last),
        date,
      );
      if (!dates.includes(latest)) dates.push(latest);
      const row: Facility = [key, town, dates.indexOf(latest), kind];
      if (latest !== date) changed.push({ row, date });
      if (kind === "men" || kind === "women") {
        const pair = JSON.stringify([h, d]);
        if (!byTime.has(pair)) byTime.set(pair, times.push([h, d]) - 1);
        // 여자화장실만 있는 곳은 시설 이름으로 안내해 색인을 작게 둔다.
        const label = kind === "women" || source === key ? "" : source;
        row.push(label, byTime.get(pair)!);
        if (kind === "men" && !forMom(chosen))
          row.push(group.some(forMom) ? 2 : 1);
      }
      rows.push(row);
    }
  }
  for (const { row, date } of changed) {
    if (!dates.includes(date)) dates.push(date);
    row[2] = dates.indexOf(date);
  }
  return { towns, dates, rows, locals, hours: times };
}

if (import.meta.main) {
  const file = process.argv[2];
  if (!file) throw Error("전국 공중화장실 원본 JSON 파일을 지정하세요");
  const index = buildFacilities(JSON.parse(readFileSync(file, "utf8")));
  const json = JSON.stringify(index) + "\n";
  const size = gzipSync(json).length;
  console.log(
    index.towns.length,
    "개 시군구",
    index.rows.length,
    "개 시설명·시군구 조합",
    size,
    "바이트(gzip)",
  );
  if (size >= 300000) throw Error("시설 색인이 300KB 이상입니다");
  writeFileSync("data/facilities.json", json);
}
