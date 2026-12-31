import test from "node:test";
import assert from "node:assert/strict";
import { readAnswer } from "../lib/own";
import { places } from "../lib/catalog";
import { primary } from "../lib/core";
import nationwide from "../data/facilities.json";

const index = {
  towns: [
    "경기도 성남시",
    "강원특별자치도 속초시",
    "강원특별자치도 강릉시",
    "경기도 하남시",
    "제주특별자치도 제주시",
    "부산광역시 기장군",
    "서울특별시 광진구",
    "서울특별시 성동구",
    "경기도 고양시",
    "제주특별자치도 서귀포시",
    "대전광역시 중구",
    "강원특별자치도 고성군",
    "강원특별자치도 평창군",
    "강원특별자치도 춘천시",
    "강원특별자치도 삼척시",
    "강원특별자치도 동해시",
    "경기도 수원시",
    "경기도 용인시",
    "경기도 의왕시",
  ],
  dates: ["2026-12-29"],
  locals: { 조천: [4], 안덕: [9] },
  rows: [
    ["중앙공원", 0, 0, "unknown"],
    ["중앙공원", 1, 0, "women"],
    ["별빛정원", 2, 0, "none"],
    ["영랑호", 1, 0, "men"],
    ["오죽헌주유소", 2, 0, "men"],
    ["일산호수공원가로수길", 8, 0, "men"],
    ["다대포해수욕장역", 5, 0, "men"],
  ],
};
const doors = places.map((p) => {
  const r = primary(p.rooms, p.name);
  return {
    ...p,
    room: r.name,
    date: r.date,
    kind: r.kind,
    slug: "q",
    week: "2026-12-27",
  };
});
const names = (s: string) => readAnswer(s, [], index).map((d) => d.name);
test("전국 시설명으로 찾은 남자화장실의 원자료 이름을 전달한다", () => {
  for (const name of [
    "인천대공원",
    "삼성현역사문화공원",
    "솔향수목원",
    "기흥호수공원",
    "진양호공원",
    "공현진항",
  ]) {
    const [d] = readAnswer("1. " + name, doors, nationwide);
    assert.equal(d.kind, "men", name);
    assert.ok(d.room.startsWith(name + "("), d.room);
  }
});
test("상황별 조언과 준비물을 장소로 나누지 않는다", () => {
  assert.deepEqual(
    names(
      "**여수는 해양 체험과 놀이시설, 순천은 자연과 동물 체험** 위주예요.\n### 상황별로 고른다면\n- **비용 부담 없이** — 공원\n- **부모도 여유롭게** — 카페\n### 갈 때 챙길 것\n- 유모차와 아기띠 둘 다 챙기기\n- 바닷바람에 대비해 겉옷과 담요 준비하기\n- 식당은 아기의자와 주차장 유무 확인하기\n- 아기가 피곤해하면 협재와 금능 중 한 곳만 들르기",
    ),
    [],
  );
});
test("강조한 추천 문장에서 조사와 부사를 뺀다", () => {
  assert.deepEqual(
    names(
      "**개인적으로는 한림공원과 금능해수욕장을 가장 추천해요.**\n**서울식물원이나 국립중앙박물관**을 추천해요.",
    ),
    ["한림공원", "금능해수욕장", "서울식물원", "국립중앙박물관"],
  );
});
test("주 일정표와 대안 목록은 읽고 식사와 휴식은 건너뛴다", () => {
  const s =
    "### 하루 코스\n| 시간 | 장소 | 즐길 거리 |\n|10:00|협재해수욕장|산책|\n|11:00|협재 근처 점심|밥|\n|12:00|낮잠 및 휴식|숙소|\n|15:00|신창풍차해안도로|바다|\n|16:00|마을 근처 카페|커피|\n|18:00|저녁 식사|밥|\n### 비가 오면\n1. 새싹나라";
  assert.deepEqual(names(s), ["협재해수욕장", "신창풍차해안도로", "새싹나라"]);
  assert.deepEqual(names(table(["새별농장"]) + "\n" + s), [
    "새별농장",
    "협재해수욕장",
    "신창풍차해안도로",
    "새싹나라",
  ]);
  assert.deepEqual(names("1. 새별농장\n" + s), [
    "새별농장",
    "협재해수욕장",
    "신창풍차해안도로",
    "새싹나라",
  ]);
  assert.deepEqual(names("1. 바다나라 체험관\n2. 바다나라 박물관"), [
    "바다나라 체험관",
    "바다나라 박물관",
  ]);
});
test("장소 앞뒤의 도시를 소제목보다 우선하고 순서가 달라도 한 번만 센다", () => {
  const result = readAnswer(
    "## 여수\n- 아쿠아플라넷 여수\n- 아르떼뮤지엄 여수\n## 순천\n- 여수 아쿠아플라넷\n- 아르떼뮤지엄 여수\n- 아르떼뮤지엄 순천",
    [],
    nationwide,
  );
  assert.deepEqual(
    result.map((d) => [d.name, d.region.split(" ").at(-1)]),
    [
      ["아쿠아플라넷 여수", "여수시"],
      ["아르떼뮤지엄 여수", "여수시"],
      ["아르떼뮤지엄 순천", "순천시"],
    ],
  );
});
test("표 뒤 요약에서는 지역이 빠져도 문을 한 번만 세운다", () => {
  const result = readAnswer(
    "| 장소 | 지역 |\n|---|---|\n| 달빛정원 | 속초 |\n| 새봄랜드 테마파크 | 성남 |\n**새봄랜드, 달빛정원**",
    [],
    index,
  );
  assert.deepEqual(
    result.map((d) => d.name),
    ["달빛정원", "새봄랜드 테마파크"],
  );
});
test("한 문장에 있는 도시 이름은 다른 장소에 붙이지 않는다", () => {
  const result = readAnswer(
    "아이와 가기 좋은 곳은 서울숲, 전주 한옥마을, 에버랜드예요.",
    doors,
    nationwide,
  );
  assert.deepEqual(
    result.map((d) => [d.name, d.kind]),
    [
      ["서울숲", "men"],
      ["전주 한옥마을", "women"],
      ["에버랜드", "missing"],
    ],
  );
  assert.equal(result[2].region, "");
});
test("다른 도시의 동명 시설과 옆 시설을 구별한다", () => {
  const read = (s: string) => readAnswer(s, doors, nationwide);
  assert.equal(read("- 어린이대공원")[0].kind, "missing");
  assert.equal(
    read("부산에서 아이와 가기 좋은 곳\n- 어린이대공원")[0].region,
    "부산광역시 부산진구",
  );
  assert.equal(read("- 부산어린이대공원")[0].region, "부산광역시 부산진구");
  assert.equal(read("- 속초 별빛공원\n- 성남 별빛공원").length, 2);
  assert.deepEqual(
    read("|장소|지역|\n|---|---|\n|중앙공원|속초|\n|중앙공원|성남|").map(
      (d) => d.region,
    ),
    ["강원특별자치도 속초시", "경기도 성남시"],
  );
  for (const d of read(
    "- 오죽헌주유소\n- 다대포해수욕장역\n- 일산호수공원 가로수길\n- 영랑호수 윗길\n- 서울숲 옆 카페",
  ))
    assert.equal(d.slug, undefined);
});
test("목록의 설명, 시간대, 음식, 소제목과 요약을 걸러 낸다", () => {
  assert.deepEqual(
    names(
      "**가족 인원과 여행 시기, 출발 지역**을 알려주세요.\n- 공룡과 로봇에 관심이 많다면 과학관\n- **준비물**: 물과 간식\n- **점심**: 김밥\n- **비 오는 날**\n- **기저귀 교환대가 있고, 주차장이 넓은 곳**\n- 10:30 달빛정원\n- **하늘농장** (평창) - **먹이 주기** 체험\n- **실내 놀이터**\n- 유모차 이동 편리\n- 주차장 넓음\n- **해솔랜드**\n- 해솔랜드 테마파크",
    ),
    ["달빛정원", "하늘농장", "해솔랜드 테마파크"],
  );
});
// 원문에서 직접 센 추천 목록. 식사 예시만 나온 곳은 제외한다.
const answers = [
  "아쿠아플라넷 제주,에코랜드 테마파크,스누피가든,뽀로로앤타요 테마파크,제주양떼목장,헬로키티아일랜드,함덕해수욕장,제주항공우주박물관,휴애리 자연생활공원,한림공원",
  "고양어린이박물관,아쿠아플라넷 일산,경기도어린이박물관,현대 모터스튜디오 고양,스타필드 하남",
  "롯데월드 어드벤처 부산,국립부산과학관,해운대 씨라이프 아쿠아리움,부산어린이대공원,부산현대미술관,다대포해수욕장,송도해상케이블카",
  "국립중앙과학관,대전어린이회관,대전 아쿠아리움,대전신세계 넥스페리움,대전시립박물관,대전교통문화연수원,대전곤충생태관",
  "경포해변,아르떼뮤지엄 강릉,오죽헌,안목해변 커피거리,설악산 케이블카,속초아이 대관람차,영랑호,고성 아야진해변,대관령 양떼목장,삼양라운드힐,월정사 전나무숲길,발왕산 관광케이블카,레고랜드 코리아,강촌레일파크,소양강 스카이워크,삼악산 호수케이블카,삼척 해상케이블카,장호항,환선굴,동해 무릉계곡,추암 촛대바위",
  "광교호수공원,일산호수공원,율동공원,물향기수목원,미사경정공원,세미원,안양예술공원,서울대공원,경기도어린이박물관,고양어린이박물관,경기북부어린이박물관,국립과천과학관,국립농업박물관,현대어린이책미술관,철도박물관,해우재",
].map((x) => x.split(","));
const table = (rows: string[]) =>
  "| 추천 장소 | 특징 |\n|---|---|\n" +
  rows.map((n, i) => "| " + (i + 1) + ". " + n + " | 산책 |").join("\n");
const snippets = [
  table(answers[0]) +
    "\n### 상황별로 고른다면\n- **비 오는 날** — 아쿠아플라넷\n**에코랜드, 휴애리**",
  "**실내 체험 공간**을 추천해요.\n" +
    table(answers[1].map((n) => "**" + n + "**")),
  "**기장 오시리아 일대**\n" +
    table(answers[2]) +
    "\n### 추천 하루 코스\n- 오전 을숙도 생태공원\n- 오후 3시 해변열차",
  "**국립중앙과학관과 대전어린이회관** 추천해요.\n" +
    table(answers[3]) +
    "\n- 공룡을 좋아한다면 국립중앙과학관",
  "**강릉·속초·평창**\n### 1. 강릉 — 여행지\n" +
    answers[4]
      .map((n, i) => (i < 12 ? "- **" + n + "** — 바다 산책" : "- " + n))
      .join("\n") +
    "\n- 먹거리 — 닭갈비, 막국수\n- **1일 차** — 강릉 중앙시장 → 귀가",
  table(answers[5].slice(0, 8)) +
    "\n## 박물관\n" +
    table(answers[5].slice(8)) +
    "\n## 나들이 코스\n- **수원** — 국립농업박물관 → 서호공원",
];
snippets.forEach((s, i) =>
  test("g" + (i + 1) + " 추천 순서와 수", () =>
    assert.deepEqual(names(s), answers[i]),
  ),
);
test("지역 힌트가 없으면 동명 시설을 고르지 않는다", () => {
  const parse = (s: string) => readAnswer(s, doors, index)[0];
  assert.equal(parse("- 중앙공원").kind, "missing");
  assert.equal(parse("성남에서 아이와\n- 중앙공원").kind, "unknown");
  assert.equal(parse("### 속초\n1) 중앙공원").kind, "women");
  assert.equal(
    parse("| 지역 | 장소 |\n|---|---|\n| 속초 | 별빛정원 |").kind,
    "missing",
  );
  assert.equal(parse("- 별빛정원 (강릉)").kind, "none");
  assert.equal(parse("- 영랑호").kind, "men");
  assert.equal(parse("- 부산 어린이대공원").slug, undefined);
  assert.equal(parse("부산에서 추천해요\n- 어린이대공원").slug, undefined);
  assert.equal(parse("- 서울숲역").slug, undefined);
  assert.equal(parse("- 서울 숲").slug, "q");
  assert.equal(parse("- 성남 중앙공원").region, "경기도 성남시");
  assert.equal(
    parse("|장소|지역|\n|---|---|\n|새봄농장|조천|").region,
    "제주특별자치도 제주시",
  );
  for (const n of ["오죽헌", "일산호수공원", "다대포해수욕장"])
    assert.equal(readAnswer("- " + n, [], index)[0].kind, "missing");
});
test("목록 밖의 강조와 한 줄 설명, 중복, 일정", () => {
  assert.deepEqual(
    names(
      "먼저 **달빛정원**에 가세요.\n① 해솔테마파크: 야외 체험\n- 해솔테마파크 (예약 필수)\n2) 바다뮤지엄 - 전시\n- 비 오는 날\n- 점심: 칼국수\n- 13:00 중앙공원\n- 주차 가능",
    ),
    ["달빛정원", "해솔테마파크", "바다뮤지엄", "중앙공원"],
  );
});
test("시각을 앞에 적은 일정은 시설 이름까지만 읽는다", () => {
  assert.deepEqual(
    names(
      "### 1일 차\n- 11:30 점심 — 순두부\n- 13:00 속초해수욕장 모래놀이\n- 14:30 바다 보며 쉬기\n- 16:00 숙소 체크인 및 휴식\n- 17:00 경포해변 근처 숙소 체크인\n- 18:00 주문진 아들바위공원 산책\n- 19:00 귀가",
    ),
    ["속초해수욕장", "주문진 아들바위공원"],
  );
});
test("지역을 앞세운 문장과 대신·뒤에 갈 곳에서 장소만 남긴다", () => {
  assert.deepEqual(
    readAnswer(
      "**울산은 울산대공원, 창원은 용지호수공원**을 추천해요.\n- **서울상상나라 대신 가까운 키즈카페**\n- **광주 근교로 다녀오려면** 국립나주박물관\n- 황리단길 한복 대여 후 대릉원",
      [],
      nationwide as never,
    ).map((d) => d.name),
    ["울산대공원", "용지호수공원", "대릉원"],
  );
});
test("소제목과 지역별 표, 연속 강조, 시간표를 구별한다", () => {
  const text =
    "**속초**\n### 실내\n- **달빛정원**: 동물 먹이 주기\n- **새싹나라**와 **새벽동산**\n## 먹거리\n- 닭꼬치\n- 해물파전\n### 다음 여행지\n|순번|시·군·구|추천 명소|한 줄 평|\n|---|---|---|---|\n|1|성남|하늘나라|좋아요|\n|시간대|장소|\n|---|---|\n|오후|다른정원|";
  assert.deepEqual(
    readAnswer(text, [], index).map((d) => [d.name, d.region]),
    [
      ["달빛정원", "강원특별자치도 속초시"],
      ["새싹나라", "강원특별자치도 속초시"],
      ["새벽동산", "강원특별자치도 속초시"],
      ["하늘나라", "경기도 성남시"],
      ["다른정원", "강원특별자치도 속초시"],
    ],
  );
});
test("강조 부분 뒤에 다른 시설 이름이 이어지면 앞의 장소로 대조하지 않는다", () => {
  const result = readAnswer(
    "- **오죽헌**주유소\n- **다대포해수욕장**역\n- **일산호수공원** 가로수길\n- **서울숲**역 앞\n- **서울숲** (성동구)",
    doors,
    nationwide,
  );
  assert.deepEqual(
    result.filter((d) => d.slug).map((d) => d.name),
    ["서울숲"],
  );
  assert.equal(result.at(-1)?.name, "서울숲");
});
test("서울과 부산 지역 소제목 아래의 같은 이름은 별개다", () => {
  const result = readAnswer(
    "### 서울\n- 어린이대공원\n### 부산\n- 어린이대공원",
    doors,
    nationwide,
  );
  assert.deepEqual(
    result.map((d) => d.region),
    ["서울특별시 광진구", "부산광역시 부산진구"],
  );
});
test("비슷한 이름은 합치지 않고, 명시된 지역과 장소명은 분리한다", () => {
  const text =
    "**새싹랜드**와 **새싹랜드 호텔**\n- **별빛정원** (속초)\n- 강릉: 달빛하우스\n- 수원시 | 별나라공원\n- **가족 나들이 팁**\n- **사전 확인**\n- 입장료 무료";
  assert.deepEqual(
    readAnswer(text, [], index).map((d) => [d.name, d.region]),
    [
      ["새싹랜드", ""],
      ["새싹랜드 호텔", ""],
      ["별빛정원", "강원특별자치도 속초시"],
      ["달빛하우스", "강원특별자치도 강릉시"],
      ["별나라공원", "경기도 수원시"],
    ],
  );
});
test("짧은 공원 이름과 다른 시설의 위치 설명을 구별한다", () => {
  const result = readAnswer(
    "## 아이와 가기 좋은 실내 명소\n1. **초록나라** (성남)\n   - 장점: 무료 주차\n   - 추천 연령: 전 연령\n   - 가기 전 확인: 월요일 휴관\n2. 새별공원 – 산책하기 좋은 곳\n3. 나무놀이터: 유모차 대여 가능\n**한 줄 요약**",
    [],
    index,
  );
  assert.deepEqual(
    result.map((d) => d.name),
    ["초록나라", "새별공원", "나무놀이터"],
  );
});

test("'서울 근교'와 서울 소제목 아래의 경기도 장소도 기록을 찾는다", () => {
  const read = (s: string) =>
    readAnswer(s, doors, nationwide as never).map((d) => [d.name, d.kind]);
  assert.deepEqual(
    read(
      "서울 근교에서 아이와 가기 좋은 곳\n1. 국립과천과학관\n2. 서울대공원\n3. 두물머리",
    ).map(([n, k]) => [n, k === "missing"]),
    [
      ["국립과천과학관", false],
      ["서울대공원", false],
      ["두물머리", true],
    ],
  );
  assert.notEqual(read("### 서울\n- 서울대공원")[0][1], "missing");
});
test("같은 이름이 여러 곳이면 자료에 없는 곳과 구분한다", () => {
  const one = (s: string) => readAnswer(s, doors, nationwide as never)[0];
  assert.equal(one("- 중앙공원").several, true);
  assert.equal(one("- 스누피가든").several, false);
});
