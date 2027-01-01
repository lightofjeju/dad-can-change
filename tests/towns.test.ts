import test from "node:test";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { buildTowns } from "../scripts/towns";
import { regions, national } from "../lib/catalog";
import { hours } from "../lib/hours";
import { phone } from "../lib/core";

const hooks = registerHooks({
  resolve(s, c, next) {
    return next(
      s,
      s === "server-only"
        ? { ...c, conditions: [...c.conditions, "react-server"] }
        : c,
    );
  },
});
const { towns, quietTowns, townForRegion } = await import("../lib/towns");
hooks.deregister();

test("동네 남자화장실 원문으로 토요일 30분별 전국 건수를 대조한다", () => {
  const rooms = towns.flatMap((t) => t.rooms);
  assert.ok(rooms.every((r) => r.h || r.d));
  const open = Array<number>(48).fill(0);
  let closed = 0,
    unknown = 0;
  for (const r of rooms) {
    const periods = hours(r, "2026-12-26");
    if (!periods) {
      unknown++;
      continue;
    }
    if (!periods.length) closed++;
    for (const [start, end] of periods)
      for (let i = Math.ceil(start / 30); i * 30 < end; i++) open[i]++;
  }
  assert.deepEqual(national.saturday, { total: 4057, open, closed, unknown });
});

test("전국 관할코드별 화장실 기록과 교환대 위치를 검산한다", () => {
  assert.equal(towns.length, 228);
  assert.equal(new Set(towns.map((t) => t.code)).size, 228);
  assert.equal(new Set(towns.map((t) => t.name)).size, 228);
  const fields = ["total", "yes", "men", "women", "unknown"] as const;
  assert.deepEqual(
    fields.map((k) => towns.reduce((sum, t) => sum + t[k], 0)),
    [53780, 9834, 4057, 5752, 25],
  );
  for (const t of towns) {
    assert.equal(t.yes, t.men + t.women + t.unknown, t.name);
    assert.equal(
      t.dates.reduce((n, k) => n + k.count, 0),
      t.total,
    );
    assert.equal(t.rooms.length, t.men, t.name);
    assert.ok(t.total >= t.yes && t.earliest <= t.latest);
    for (const r of t.rooms) {
      assert.ok(
        r.name && r.address && t.earliest <= r.date && r.date <= t.latest,
      );
      if (r.phone) {
        assert.ok(r.agency);
        assert.equal(r.phone, phone(r.phone));
      }
      if (r.dong) assert.match(r.dong, /(?:[읍면동]|동\d+가)$/);
    }
  }
  assert.equal(quietTowns.length, 11);
  assert.ok(quietTowns.every((t) => t.yes >= 10 && t.men === 0));
  const s = townForRegion("제주특별자치도 서귀포시")!;
  assert.deepEqual(
    fields.map((k) => s[k]),
    [391, 96, 0, 96, 0],
  );
  assert.equal(s.latest, "2024-07-19");
});

test("주소 앞부분을 정식 명칭으로 고치고 기존 지역 주소를 관할 시군구에 연결한다", () => {
  for (const region of regions) assert.ok(townForRegion(region), region);
  assert.equal(
    townForRegion("전북특별자치도 전주시 완산구")?.name,
    "전북특별자치도 전주시",
  );
  assert.equal(townForRegion("세종특별자치시")?.code, "5690000");
  assert.equal(townForRegion("전남광주통합특별시 함평군")?.code, "5885000");
  assert.equal(townForRegion("울산광역시 울주군")?.code, "3730000");
  assert.equal(townForRegion("서울특별시"), undefined);
  assert.ok(
    townForRegion("서울특별시 마포구")?.rooms.some((r) => r.dong === "망원동"),
  );
});

test("가장 흔한 시군구를 고르되 이름이 중복되거나 유효하지 않으면 중단한다", () => {
  const row = (address: string, code = "1") => ({
    OPN_ATMY_GRP_CD: code,
    LCTN_ROAD_NM_ADDR: address,
    DAT_CRTR_YMD: "2026-12-31",
  });
  const valid = row("서울특별시 마포구 성산동");
  assert.equal(
    buildTowns([
      row("서울특별시 강남구"),
      valid,
      row("서울특별시 마포구 망원동"),
    ])[0].name,
    "서울특별시 마포구",
  );
  assert.throws(
    () => buildTowns([valid, row("서울특별시 마포구", "2")]),
    /중복/,
  );
  for (const bad of [
    "서울특별시 신촌로",
    "서울특별시 출입구",
    "강원 강릉읍",
    "",
  ])
    assert.throws(() => buildTowns([row(bad)]), /시군구/);
});

test("교환대 없는 기록도 날짜 범위에 포함하고, 도로명을 동으로 읽지 않는다", () => {
  const male = {
    OPN_ATMY_GRP_CD: "1",
    LCTN_ROAD_NM_ADDR: "전남광주통합특별시 여수시 내동1길 2",
    DAT_CRTR_YMD: "2026-01-02",
    DIAP_EXCHCON_EN: "Y",
    DIAP_EXCHCON_PLC: "남자화장실+여자화장실",
    RSTRM_NM: "화장실",
  };
  const [town] = buildTowns([
    male,
    { ...male, DIAP_EXCHCON_EN: "N", DAT_CRTR_YMD: "2025-03-01" },
    { ...male, DIAP_EXCHCON_PLC: "", DAT_CRTR_YMD: "2026-10-01" },
  ]);
  assert.equal(town.earliest, "2025-03-01");
  assert.equal(town.latest, "2026-10-01");
  assert.equal(town.rooms[0].dong, "");
  assert.deepEqual(
    [town.total, town.yes, town.men, town.unknown],
    [3, 2, 1, 1],
  );
});

test("관리동 같은 건물명은 괄호 속 법정동을 가리지 않는다", () => {
  const [town] = buildTowns([
    {
      OPN_ATMY_GRP_CD: "1",
      DAT_CRTR_YMD: "2026-12-31",
      LCTN_ROAD_NM_ADDR:
        "전남광주통합특별시 여수시 오동도로 132, 오동도 입구 관리동 (수정동)",
      RSTRM_NM: "화장실",
      DIAP_EXCHCON_EN: "Y",
      DIAP_EXCHCON_PLC: "남자화장실",
    },
  ]);
  assert.equal(town.rooms[0].dong, "수정동");
});
