import test from "node:test";
import assert from "node:assert/strict";
import { places, saved, lookup } from "../lib/catalog";
import { findPlaces } from "../lib/own";

const unchecked = [
  ...new Set(saved.flatMap((q) => q.names).filter((n) => !lookup.has(n))),
];
const find = (text: string) => findPlaces(text, places, unchecked);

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
test("대조하지 않은 곳은 따로 알리고 짧은 지명은 빼며, 큰 장소 안의 시설은 둘 다 남긴다", () => {
  const { found, missing } = find(
    "제주와 강릉을 추천해요. 아침고요가족동물원, 서울숲 사슴방사장",
  );
  assert.deepEqual(found, ["서울숲"]);
  assert.deepEqual(missing, ["아침고요가족동물원", "서울숲 사슴방사장"]);
  assert.deepEqual(find("").found, []);
});
