import test from "node:test";
import assert from "node:assert/strict";
import { calendar, nextSaturday } from "../lib/calendar";
import { places } from "../lib/catalog";
test("한국 시간 다음 토요일 오전 10시, 줄 접기와 장소 정보", () => {
  const p = places[0],
    r = p.rooms[0];
  const file = calendar(p.name, r, new Date("2027-01-01T15:00:00Z"));
  assert.match(file, /DTSTART:20270109T010000Z/);
  assert.ok(file.split("\r\n").every((l) => Buffer.byteLength(l) <= 75));
  assert.ok(file.replace(/\r\n /g, "").includes(r.name));
  assert.ok(file.includes(r.date));
});
test("저장한 주말과 달력은 한국 시간 금요일 자정에서 함께 바뀐다", () => {
  const p = places[0];
  for (const [time, expected] of [
    ["2027-01-01T14:59:59Z", "2027-01-02"],
    ["2027-01-01T15:00:00Z", "2027-01-09"],
    ["2027-01-02T15:00:00Z", "2027-01-09"],
  ]) {
    const now = new Date(time);
    assert.equal(nextSaturday(now), expected);
    assert.ok(
      calendar(p.name, p.rooms[0], now).includes(
        "DTSTART:" + expected.replaceAll("-", "") + "T010000Z",
      ),
    );
  }
});
