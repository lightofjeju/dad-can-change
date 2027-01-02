import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { gzipSync } from "node:zlib";
import {
  facilityName,
  buildFacilities,
  excludedFacility,
} from "../scripts/facilities";
import { room, type Raw } from "../lib/core";
import { readAnswer } from "../lib/own";
import { buildTowns } from "../scripts/towns";

test("본 시설과 내부 위치는 합치되 노선·방향과 별도 시설은 유지한다", () => {
  for (const s of [
    "새빛공원(개울숲)",
    "새빛공원 (정문) 공중화장실",
    "새빛공원 화장실(야외)",
  ])
    assert.equal(facilityName(s), "새빛공원");
  for (const s of [
    "새빛공원(장례식장)",
    "새빛구청(2청사)",
    "새빛역(2호선)",
    "새빛휴게소(남쪽방향)",
  ])
    assert.notEqual(facilityName(s), s.split("(")[0]);
});

test("전국 색인에서 남자화장실이 있는 본 시설을 여자 전용·미설치로 분류한 건수는 0이다", (t) => {
  const index: ReturnType<typeof buildFacilities> = JSON.parse(
    readFileSync("data/facilities.json", "utf8"),
  );
  const status = new Map(index.rows.map(([n, i, , k]) => [i + "|" + n, k]));
  const conflicts = new Set<string>();
  function check(i: number, name: string) {
    const base = name
      .replace(/\s/g, "")
      .toLowerCase()
      .match(
        /^([^()]+)\(([^()]+)\)(?:(?:공중|개방|공용|간이|이동식|공공)?화장실)?$/,
      );
    if (
      !base ||
      excludedFacility(name) ||
      /(?:역|휴게소|졸음쉼터)$/.test(base[1]) ||
      /장례식장|청사|선$|방향/.test(base[2])
    )
      return;
    const id = i + "|" + base[1];
    if (
      (status.has(id) ||
        /(?:공원|수목원|항|해수욕장|유원지|파크|숲|관광지|스카이워크)$/.test(
          base[1],
        )) &&
      status.get(id) !== "men"
    )
      conflicts.add(id);
  }
  for (const [n, i, , k, r] of index.rows) if (k === "men") check(i, r || n);
  if (process.env.TOILETS_JSON) {
    const raw: Raw[] = JSON.parse(
      readFileSync(process.env.TOILETS_JSON, "utf8"),
    );
    const townIds = new Map(
      buildTowns(raw).map(({ code, name }) => [
        code,
        index.towns.indexOf(name),
      ]),
    );
    for (const row of raw)
      if (room(row).kind === "men")
        check(townIds.get(row.OPN_ATMY_GRP_CD)!, row.RSTRM_NM);
    assert.deepEqual(buildFacilities(raw), index);
  }
  t.diagnostic("본 시설 누락·오분류 " + conflicts.size + "곳");
  assert.deepEqual([...conflicts], []);
});

test("화장실 위치만 떼고 주변 시설 이름은 앞 장소로 줄이지 않는다", () => {
  assert.equal(facilityName("자연공원 (관리사무소)"), "자연공원");
  assert.equal(facilityName("서점 ABC 화장실(지하1층 동측)"), "서점abc");
  assert.equal(facilityName("달빛호 북측 공중화장실"), "달빛호");
  for (const [name, wrong] of [
    ["오죽헌주유소", "오죽헌"],
    ["오죽헌 주차장 공중화장실", "오죽헌"],
    ["다대포해수욕장역", "다대포해수욕장"],
    ["일산호수공원 가로수길", "일산호수공원"],
    ["별빛공원(주유소)", "별빛공원"],
    ["별빛공원(건너편)", "별빛공원"],
    ["ABC몰 영화관 화장실", "abc몰"],
  ])
    assert.notEqual(facilityName(name), wrong);
});

test("같은 시군구 안에서만 우선순위와 기준일로 대표 기록을 고른다", () => {
  function record(town: string, location: string, date: string) {
    return {
      RSTRM_NM: "산책공원 화장실",
      OPN_ATMY_GRP_CD: town,
      DAT_CRTR_YMD: date,
      DIAP_EXCHCON_EN: location ? "Y" : "N",
      DIAP_EXCHCON_PLC: location,
      LCTN_LOTNO_ADDR: "경기도 " + town + "시 샘물읍 새싹리",
    };
  }
  const { towns, rows, dates, locals } = buildFacilities([
    record("안양", "", "2026-12-01"),
    record("성남", "남자화장실", "2026-09-01"),
    record("성남", "여자화장실", "2026-11-01"),
    record("성남", "남자화장실", "2026-10-01"),
  ]);
  assert.deepEqual(
    rows.map(([n, t, d, k]) => [n, towns[t], dates[d], k]).sort(),
    [
      ["산책공원", "경기도 성남시", "2026-10-01", "men"],
      ["산책공원", "경기도 안양시", "2026-12-01", "none"],
    ],
  );
  assert.deepEqual(locals.샘물, [0, 1]);
});

test("시설 색인은 토·일에 가장 오래 여는 남자화장실의 원문, 이름, 기준일을 함께 전달한다", () => {
  const record = {
    OPN_ATMY_GRP_CD: "1",
    LCTN_LOTNO_ADDR: "경기도 성남시",
    DIAP_EXCHCON_EN: "Y",
    DIAP_EXCHCON_PLC: "남자화장실",
    DAT_CRTR_YMD: "2026-11-01",
    OPN_HR: "정시",
  };
  const index = buildFacilities([
    { ...record, RSTRM_NM: "산책공원(정문)", OPN_HR_DTL: "09:00~18:00" },
    { ...record, RSTRM_NM: "산책공원(후문)", OPN_HR_DTL: "평일 09:00~18:00" },
    {
      ...record,
      RSTRM_NM: "산책공원(놀이터)",
      OPN_HR_DTL: "09:00~21:00",
      DAT_CRTR_YMD: "2026-08-01",
    },
  ]);
  const [found] = readAnswer("- 산책공원", [], index);
  assert.deepEqual(
    [found.room, found.date, found.h, found.d],
    ["산책공원(놀이터)", "2026-08-01", "정시", "09:00~21:00"],
  );
});

test("여자화장실 기록이 없거나 다른 화장실에 있으면 대표 화장실 이름을 엄마에게 쓰지 않는다", () => {
  const record = (name: string, location: string) => ({
    RSTRM_NM: name,
    OPN_ATMY_GRP_CD: "1",
    LCTN_LOTNO_ADDR: "경기도 성남시",
    DIAP_EXCHCON_EN: "Y",
    DIAP_EXCHCON_PLC: location,
    DAT_CRTR_YMD: "2026-11-01",
    OPN_HR: "상시",
  });
  const index = buildFacilities([
    record("산책공원(정문)", "남자화장실"),
    record("산책공원(후문)", "여자화장실"),
    record("노을공원(정문)", "남자화장실"),
    record("한빛 박물관", "여자화장실"),
    record("아침공원(정문)", "남자화장실+여자화장실"),
  ]);
  const found = readAnswer(
    "- 산책 공원\n- 노을공원\n- 한빛 박물관\n- 아침공원",
    [],
    index,
  );
  assert.deepEqual(
    found.map((d) => [d.name, d.room, d.moms?.map((r) => r.name)]),
    [
      ["산책 공원", "산책공원(정문)", ["산책 공원"]],
      ["노을공원", "노을공원(정문)", undefined],
      ["한빛 박물관", "한빛 박물관", ["한빛 박물관"]],
      ["아침공원", "아침공원(정문)", ["아침공원(정문)"]],
    ],
  );
});

test("전국 시군구를 담은 색인이 gzip 300KB 안에 들어간다", () => {
  const file = readFileSync("data/facilities.json");
  assert.ok(gzipSync(file).length < 300000);
  const index: ReturnType<typeof buildFacilities> = JSON.parse(file.toString());
  assert.equal(new Set(index.rows.map(([, t]) => t)).size, index.towns.length);
  for (const [name, town, kind] of [
    ["율동공원", "경기도 성남시", "none"],
    ["스타필드하남", "경기도 하남시", "none"],
    ["영랑호", "강원특별자치도 속초시", "men"],
  ]) {
    assert.ok(
      index.rows.some(
        ([n, t, d, k]) =>
          n === name && index.towns[t] === town && index.dates[d] && k === kind,
      ),
    );
  }
});

test("동네 이름이 앞에 붙은 시설은 지역이 맞고 한 곳으로 정해질 때만 찾는다", () => {
  const index = JSON.parse(readFileSync("data/facilities.json", "utf8"));
  const read = (s: string) => readAnswer(s, [], index)[0];
  assert.equal(read("## 울산\n- 장생포 고래생태체험관").kind, "men");
  assert.equal(read("## 부산\n- 장생포 고래생태체험관").kind, "missing");
  // 센트럴파크는 화성시와 인천에 하나씩 있다.
  assert.equal(read("- 송도 센트럴파크").kind, "missing");
  const park = read("|장소|지역|\n|---|---|\n|송도 센트럴파크|연수구|");
  assert.equal(park.kind, "men");
  assert.match(park.room, /^센트럴파크\(보트하우스/);
});
