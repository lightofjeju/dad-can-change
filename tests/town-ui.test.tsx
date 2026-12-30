import test from "node:test";
import assert from "node:assert/strict";
import { JSDOM } from "jsdom";
import { TownWall, TownRooms } from "../app/TownControls";

const { window: w } = new JSDOM("<html lang='ko'><body></body></html>", {
  url: "http://localhost:3417/t/서귀포시",
});
Object.assign(globalThis, {
  window: w,
  document: w.document,
  HTMLElement: w.HTMLElement,
  location: w.location,
  matchMedia: () => ({ matches: true }),
});
Object.defineProperty(globalThis, "localStorage", { value: w.localStorage });
const { render, fireEvent, cleanup, act } =
  await import("@testing-library/react");
test.afterEach(() => {
  cleanup();
  w.localStorage.clear();
});
const town = {
  name: "제주특별자치도 서귀포시",
  total: 391,
  yes: 96,
  men: 0,
  women: 96,
  unknown: 0,
  earliest: "2024-07-19",
  latest: "2024-07-19",
  dates: [{ date: "2024-07-19", count: 391 }],
};
test("서귀포의 문은 모두 닫힌 채로 남고, 공유와 기관 문의에는 기록 기준을 밝혀요", async () => {
  let copied = "";
  Object.defineProperty(navigator, "clipboard", {
    configurable: true,
    value: {
      writeText: async (s: string) => {
        copied = s;
      },
    },
  });
  const ui = render(<TownWall {...town} />);
  assert.equal(localStorage.getItem("town"), town.name);
  assert.equal(ui.container.querySelectorAll(".townDoors > i").length, 96);
  fireEvent.click(ui.getByRole("button", { name: "똑똑 두드리기" }));
  assert.ok(ui.getByText("0곳"));
  assert.ok(ui.getByText("교환대 기록 96곳 중 남자화장실 · 2024년 기준"));
  assert.equal(ui.container.querySelectorAll(".townDoors .women").length, 96);
  assert.ok(ui.getByText(/문 하나가 기록 한 곳/));
  assert.equal(ui.container.querySelectorAll(".townDoors .answered").length, 0);
  fireEvent.click(ui.getByRole("button", { name: "공유" }));
  await ui.findByText(/주소를 복사했어요/);
  assert.match(copied, /서귀포시.*기록/s);
  assert.ok(copied.includes("2024-07-19") && copied.includes("/t/"));
  fireEvent.click(
    ui.getByRole("button", { name: /관리기관에 보낼 문구 복사/ }),
  );
  await ui.findByText(/문구를 복사했어요/);
  assert.match(copied, /서귀포시.*설치/s);
});
test("남자화장실 기록만 열리고 위치 미기재는 따로 표시해요", () => {
  const ui = render(
    <TownWall
      {...town}
      name="시험 지역"
      latest="2099-01-01"
      dates={[
        { date: "2024-07-19", count: 4 },
        { date: "2099-01-01", count: 387 },
      ]}
      men={3}
      women={16}
      unknown={2}
      yes={21}
    />,
  );
  assert.equal(ui.container.querySelectorAll(".townDoors .answered").length, 0);
  fireEvent.click(ui.getByRole("button", { name: "똑똑 두드리기" }));
  assert.equal(ui.container.querySelectorAll(".townDoors .answered").length, 3);
  assert.equal(ui.container.querySelectorAll(".townDoors .unlisted").length, 2);
  assert.ok(ui.getByText(/1년 넘은 기록 4곳이 섞여 있어요/));
  assert.equal(
    ui.container.querySelector(".townDoors .unlisted")?.textContent,
    "?",
  );
  assert.equal(
    ui.container.querySelector(".townDoors .women")?.textContent,
    "여",
  );
  assert.match(ui.container.textContent!, /여자화장실에만 16곳/);
  assert.match(ui.container.textContent!, /위치 미기재 2곳/);
});
test("교환대 기록이 전혀 없는 동네에는 두드릴 문도 없어요", () => {
  const ui = render(<TownWall {...town} yes={0} women={0} />);
  assert.equal(ui.container.querySelectorAll(".townDoors > i").length, 0);
  assert.equal(ui.queryByRole("button", { name: "똑똑 두드리기" }), null);
  assert.match(ui.container.textContent!, /기록/);
});
test("문 222개 중 147개를 차례로 열고 1.6초 안에 결과를 알려요", (t) => {
  t.mock.method(globalThis, "matchMedia", () => ({ matches: false }));
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const ui = render(
    <TownWall
      {...town}
      name="경기도 용인시"
      total={459}
      yes={222}
      men={147}
      women={75}
    />,
  );
  fireEvent.click(ui.getByRole("button", { name: "똑똑 두드리기" }));
  assert.ok(ui.getByText("똑똑…"));
  const doors = [
    ...ui.container.querySelectorAll<HTMLElement>(".townDoors .answered"),
  ];
  assert.equal(doors.length, 147);
  const delays = doors.map((d) => parseInt(d.style.getPropertyValue("--lag")));
  assert.ok(delays.every((lag, i) => i === 0 || lag > delays[i - 1]));
  act(() => t.mock.timers.tick(1600));
  assert.ok(ui.getByText("147곳"));
});
test("읍면동을 골랐다가 전체 목록으로 돌아올 수 있어요", () => {
  const room = {
    name: "공원",
    dong: "공덕동",
    address: "시험로 1",
    phone: "",
    agency: "관리 기관",
    date: "2024-05-10",
  };
  const ui = render(
    <TownRooms
      name="서울특별시 마포구"
      rooms={[
        room,
        { ...room, name: "주민센터", dong: "망원동", phone: "02-123-4567" },
      ]}
    />,
  );
  const picker = ui.getByRole("combobox", { name: /읍면동/ });
  fireEvent.change(picker, { target: { value: "망원동" } });
  assert.equal(ui.queryByText("공원"), null);
  assert.ok(ui.getByText("주민센터"));
  assert.ok(ui.container.querySelector('a[href="tel:02-123-4567"]'));
  assert.equal(ui.getAllByRole("link", { name: /길찾기/ }).length, 1);
  fireEvent.change(picker, { target: { value: "" } });
  assert.equal(ui.getAllByRole("link", { name: /길찾기/ }).length, 2);
});
test("긴 목록도 첫 HTML에 모두 남기고 읍면동을 고르면 해당 목록을 먼저 보여요", () => {
  const rooms = Array.from({ length: 14 }, (_, i) => ({
    name: "공원 " + i,
    dong: i < 12 ? "공덕동" : "망원동",
    address: "시험로 " + i,
    agency: "",
    phone: "",
    date: "2024-05-10",
  }));
  const ui = render(<TownRooms name="서울특별시 마포구" rooms={rooms} />);
  assert.equal(ui.container.querySelectorAll(".townRooms li").length, 14);
  assert.equal(
    ui.container.querySelectorAll(".townRooms details:not([open]) li").length,
    4,
  );
  fireEvent.change(ui.getByRole("combobox"), { target: { value: "망원동" } });
  assert.equal(ui.container.querySelectorAll(".townRooms li").length, 2);
  assert.ok(ui.getByText("공원 13"));
  assert.equal(ui.container.querySelector(".townRooms details"), null);
});
