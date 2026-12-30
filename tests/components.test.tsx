import test from "node:test";
import assert from "node:assert/strict";
import { JSDOM } from "jsdom";
import { places, alternatives, references, saved } from "../lib/catalog";
import { classify } from "../lib/core";
import { Shell } from "../app/Shell";
import { Visit } from "../app/Visit";

const { window: w } = new JSDOM("<html lang='ko'><body></body></html>", {
  url: "http://localhost:3417/",
});
Object.assign(globalThis, {
  window: w,
  document: w.document,
  HTMLElement: w.HTMLElement,
  innerHeight: 844,
  location: w.location,
  requestAnimationFrame: (fn: () => void) => fn(),
});
Object.defineProperty(globalThis, "localStorage", { value: w.localStorage });
w.HTMLDialogElement.prototype.showModal = function () {
  this.open = true;
};
w.HTMLDialogElement.prototype.close = function () {
  this.open = false;
};
w.HTMLElement.prototype.scrollTo = () => {};
w.HTMLElement.prototype.setPointerCapture = () => {};
const { render, fireEvent, cleanup } = await import("@testing-library/react");
test.afterEach(() => {
  cleanup();
  w.localStorage.clear();
});
function screen(name: string) {
  const place = places.find((p) => p.name === name)!;
  const q = references(place, saved)[0];
  return render(
    <Shell
      entries={[
        {
          name,
          region: place.region,
          aliases: [],
          kind: classify(place.rooms),
          slug: q.slug,
          week: q.week,
        },
      ]}
      regions={[place.region]}
      questions={[q]}
    >
      <Visit place={place} referral={q} other={alternatives(place).slice(0, 3)}>
        <p>자료</p>
      </Visit>
    </Shell>,
  );
}
test("한 손으로 문 밀기, 팔 변경, 저장과 복원", () => {
  let ui = screen("서울숲");
  const door = ui.getByRole("button", { name: /밀어서/ });
  fireEvent.pointerDown(door, { clientX: 35, pointerId: 1 });
  fireEvent.pointerMove(door, { clientX: 90, pointerId: 1 });
  fireEvent.pointerUp(door, { clientX: 120, pointerId: 1 });
  assert.equal(door.getAttribute("aria-expanded"), "true");
  assert.ok(ui.getByText("서울숲 방문자센터 화장실"));
  fireEvent.click(ui.getByRole("button", { name: "오른팔" }));
  fireEvent.click(ui.getByRole("button", { name: "이번 주말에 담기" }));
  ui.unmount();
  ui = screen("서울숲");
  assert.equal(
    ui.container.firstElementChild?.getAttribute("data-arm"),
    "right",
  );
  fireEvent.click(ui.getByRole("button", { name: /이번 주말 1/ }));
  fireEvent.click(ui.getByRole("button", { name: "빼기" }));
  assert.equal(localStorage.getItem("weekend"), "[]");
});
test("여자화장실만 기록된 장소의 대안, 전화, 복사, 공유", async () => {
  let clipboard = "";
  Object.defineProperty(navigator, "clipboard", {
    value: {
      writeText: async (s: string) => {
        clipboard = s;
      },
    },
    configurable: true,
  });
  const ui = screen("경주월드");
  fireEvent.click(ui.getByRole("button", { name: /밀어서/ }));
  assert.ok(
    ui.container
      .querySelector(".alternative")
      ?.textContent?.includes("남자화장실"),
  );
  assert.ok(ui.container.querySelector('a[href^="tel:"]'));
  assert.ok(ui.container.querySelector('a[href^="https://map.naver.com"]'));
  fireEvent.click(ui.getByRole("button", { name: /문구 복사/ }));
  await ui.findByText(/문구를 복사했어요/);
  assert.match(clipboard, /설치/);
  fireEvent.click(ui.getByRole("button", { name: "공유" }));
  await ui.findByText(/주소를 복사했어요/);
  assert.match(clipboard, /\/p\//);
});
test("설치 기록도 대안도 없을 때 유아휴게실 검색", () => {
  const ui = screen("1100고지");
  fireEvent.click(ui.getByRole("button", { name: /밀어서/ }));
  assert.ok(ui.getByRole("link", { name: /유아휴게실/ }));
});
