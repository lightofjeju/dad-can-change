import test from "node:test";
import assert from "node:assert/strict";
import { summarize, sentence } from "../lib/core";
import {
  evidence,
  newcomers,
  nextPlace,
  saved,
  lookup,
  places,
} from "../lib/catalog";

const forest = lookup.get("서울숲")!;
test("서울숲의 최근 원문과 출처, 다음 문", () => {
  const e = evidence(forest, saved);
  assert.equal(e.total, 15);
  assert.equal(e.model, "Gemini 3.5 Flash Lite");
  assert.equal(
    e.quote,
    "둘레길 및 공원: 서울 안에서는 하늘공원, 서울숲, 또는 북한산 둘레길이나 남산 산책로가 가볍게 걷기 좋아요.",
  );
  assert.equal(e.week, "2026-12-27");
  assert.equal(e.mentioned, 0);
  assert.equal(nextPlace(forest, saved)?.name, "청계천");
  for (const p of places) assert.notEqual(nextPlace(p, saved)?.name, p.name);
});
test("링크와 각주 제거, 90자 초과나 제목뿐인 줄은 생략", () => {
  assert.equal(
    sentence(
      "다른 문장. **[서울숲](https://example.org)**은 좋아요.[1][3] 다음 문장.",
      ["서울숲"],
    ),
    "서울숲은 좋아요.",
  );
  assert.equal(
    sentence("| 자연 | 제주 1100고지에서 걸어요. |", ["1100고지"]),
    "제주 1100고지에서 걸어요.",
  );
  assert.equal(
    sentence("**순천만습지**: 3~4월이 좋아요.[2]", ["순천만 습지"]),
    "순천만습지: 3~4월이 좋아요.",
  );
  assert.equal(
    sentence("### 서울숲\n서울숲" + "가".repeat(90) + ".", ["서울숲"]),
    "",
  );
});
test("별칭 중복과 두 표현을 한 편으로 집계하고 최신 답변에 문장이 없으면 인용 생략", () => {
  const p = lookup.get("국립과천과학관")!;
  const entities = [{ name: p.name }, { name: p.aliases[0] }];
  const row = summarize({
    question: { slug: "a", text: "질문" },
    week_start: "2027-01-03",
    responses: [
      {
        model_id: "x",
        response_text:
          "국립과천과학관에는 남자 화장실과 기저귀 교환대가 있어요.",
        entities,
        measured_at: "2027-01-03T00:00:00Z",
      },
      {
        model_id: "y",
        response_text: "다른 문장",
        entities,
        measured_at: "2027-01-03T01:00:00Z",
      },
      { status: "error", response_text: "남자화장실", entities },
    ],
  });
  const e = evidence(p, [row]);
  assert.deepEqual([e.total, e.mentioned, e.quote], [2, 1, ""]);
  const weeks = ["2026-12-13", "2026-12-20", "2026-12-27"].map((week) => ({
    ...row,
    week,
    names: ["서울숲"],
  }));
  assert.deepEqual(newcomers([row, ...weeks]), [p]);
  assert.deepEqual(
    newcomers([row, ...weeks, { ...weeks[0], names: [p.aliases[0]] }]),
    [],
  );
});
test("저장본 전체의 쪽지와 새 장소, 지역 밖 다음 문을 대조한다", () => {
  const notes = places.map((p) => evidence(p, saved)).filter((e) => e.quote);
  assert.equal(notes.length, 99);
  for (const e of notes) {
    assert.ok(e.model && e.week && e.slug);
    assert.ok([...e.quote].length <= 90);
    assert.doesNotMatch(e.quote, /[\\*\[\]\n]|https?:|언급률|순위/);
  }
  assert.equal(newcomers(saved).length, 15);
  assert.deepEqual(newcomers(saved.filter((q) => q.week !== "2026-12-13")), []);
  const p = places.find(
    (p) =>
      places.filter((a) => a.region === p.region).length === 1 &&
      nextPlace(p, saved),
  )!;
  const next = nextPlace(p, saved)!;
  assert.ok(
    saved.some(
      (q) =>
        q.names.includes(p.name) &&
        saved.some(
          (other) => other.slug === q.slug && other.names.includes(next.name),
        ),
    ),
  );
});
