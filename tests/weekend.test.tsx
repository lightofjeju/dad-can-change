import test from "node:test";
import assert from "node:assert/strict";
import { JSDOM } from "jsdom";
import { useContext } from "react";
import { Context, Shell, type Entry } from "../app/Shell";
import { nextSaturday } from "../lib/calendar";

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
const { cleanup, render, fireEvent } = await import("@testing-library/react");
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
    { name: "서울숲", kind: "women", date: nextSaturday() },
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
  await ui.findByText(/오늘 조회했고, 기록 기준일은/);
  assert.match(
    ui.container.textContent!,
    /오늘 조회했고, 기록 기준일은 2023-12-20이에요/,
  );
  assert.equal(ui.queryByText(/담은 뒤 기록이 바뀐 곳/), null);
  assert.equal(requests.length, 2);
});
