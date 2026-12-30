import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";

function request(
  week: string,
  count: number,
  entries: unknown[] = [],
  hour = 0,
) {
  const output = execFileSync(
    process.execPath,
    [
      "--conditions=react-server",
      "--import",
      "tsx",
      "tests/fixtures/server-process.mjs",
    ],
    {
      input: JSON.stringify({ week, count, entries, hour }),
      encoding: "utf8",
      maxBuffer: 4 * 1024 * 1024,
    },
  );
  return JSON.parse(output);
}

test("새 프로세스가 앞 주와 나중에 도착한 답을 복원하고 같은 날의 화장실 조회를 공유한다", () => {
  const first = request("2027-01-03", 13);
  assert.equal(first.weeks["2027-01-03"], 13);
  assert.deepEqual(first.calls.sort(), ["a", "b"]);
  assert.deepEqual(first.checked.statuses, ["latest"]);
  assert.equal(first.checked.rooms.length, 1);
  assert.equal(first.checked.rooms[0].kind, "men");
  assert.equal(first.checked.rooms[0].date, "2026-01-01");
  const complete = request("2027-01-03", 14, first.entries, 1);
  assert.equal(complete.weeks["2027-01-03"], 14);
  assert.deepEqual(complete.calls, []);
  assert.deepEqual(complete.checked, first.checked);
  const next = request("2027-01-10", 13, complete.entries);
  assert.deepEqual(next.calls.sort(), ["a", "b"]);
  assert.deepEqual(next.weeks, {
    "2026-12-20": 13,
    "2026-12-27": 14,
    "2027-01-03": 14,
    "2027-01-10": 13,
  });
});
