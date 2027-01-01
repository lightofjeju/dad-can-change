import test from "node:test";
import assert from "node:assert/strict";
import { calendar, nextSaturday } from "../lib/calendar";
import { places } from "../lib/catalog";
test("한국 시간 토요일 자정에 받으면 당일 오전 10시, 줄 접기와 장소 정보", () => {
  const p = places[0],
    r = p.rooms[0];
  const file = calendar(p.name, r, new Date("2027-01-01T15:00:00Z"));
  assert.match(file, /DTSTART:20270102T010000Z/);
  assert.ok(file.split("\r\n").every((l) => Buffer.byteLength(l) <= 75));
  assert.ok(file.replace(/\r\n /g, "").includes(r.name));
  assert.ok(file.includes(r.date));
  const timed = calendar(
    p.name,
    { ...r, h: "정시", d: "09:00~17:00" },
    new Date("2027-01-01T15:00:00Z"),
  );
  assert.match(timed.replace(/\r\n /g, ""), /토·일 09:00~17:00/);
});
test("목록은 월요일에 바뀌고 일정은 한국 시간으로 남은 주말에 잡힌다", () => {
  const p = places[0];
  for (const [time, expected, start] of [
    ["2027-01-01T14:59:59Z", "2027-01-02", "20270102T010000Z"],
    ["2027-01-01T15:00:00Z", "2027-01-02", "20270102T010000Z"],
    ["2027-01-02T01:00:00Z", "2027-01-02", "20270102T020000Z"],
    ["2027-01-02T07:59:59Z", "2027-01-02", "20270102T080000Z"],
    ["2027-01-02T08:00:00Z", "2027-01-02", "20270103T010000Z"],
    ["2027-01-02T15:00:00Z", "2027-01-02", "20270103T010000Z"],
    ["2027-01-03T03:15:00Z", "2027-01-02", "20270103T040000Z"],
    ["2027-01-03T14:59:59Z", "2027-01-02", "20270109T010000Z"],
    ["2027-01-03T15:00:00Z", "2027-01-09", "20270109T010000Z"],
    ["2026-12-31T14:59:59Z", "2027-01-02", "20270102T010000Z"],
  ]) {
    const now = new Date(time);
    assert.equal(nextSaturday(now), expected);
    const file = calendar(p.name, p.rooms[0], now);
    assert.ok(file.includes("DTSTART:" + start), time);
    const instant = (key: string) =>
      Date.parse(
        file
          .split(key + ":")[1]
          .slice(0, 16)
          .replace(/(....)(..)(..)T(..)(..)(..)Z/, "$1-$2-$3T$4:$5:$6Z"),
      );
    assert.ok(instant("DTSTART") > +now);
    assert.equal(instant("DTEND") - instant("DTSTART"), 7200000);
  }
});
test("달력에는 전날 저녁 8시 알림과 장소 주소가 들어가고, 이미 지났으면 알림을 뺀다", () => {
  const p = places[0];
  const file = (time: string) =>
    calendar(
      p.name,
      p.rooms[0],
      new Date(time),
      "https://example.com/p/a",
    ).replace(/\r\n /g, "");
  const friday = file("2027-01-01T10:59:59Z");
  assert.ok(friday.includes("TRIGGER;VALUE=DATE-TIME:20270101T110000Z"));
  assert.ok(friday.includes("URL:https://example.com/p/a"));
  assert.doesNotMatch(file("2027-01-01T11:00:00Z"), /VALARM/);
  assert.doesNotMatch(file("2027-01-02T01:00:00Z"), /VALARM/);
});
