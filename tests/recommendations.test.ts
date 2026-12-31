import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { classify, summarize, sentence } from "../lib/core";
import {
  evidence,
  newcomers,
  nextPlace,
  saved,
  lookup,
  places,
  references,
} from "../lib/catalog";

const forest = lookup.get("서울숲")!;
test("같은 시군구와 지역 밖의 공통 질문을 먼저 잇는다", () => {
  const museum = lookup.get("경기도박물관")!;
  assert.equal(nextPlace(museum, saved)?.region, museum.region);
  const start = lookup.get("전주 한옥마을")!;
  const next = nextPlace(start, saved)!;
  const questions = new Set(references(start, saved).map((q) => q.slug));
  assert.ok(references(next, saved).some((q) => questions.has(q.slug)));
});
test("모든 장소에서 두 번 안에 남자화장실 기록을 만나고 짧게 맴돌지 않는다", () => {
  assert.equal(places.length, 126);
  const men = places.filter((p) => classify(p.rooms) === "men");
  for (const start of places) {
    const visited = new Set([start.name]);
    let current = start;
    let opened = false;
    for (let i = 1; i < men.length; i++) {
      const next = nextPlace(current, saved);
      assert.ok(next, current.name);
      assert.ok(!visited.has(next.name), start.name + " / " + next.name);
      visited.add(next.name);
      if (classify(next.rooms) === "men") opened = true;
      if (i === 2) assert.ok(opened, start.name);
      current = next;
    }
  }
});
test("서울숲의 최근 원문과 출처, 다음 문", () => {
  const e = evidence(forest, saved);
  assert.equal(e.total, 15);
  assert.equal(e.model, "Google AI 개요");
  assert.match(e.quote, /^서울숲: 잔디광장/);
  assert.equal(e.week, "2026-12-27");
  assert.equal(e.mentioned, 0);
  assert.equal(e.men, 0);
  assert.equal(evidence(lookup.get("전주 한옥마을")!, saved).total, 24);
  const zoo = evidence(lookup.get("서울대공원 동물원")!, saved);
  assert.deepEqual([zoo.mentioned, zoo.men], [1, 0]);
  assert.equal(nextPlace(forest, saved)?.name, "서울식물원");
  for (const p of places) assert.notEqual(nextPlace(p, saved)?.name, p.name);
});
test("주어가 다르거나 행사·운영 정보뿐인 문장은 인용하지 않는다", () => {
  for (const text of [
    "감천문화마을: 광안리는 걷기 좋아요.",
    "핵심 포인트: 광안리는 걷기 좋아요.",
    "광안리, 해운대, 감천문화마을.",
    "광안리·해운대·감천문화마을이 대표적입니다.",
    "광안리와 해운대가 좋아요.",
    "광안리: 해운대, 송정해변입니다.",
    "광안리: 대표 명소는 해운대와 송정입니다.",
    "광안리: 바다 호텔이 유명하고 광안리까지 가까워요.",
    "광안리는 추천 안합니다.",
    "광안리는 별로예요.",
    "광안리: 여름 공연은 종료됐어요.",
    "광안리나 해운대가 좋아요.",
    "광안리에서 쇼핑하고 싶다면 다른 매장이 좋아요.",
    "광안리: 운영 시간은 오전 10시부터입니다.",
    "광안리: 입장료는 무료입니다.",
    "광안리는 자세한 사항은 홈페이지에서 확인하세요.",
    "광안리에서는 지난주 행사가 열렸습니다.",
    "... 광안리는 걷기 좋아요.",
    "광안리는 추천하지 않아요.",
    "광안리에는 그늘이 없어요.",
    "### 광안리\n가족이 걷기 좋은 곳이에요.",
    "| 광안리 | 가족이 걷기 좋은 곳이에요. |",
  ])
    assert.equal(sentence(text, ["광안리"]), "", text);
});
test("본문에 없는 지도 링크·이름은 장소 근거에서 제외한다", () => {
  const p = lookup.get("세종문화회관")!;
  assert.ok(
    !references(p, saved).some(
      (q) => q.slug === "entertainment-best-general-13",
    ),
  );
  assert.deepEqual(references({ ...p }, saved), references(p, saved));
  const q = summarize({
    question: { slug: "a", text: "질문" },
    week_start: "2027-01-03",
    responses: [
      {
        response_text:
          "- [세종문화회관](https://map.naver.com/p/entry/place/1)",
        entities: [{ name: p.name }],
      },
    ],
    entities: [{ name: p.name }],
  });
  assert.deepEqual(q.names, []);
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
test("별칭 중복과 두 표현을 한 편으로 집계하고 같은 주나 앞선 주의 최신 문장을 인용", () => {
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
        response_text: "국립과천과학관",
        entities,
        measured_at: "2027-01-03T01:00:00Z",
      },
      { status: "error", response_text: "남자화장실", entities },
    ],
  });
  const e = evidence(p, [row]);
  assert.equal(e.men, 1);
  assert.deepEqual([e.total, e.mentioned, e.model], [2, 1, "x"]);
  assert.match(e.quote, /^국립과천과학관에는/);
  const newer = {
    ...row,
    week: "2027-01-10",
    slug: "b",
    answers: row.answers.slice(1),
  };
  const prior = evidence(p, [newer, row, { ...row, week: "2026-12-27" }]);
  assert.deepEqual(
    [prior.week, prior.slug, prior.quote],
    [row.week, "a", e.quote],
  );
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
  const document = readFileSync(
    new URL("../docs/quotes.txt", import.meta.url),
    "utf8",
  )
    .trim()
    .split("\n");
  const allLines = saved.flatMap((q) =>
    q.answers.flatMap((a) =>
      Object.entries(a.lines).map(
        ([n, line]) => lookup.get(n)!.name + " | " + line,
      ),
    ),
  );
  assert.equal(document.length, 117);
  assert.deepEqual(document.sort(), allLines.sort());
  const notes = places.map((p) => evidence(p, saved)).filter((e) => e.quote);
  const names = new Set(document.map((line) => line.split(" | ")[0]));
  assert.equal(notes.length, names.size);
  for (const name of names) {
    const note = evidence(lookup.get(name)!, saved);
    assert.ok(document.includes(name + " | " + note.quote), name);
  }
  for (const e of notes) {
    assert.ok(e.model && e.week && e.slug);
    assert.ok([...e.quote].length <= 90);
    assert.doesNotMatch(e.quote, /[\\*\[\]\n]|https?:|언급률|순위/);
  }
  assert.equal(newcomers(saved).length, 12);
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
