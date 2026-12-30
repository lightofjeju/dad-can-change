import test from "node:test";
import assert from "node:assert/strict";
import { calendar } from "../lib/calendar";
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
