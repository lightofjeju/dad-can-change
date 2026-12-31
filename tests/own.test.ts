import test from "node:test";
import assert from "node:assert/strict";
import { places, references, saved } from "../lib/catalog";
import { primary } from "../lib/core";
import { readAnswer } from "../lib/own";
import index from "../data/facilities.json";
const doors = places.map((p) => {
  const { kind, name: room, date } = primary(p.rooms, p.name);
  const { slug, week } = references(p, saved)[0];
  return { ...p, kind, room, date, slug, week };
});
const find = (text: string) => {
  const result = readAnswer(text, doors, index);
  return {
    found: result.filter((d) => d.slug).map((d) => d.name),
    missing: result.filter((d) => d.kind === "missing").map((d) => d.name),
  };
};
test("지역이 명시된 기존 126곳은 각각 원래 질문과 측정 주를 유지한다", () => {
  const text = [
    "| 장소 | 지역 |",
    ...places.map((p) => "| " + p.name + " | " + p.region + " |"),
  ].join("\n");
  const result = readAnswer(text, doors, index);
  assert.equal(doors.length, 126);
  assert.deepEqual(
    result.map((d) => [d.name, d.slug, d.week]),
    doors.map((d) => [d.name, d.slug, d.week]),
  );
});

test("띄어쓰기와 마크다운, 앞에 붙은 지역 이름이 달라도 답에 나온 순서로 찾는다", () => {
  const { found } = find(
    "## 추천\n1. **서울 숲**: 산책하기 좋아요\n- 부산광안리 해수욕장\n- 전주 한옥 마을에서 간식 먹기\n- 과천 과학관",
  );
  assert.deepEqual(found, [
    "서울숲",
    "광안리",
    "전주 한옥마을",
    "국립과천과학관",
  ]);
});
test("다른 도시의 같은 이름과 행정구역, 역 이름은 그 장소로 세지 않는다", () => {
  assert.deepEqual(
    find("부산 어린이대공원, 해운대구 맛집, 서울숲역 근처, 표선면").found,
    [],
  );
  assert.deepEqual(find("서울 어린이대공원과 서울숲에").found, [
    "서울어린이대공원",
    "서울숲",
  ]);
});
test("지역 이름은 빼고 내부 시설만 언급되면 상위 장소를 따로 세지 않는다", () => {
  const { found, missing } = find(
    "제주와 강릉을 추천해요.\n- 아침고요가족동물원\n- 서울숲 사슴방사장",
  );
  assert.deepEqual(found, []);
  assert.deepEqual(missing, ["아침고요가족동물원", "서울숲 사슴방사장"]);
  assert.deepEqual(find("").found, []);
});
