import test from "node:test";
import assert from "node:assert/strict";
import { JSDOM } from "jsdom";
import { useContext } from "react";
import { Context, Shell, type Entry } from "../app/Shell";
import { nextSaturday, outing } from "../lib/calendar";

const { window } = new JSDOM("<html lang='ko'><body></body></html>", {
  url: "http://localhost:3417/",
});
Object.assign(globalThis, { window, document: window.document });
Object.defineProperty(globalThis, "localStorage", {
  value: window.localStorage,
});
window.HTMLDialogElement.prototype.showModal = function () {
  this.open = true;
};
window.HTMLDialogElement.prototype.close = function () {
  this.open = false;
};
window.HTMLElement.prototype.scrollTo = () => {};
const { cleanup, render, fireEvent, act } =
  await import("@testing-library/react");
const entries: Entry[] = [
  {
    name: "서울숲",
    aliases: [],
    kind: "men",
    region: "서울",
    slug: "",
    week: "",
  },
  {
    name: "경주월드",
    aliases: [],
    kind: "women",
    region: "경주",
    slug: "",
    week: "",
  },
];
function Save() {
  const { save } = useContext(Context);
  return <button onClick={() => save("서울숲", "women")}>담기</button>;
}
function screen() {
  return render(
    <Shell entries={entries} questions={[]} regions={[]}>
      <main>
        <Save />
      </main>
    </Shell>,
  );
}
test.afterEach(() => {
  cleanup();
  localStorage.clear();
});
test("이름만 담은 예전 목록을 한 번만 이관하고 이번 주말에서 뺀다", (t) => {
  t.mock.method(globalThis, "fetch", async () =>
    Response.json({ kind: "men" }),
  );
  localStorage.setItem(
    "weekend",
    JSON.stringify(["서울숲", "서울숲", "없는 장소"]),
  );
  const ui = screen();
  assert.deepEqual(JSON.parse(localStorage.getItem("weekend")!), [
    { name: "서울숲", kind: "men", date: nextSaturday() },
    "없는 장소",
  ]);
  fireEvent.click(ui.getByRole("button", { name: /이번 주말 1/ }));
  fireEvent.click(ui.getByRole("button", { name: "서울숲 빼기" }));
  assert.deepEqual(JSON.parse(localStorage.getItem("weekend")!), ["없는 장소"]);
});
test("담을 때 화면의 상태를 저장하고 조회가 안 되면 자료를 받은 날을 밝힌다", async (t) => {
  t.mock.method(globalThis, "fetch", async () => {
    throw new Error("offline");
  });
  const ui = screen();
  fireEvent.click(ui.getByRole("button", { name: "담기" }));
  assert.deepEqual(JSON.parse(localStorage.getItem("weekend")!), [
    {
      name: "서울숲",
      kind: "women",
      date: nextSaturday(outing(new Date()).start),
    },
  ]);
  fireEvent.click(ui.getByRole("button", { name: /이번 주말 1/ }));
  await ui.findByText(/2026-12-31에 받은 자료/);
  assert.ok(ui.getByText(/담은 뒤 기록이 바뀐 곳/));
});
test("지난 주말은 별도로 두고 목록을 열 때마다 담은 상태와 다시 비교한다", async (t) => {
  let kind = "women";
  const requests: string[] = [];
  t.mock.method(globalThis, "fetch", async (url: string) => {
    requests.push(decodeURIComponent(url));
    return Response.json({ kind, saved: false, date: "2023-12-20" });
  });
  const records = [
    { name: "서울숲", kind: "men", date: nextSaturday() },
    { name: "서울숲", kind: "men", date: "2020-01-04" },
  ];
  localStorage.setItem("weekend", JSON.stringify(records));
  const ui = screen();
  const open = ui.getByRole("button", { name: /이번 주말 1/ });
  fireEvent.click(open);
  await ui.findAllByText(/담은 뒤 기록이 바뀐 곳/);
  assert.deepEqual(requests, ["/api/weekend/서울숲"]);
  assert.ok(ui.getByRole("heading", { name: "지난 주말" }));
  assert.deepEqual(JSON.parse(localStorage.getItem("weekend")!), records);
  fireEvent.click(ui.getByRole("button", { name: "서울숲 빼기" }));
  assert.deepEqual(
    JSON.parse(localStorage.getItem("weekend")!),
    records.slice(1),
  );
  fireEvent.click(ui.getByRole("button", { name: "닫기" }));
  kind = "men";
  fireEvent.click(open);
  await ui.findByText(/오늘 조회했어요/);
  assert.match(
    ui.container.textContent!,
    /2023년 기록 · 기준일 2023-12-20 · 오늘 조회했어요/,
  );
  assert.equal(ui.queryByText(/담은 뒤 기록이 바뀐 곳/), null);
  assert.equal(requests.length, 2);
});
test("이전 버전에서 다음 토요일로 저장한 장소를 과거로 분류하지 않는다", (t) => {
  t.mock.timers.enable({
    apis: ["Date"],
    now: Date.parse("2027-01-02T00:00:00Z"),
  });
  t.mock.method(globalThis, "fetch", async () =>
    Response.json({ kind: "men" }),
  );
  const records = [{ name: "서울숲", kind: "men", date: "2027-01-09" }];
  localStorage.setItem("weekend", JSON.stringify(records));
  const ui = screen();
  fireEvent.click(ui.getByRole("button", { name: /이번 주말 0/ }));
  assert.ok(!ui.queryByRole("heading", { name: "지난 주말" }));
  assert.match(
    ui.getByRole("dialog").textContent!,
    /앞으로 갈 곳.*서울숲.*2027-01-09/,
  );
  assert.deepEqual(JSON.parse(localStorage.getItem("weekend")!), records);
});
test("금요일에 담은 장소를 주말에 바로 열고 월요일 자정에 지난 주말로 옮긴다", (t) => {
  t.mock.timers.enable({
    apis: ["Date", "setTimeout"],
    now: Date.parse("2027-01-01T14:59:59Z"),
  });
  t.mock.method(globalThis, "fetch", async () =>
    Response.json({ kind: "women" }),
  );
  let ui = screen();
  fireEvent.click(ui.getByRole("button", { name: "담기" }));
  ui.unmount();
  for (const day of ["2027-01-01T15:00:00Z", "2027-01-03T14:59:59Z"]) {
    t.mock.timers.setTime(Date.parse(day));
    ui = screen();
    assert.equal(
      ui.getByRole("link", { name: "서울숲" }).getAttribute("href"),
      "/p/" + encodeURIComponent("서울숲") + "#result",
    );
    assert.ok(ui.getByRole("button", { name: /이번 주말 1/ }));
    if (day.startsWith("2027-01-01")) ui.unmount();
  }
  act(() => t.mock.timers.tick(1000));
  assert.ok(!ui.queryByRole("link", { name: "서울숲" }));
  fireEvent.click(ui.getByRole("button", { name: /이번 주말 0/ }));
  assert.ok(ui.getByRole("heading", { name: "지난 주말" }));
  assert.match(ui.getByRole("dialog").textContent!, /서울숲.*2027-01-02/);
});
test("일요일 저녁에 담으면 달력처럼 다음 주말로 잡고 담은 표시를 남긴다", (t) => {
  t.mock.timers.enable({
    apis: ["Date"],
    now: Date.parse("2027-01-03T10:00:00Z"),
  });
  t.mock.method(globalThis, "fetch", async () =>
    Response.json({ kind: "women" }),
  );
  const ui = screen();
  fireEvent.click(ui.getByRole("button", { name: "담기" }));
  assert.equal(
    JSON.parse(localStorage.getItem("weekend")!)[0].date,
    "2027-01-09",
  );
  assert.ok(ui.getByRole("button", { name: /이번 주말 0/ }));
  fireEvent.click(ui.getByRole("button", { name: "담기" }));
  assert.deepEqual(JSON.parse(localStorage.getItem("weekend")!), []);
});
