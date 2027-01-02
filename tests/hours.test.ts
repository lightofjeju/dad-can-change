import test from "node:test";
import assert from "node:assert/strict";
import {
  hours,
  isOpen,
  koreaNow,
  readVisit,
  visitHash,
  visitText,
  weekendText,
  timeText,
} from "../lib/hours";
const sat = "2027-01-02",
  sun = "2027-01-03",
  mon = "2027-01-04";
const read = (d: string, date = sat, h = "정시") => hours({ h, d }, date);
test("두 칸의 개방 구분과 시각을 함께 읽는다", () => {
  for (const [h, d] of [
    ["상시", ""],
    ["", "24시간"],
    ["정시", "00:00~24:00"],
    ["", "연중무휴"],
  ])
    assert.deepEqual(read(d, sat, h), [[0, 1440]]);
  for (const d of [
    "09;00-18:00",
    "09시~18시",
    "9시간(09:00~18:00)",
    "09~18",
    "09:00∼18:00",
    "연중무휴 09:00–18:00",
  ])
    assert.deepEqual(read(d), [[540, 1080]], d);
  assert.deepEqual(read("6시30분~23시"), [[390, 1380]]);
  for (const d of [
    "정시",
    "9시간",
    "근무시간",
    "운영시간 내",
    "-",
    "",
    "19:00-18:00",
    "00:00~00:00",
    "09:00~110:00",
  ])
    assert.equal(read(d), null, d);
  assert.equal(read("09:00~18:00", sat, "불규칙"), null);
  assert.deepEqual(read("-", sat, "미개방"), []);
  assert.deepEqual(read("월~금 09시~18시", mon, "미개방"), [[540, 1080]]);
  // 월요일에만 여는지 월요일에 쉬는지 가릴 수 없다.
  for (const date of [sat, sun, mon])
    assert.equal(read("09:00~22:00(월요일)", date, "미개방"), null);
});
test("요일별 개방, 정기 휴관과 주차, 공휴일 예외", () => {
  for (const d of [
    "평일",
    "월~금",
    "09:00~18:00(평일)",
    "정시(09:00~18:00), 주말 및 공휴일 미개방",
    "(평일)06:00~21:00 (일요일)09:00~17:00",
    "평일 09:00~18:00 공휴일 08:00~17:00",
  ])
    assert.deepEqual(read(d), [], d);
  const separate = "(월~금)09:00-21:00+(토) 09:00-18:00+(일) 09:00-17:00";
  assert.deepEqual(read(separate), [[540, 1080]]);
  assert.deepEqual(read(separate, sun), [[540, 1020]]);
  assert.deepEqual(read("(평일, 토요일)  10:00~17:30", sun), []);
  assert.deepEqual(read("(평일, 주말)10:00~22:00"), [[600, 1320]]);
  assert.deepEqual(read("화, 금(09:00-22:00) + 수, 목, 토(09:00-18:00)"), [
    [540, 1080],
  ]);
  assert.deepEqual(read("10시~17시(월요일 휴관)", mon), []);
  assert.deepEqual(read("09:00~22:00 매주 금요일 휴관", "2027-01-01"), []);
  const partial = "정시(07:00~22:00), 매월 1,3주차 월요일 및 법정공휴일 미개방";
  assert.equal(read(partial, mon), null);
  assert.deepEqual(read(partial), [[420, 1320]]);
  assert.deepEqual(read(partial, sun), [[420, 1320]]);
  const holiday =
    "09:00~18:00+휴원일 미개방(매주 월요일, 1월1일, 설날 및 추석 당일)";
  assert.deepEqual(read(holiday, mon), []);
  assert.deepEqual(read(holiday, sun), [[540, 1080]]);
  assert.deepEqual(read("주말 미개방"), []);
  assert.equal(read("평일", mon), null);
  assert.deepEqual(read("토요일 09:00~16:00 일요일 10:00~17:00", sun), [
    [600, 1020],
  ]);
  assert.deepEqual(read("(화~토)09:00~21:00+(일)09:00~18:00", mon), []);
  assert.deepEqual(read("(화~일)09:00-18:00", sun), [[540, 1080]]);
  assert.deepEqual(read("09:00~18:00 (12:00~13:00 제외)"), [
    [540, 720],
    [780, 1080],
  ]);
});
test("달 범위와 자정 경계는 한국 날짜로 고른다", () => {
  const seasons = "하절기(3~10월) 09:00~18:00, 동절기(11.~2월) 09:00~17:00";
  assert.deepEqual(read(seasons), [[540, 1020]]);
  assert.deepEqual(read(seasons, "2027-03-01"), [[540, 1080]]);
  assert.deepEqual(read("하절기(3~10월) : 9~18시,동절기(11~2월) : 9~17시"), [
    [540, 1020],
  ]);
  assert.deepEqual(read("(평시)10:00-18:00+(동절기)10:00-17:00"), [
    [600, 1020],
  ]);
  assert.deepEqual(
    read(
      "(동절기) 08:00~22:00/ (하절기) 07:00~22:00 매주 금요일 휴관",
      "2027-07-03",
    ),
    [[420, 1320]],
  );
  for (const d of ["05:00~25:00", "05:00~익일01:00", "05:00~01:00"])
    assert.deepEqual(read(d), [
      [0, 60],
      [300, 1440],
    ]);
  const d = "(평일)05:30-익일01:00+(주말)05:30~24:00";
  assert.equal(isOpen(read(d), 59), true);
  assert.equal(isOpen(read(d), 60), false);
  assert.equal(isOpen(read(d, sun), 0), false);
  assert.deepEqual(read("05:00-24:50"), [
    [0, 50],
    [300, 1440],
  ]);
  assert.deepEqual(koreaNow(new Date("2027-01-01T15:05:00Z")), {
    date: sat,
    day: 6,
    minute: 5,
  });
});
test("고른 날짜와 시각을 주소로 넘기고 잘못된 값은 버린다", () => {
  const at = { date: sat, minute: 1380 };
  assert.equal(visitHash(at), "#result-2027-01-02-1380");
  assert.deepEqual(readVisit(visitHash(at)), at);
  const mom = { ...at, mom: true as const };
  assert.equal(visitHash(mom), "#result-2027-01-02-1380-mom");
  assert.deepEqual(readVisit(visitHash(mom)), mom);
  assert.equal(visitText(at), "토요일 밤 11시");
  for (const hash of [
    "",
    visitHash(),
    "#result-2027-13-02-600",
    "#result-2027-01-02-1440",
  ])
    assert.equal(readVisit(hash), undefined, hash);
});
test("주말 요약과 시각 읽기", () => {
  assert.equal(weekendText({ h: "상시" }, sat), "토·일 하루 종일");
  assert.equal(
    weekendText({ d: "평일 09:00~18:00" }, sat),
    "토·일에 연다는 기록이 없어요",
  );
  assert.equal(weekendText({}, sat), "여는 시간을 알 수 없어요");
  assert.equal(weekendText({ d: "09~18" }, sat), "토·일 09:00~18:00");
  assert.deepEqual([600, 720, 850, 1080, 1260].map(timeText), [
    "오전 10시",
    "낮 12시",
    "오후 2시 10분",
    "저녁 6시",
    "밤 9시",
  ]);
});
