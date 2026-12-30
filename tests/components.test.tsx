import test from "node:test";
import assert from "node:assert/strict";
import { renderToStaticMarkup } from "react-dom/server";
import Missing from "../app/not-found";
import ErrorPage from "../app/error";
import { JSDOM } from "jsdom";
import {
  places,
  evidence,
  nextPlace,
  alternatives,
  references,
  saved,
} from "../lib/catalog";
import { classify } from "../lib/core";
import { Shell } from "../app/Shell";
import { Hall, Memo } from "../app/Doors";
import { Visit, Start, Details } from "../app/Visit";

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
      <Visit
        place={place}
        referral={evidence(place, saved)}
        next={"/p/" + nextPlace(place, saved)?.name}
        other={alternatives(place).slice(0, 3)}
      >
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
test("복도는 문을 따로 열고 이름표에서 이동한다", () => {
  const items = ["서울숲", "경주월드", "1100고지"].map((name) => {
    const place = places.find((p) => p.name === name)!;
    return {
      name,
      kind: classify(place.rooms),
      info: evidence(place, saved),
      date: "2026-12-10",
    };
  });
  const ui = render(<Hall items={items} region="서울특별시 성동구" />);
  assert.equal(localStorage.getItem("region"), "서울특별시 성동구");
  assert.equal(ui.container.querySelectorAll("a.plate").length, 0);
  for (const door of ui.getAllByRole("button", { name: /밀어서/ }))
    fireEvent.click(door);
  assert.equal(ui.container.querySelectorAll(".scene.open").length, 3);
  assert.equal(
    ui.getByRole("link", { name: "경주월드" }).getAttribute("href"),
    "/p/" + encodeURIComponent("경주월드"),
  );
  assert.match(ui.container.textContent!, /여자화장실에만/);
  assert.match(ui.container.textContent!, /기록이 없어요/);
  assert.match(
    ui.container.textContent!,
    /15편 중 남자화장실이나 교환대를 말한 답은 0편/,
  );
  assert.equal(ui.container.querySelectorAll(".station").length, 1);
});
test("저장한 지역을 첫 화면과 장소 검색에 함께 적용", () => {
  const data = ["서울숲", "경주월드"].map((name) => {
    const place = places.find((p) => p.name === name)!;
    return {
      place,
      other: [],
      referral: evidence(place, saved),
      refs: [],
      notice: "저장본",
      next: "/p/next",
    };
  });
  const entries = data.map(({ place, referral }) => ({
    ...place,
    ...referral,
    kind: classify(place.rooms),
  }));
  localStorage.setItem("region", entries[1].region);
  const ui = render(
    <Shell
      entries={entries}
      questions={[]}
      regions={entries.map((e) => e.region)}
    >
      <Start initial={data[0]} choices={[data[1]]} />
    </Shell>,
  );
  assert.match(ui.container.querySelector(".picker")!.textContent!, /경주월드/);
  assert.match(ui.container.querySelector(".hit")!.textContent!, /경주월드/);
  assert.ok(ui.container.querySelector(".hit .mini"));
  fireEvent.click(ui.getByRole("button", { name: /밀어서/ }));
  assert.match(ui.container.querySelector("#result")!.textContent!, /큰 시설/);
});
test("질문만 남긴 경우와 오래된 자료의 연락처 안내", () => {
  const info = evidence(places[0], saved);
  const ui = render(
    <>
      <Memo info={{ ...info, quote: "" }} />
      <Details
        room={{ ...places[0].rooms[0], phone: "", date: "2020-01-01" }}
      />
    </>,
  );
  assert.equal(ui.container.querySelector("blockquote"), null);
  assert.ok(ui.getByText(/지도에서 연락처를/));
  assert.ok(ui.container.textContent!.includes(info.text));
  assert.ok(!ui.container.textContent!.includes("전화로 확인"));
});
test("서울숲에는 시설 안내 없이 최신 인용과 다음 문 표시", () => {
  const ui = screen("서울숲");
  assert.match(ui.container.querySelector(".memo")!.textContent!, /Gemini/);
  assert.equal(
    ui.getByRole("link", { name: "다음 문" }).getAttribute("href"),
    "/p/청계천",
  );
  fireEvent.click(ui.getByRole("button", { name: /밀어서/ }));
  assert.doesNotMatch(ui.container.textContent!, /큰 시설/);
});
test("지역을 기억해도 서버 HTML에는 서울숲의 원문과 기록, 질문별 날짜가 남는다", () => {
  const data = ["서울숲", "경주월드"].map((name) => {
    const place = places.find((p) => p.name === name)!;
    return {
      place,
      other: [],
      referral: evidence(place, saved),
      refs: references(place, saved),
      notice: "저장본",
      next: "/p/next",
    };
  });
  localStorage.setItem("region", data[1].place.region);
  const html = renderToStaticMarkup(
    <Shell entries={[]} regions={[]} questions={[]}>
      <Start initial={data[0]} choices={[data[1]]} />
    </Shell>,
  );
  const doc = new JSDOM(html).window.document;
  assert.match(doc.querySelector(".picker")!.textContent!, /서울숲/);
  assert.match(doc.querySelector(".memo")!.textContent!, /Gemini/);
  assert.match(doc.querySelector(".records")!.textContent!, /방문자센터/);
  assert.equal(
    doc.querySelectorAll(".dates").length,
    new Set(data[0].refs.map((q) => q.slug)).size,
  );
  assert.equal(
    doc.querySelectorAll(".dates .source").length,
    data[0].refs.length,
  );
  assert.equal(doc.querySelector(".phone")!.textContent, "02-460-2975");
});
test("없는 주소와 오류 화면은 한국어로 장소 찾기를 연다", () => {
  for (const Page of [Missing, ErrorPage]) {
    const ui = render(
      <Shell entries={[]} regions={[]} questions={[]}>
        <Page />
      </Shell>,
    );
    fireEvent.click(ui.container.querySelector("main button")!);
    assert.ok(ui.getByRole("dialog"));
    ui.unmount();
  }
});
