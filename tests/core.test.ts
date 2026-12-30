import test from "node:test";
import assert from "node:assert/strict";
import { aggregate, classify, phone, priority, summarize } from "../lib/core";
import { places, saved, national } from "../lib/catalog";

test("네 주 원문과 관리번호 대조", () => {
  const stats = aggregate(saved);
  assert.deepEqual(
    [saved.length, stats.total, stats.men, stats.tables],
    [53, 318, 0, 1],
  );
  assert.match(stats.examples[0].quote, /라라쥬 동물원/);
  const checked = places.filter((p) =>
    saved.some((q) => q.names.includes(p.name)),
  );
  assert.equal(checked.length, 128);
  assert.deepEqual(
    ["men", "women", "none"].map(
      (k) => checked.filter((p) => classify(p.rooms) === k).length,
    ),
    [46, 44, 38],
  );
  assert.deepEqual(national, { total: 53780, yes: 9834, women: 5752 });
});
test("휴대전화, 누락, 모순된 기록", () => {
  for (const n of [
    "010-1234-1234",
    "0111234567",
    "",
    "02-000-0000 / 010-0000-0000",
  ])
    assert.equal(phone(n), "");
  assert.equal(phone("02-1234-5678"), "02-1234-5678");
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
        response_text: "남자 화장실 기저귀 교환대, 기저귀교환대",
        entities: [{ name: "새 장소" }],
      },
    ],
  });
  assert.deepEqual([x.names, x.men, x.tables], [["새 장소"], 1, 1]);
});
