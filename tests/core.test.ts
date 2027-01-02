import test from "node:test";
import assert from "node:assert/strict";
import {
  aggregate,
  classify,
  mergeRooms,
  phone,
  primary,
  priority,
  room,
  summarize,
  type Room,
} from "../lib/core";
import {
  alternatives,
  spares,
  lookup,
  places,
  references,
  saved,
  national,
} from "../lib/catalog";
import map from "../data/place-map.json";
import areas from "../data/areas.json";
import { hours, isOpen, weekendClosed } from "../lib/hours";

test("네 주 원문과 관리번호 대조", () => {
  const stats = aggregate(saved);
  assert.deepEqual(
    [saved.length, stats.total, stats.men, stats.tables],
    [53, 318, 0, 1],
  );
  assert.match(stats.examples[0].quote, /라라쥬 동물원/);
  const checked = places.filter((p) => references(p, saved).length);
  assert.equal(checked.length, 126);
  assert.equal(checked.flatMap((p) => p.rooms).length, 484);
  for (const p of checked) {
    const ids = p.rooms.flatMap((r) => r.ids ?? [r.id]);
    assert.deepEqual(
      ids.sort(),
      [...map.places.find((x) => x.name === p.name)!.ids].sort(),
    );
    assert.deepEqual(mergeRooms(p.rooms), p.rooms);
    const list = alternatives(p);
    assert.equal(
      mergeRooms([...p.rooms, ...list]).length,
      p.rooms.length + list.length,
    );
  }
  assert.deepEqual(
    ["men", "women", "none"].map(
      (k) => checked.filter((p) => classify(p.rooms) === k).length,
    ),
    [53, 40, 33],
  );
  const { saturday, ...totals } = national;
  assert.deepEqual(totals, {
    total: 53780,
    yes: 9834,
    women: 5752,
    // 남녀 모두에 있는 곳을 포함해 여자화장실에 기록이 있는 곳
    mom: 9583,
    received: "2026-12-31",
  });
  assert.equal(saturday.total, 4057);
  assert.equal(saturday.open.length, 48);
});
test("빈 원문은 빼고 같은 화장실을 합칠 때 최신 기준일의 시간만 쓴다", () => {
  const row = {
    RSTRM_NM: "화장실",
    MNG_NO: "1",
    DAT_CRTR_YMD: "2025-11-01",
    OPN_HR: "정시",
    OPN_HR_DTL: "09:00~18:00",
  };
  const older = room(row);
  const newer = room({
    ...row,
    MNG_NO: "2",
    DAT_CRTR_YMD: "2026-11-01",
    OPN_HR: "상시",
    OPN_HR_DTL: "",
  });
  assert.deepEqual([older.h, older.d], ["정시", "09:00~18:00"]);
  for (const pair of [
    [newer, older],
    [older, newer],
  ]) {
    const [merged] = mergeRooms(pair);
    assert.equal(merged.h, "상시");
    assert.ok(!("d" in merged));
  }
  assert.ok(!("h" in room({})));
});
test("토·일 모두 닫는 남자화장실은 대표를 고를 때 뒤로 보낸다", () => {
  const same = {
    ...places[0].rooms[0],
    kind: "men" as const,
    name: "공원",
    h: "정시",
    d: "평일 09:00~18:00",
  };
  const unknown = { ...same, name: "입구", d: "근무시간" };
  const weekend = { ...same, name: "정문", d: "월~토 09:00~18:00" };
  assert.equal(primary([same, unknown], same.name, "2026-12-26"), unknown);
  assert.equal(primary([same, weekend], same.name, "2026-12-26"), weekend);
});
test("대신 갈 곳은 주말에 모두 닫는 곳을 마지막에 두고 각 묶음 안에서 도로명과 동을 우선한다", () => {
  assert.equal(Object.values(areas).flat().length, 1404);
  const p = lookup.get("스퀘어원")!;
  const saturday = "2026-12-26";
  const list = alternatives(p, saturday);
  const ranks = list.map(
    (r) => (weekendClosed(r, saturday) ? 3 : 0) + priority(p.rooms, r),
  );
  assert.deepEqual([...new Set(ranks)], [0, 1, 2, 4, 5]);
  assert.deepEqual(
    ranks,
    [...ranks].sort((a, b) => a - b),
  );
});
test("대신 갈 곳 후보에는 어느 시각에 가도 그때 여는 가장 앞선 곳이 있다", () => {
  const dates = ["2027-01-02", "2027-01-03"];
  for (const p of places) {
    const list = alternatives(p, dates[0]);
    const pool = spares(list, dates[0]);
    assert.deepEqual(pool.slice(0, 3), list.slice(0, 3));
    for (const date of dates)
      for (const minute of [420, 600, 1080, 1260, 1380]) {
        const open = (r: Room) => isOpen(hours(r, date), minute);
        assert.equal(pool.find(open), list.find(open), p.name);
      }
  }
});
test("휴대전화, 누락, 모순된 기록", () => {
  for (const n of [
    "010-1234-1234",
    "0111234567",
    "",
    "02-000-0000 / 010-0000-0000",
    "064-7107-7755",
    "070-123-4567",
    "032-001-2345",
    "1588-8888",
    "02-1-234567",
  ])
    assert.equal(phone(n), "");
  assert.equal(phone("02-1234-5678"), "02-1234-5678");
  assert.equal(phone("0647107755"), "064-710-7755");
  assert.equal(phone("(031) 1234-5678"), "031-1234-5678");
  assert.equal(phone("070-2222-3333"), "070-2222-3333");
  assert.equal(classify([]), "unknown");
  assert.equal(classify([{ kind: "women" }, { kind: "men" }]), "men");
});
test("도로명, 동, 그 밖의 같은 지역 순서", () => {
  const a = { road: "숲길", dong: "성수동" };
  assert.deepEqual(
    [a, { road: "", dong: "성수동" }, { road: "", dong: "" }].map((b) =>
      priority([a], b),
    ),
    [0, 1, 2],
  );
});
test("처음 나온 장소도 남기고 한 답에 같은 말은 한 번만 센다", () => {
  const x = summarize({
    question: { slug: "q", text: "질문" },
    week_start: "2027-01-03",
    responses: [
      {
        response_text: "새 장소 남자 화장실 기저귀 교환대, 기저귀교환대",
        entities: [{ name: "새 장소" }],
      },
    ],
  });
  assert.deepEqual([x.names, x.men, x.tables], [["새 장소"], 1, 1]);
});
test("지명 끝의 남을 남자화장실로 세지 않는다", () => {
  const result = summarize({
    question: { slug: "a", text: "질문" },
    week_start: "2026-12-27",
    responses: [
      "하남 화장실",
      "경남화장실",
      "전남 화장실",
      "강남 화장실",
      "남 화장실",
      "남성용 화장실",
      "공원남자화장실",
    ].map((response_text) => ({ response_text })),
  });
  assert.equal(result.men, 3);
  assert.deepEqual(
    result.answers.map((a) => a.mentioned),
    [false, false, false, false, true, true, true],
  );
});
test("기준일과 관리번호를 보존하고 상태가 다른 등록은 분리한다", () => {
  const hdc = lookup.get("HDC아이파크몰")!;
  assert.equal(hdc.rooms.length, 2);
  const station = primary(hdc.rooms, hdc.name);
  assert.equal(station.name, "용산역");
  assert.equal(station.date, "2024-05-24");
  assert.equal(station.ids?.length, 2);
  assert.deepEqual(Object.values(station.dates!).sort(), [
    "2023-10-31",
    "2024-05-24",
  ]);
  const other = {
    ...station,
    kind: "women" as const,
    id: "x",
    ids: undefined,
    dates: undefined,
  };
  assert.equal(mergeRooms([station, other]).length, 2);
  const first = { ...station, name: "HDC아이파크몰 입구", date: "2022-01-01" };
  const second = { ...first, date: "2022-12-01" };
  assert.equal(primary([station, first, second], hdc.name), second);
});
test("도로와 동을 추출하고 중구의 영종·용유·무의 쪽만 영종구에 포함한다", () => {
  const out = room({
    LCTN_ROAD_NM_ADDR: "서울특별시 광진구 능동로216 (을왕동)",
  });
  assert.deepEqual([out.road, out.dong], ["능동로", "을왕동"]);
  for (const n of ["을왕리", "하나개해수욕장"]) {
    const list = alternatives(lookup.get(n)!);
    assert.ok(list.some((x) => x.address.includes("중구 하늘달빛로")));
    assert.ok(list.some((x) => x.address.includes("용유서로")));
    assert.ok(list.every((x) => !/월미|자유공원|율목/.test(x.address)));
    assert.deepEqual(mergeRooms(list), list);
  }
});
