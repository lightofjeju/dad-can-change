import test from "node:test";
import assert from "node:assert/strict";
import { JSDOM } from "jsdom";
import { AnswerWall as Wall } from "../app/AnswerWall";
import { Context } from "../app/Shell";
import type { ComponentProps } from "react";
import { places, references, saved, wallRecord } from "../lib/catalog";
import { mapUrl, pathFor, source, townPath, type Kind } from "../lib/core";

const { window: w } = new JSDOM("<body></body>", { url: "https://localhost/" });
Object.assign(globalThis, {
  window: w,
  document: w.document,
  HTMLElement: w.HTMLElement,
});
const { render, fireEvent, cleanup, act } =
  await import("@testing-library/react");
const vibrations: number[][] = [];
Object.defineProperty(navigator, "vibrate", {
  value: (pattern: number[]) => vibrations.push(pattern),
});
test.afterEach(() => {
  cleanup();
  vibrations.length = 0;
});

const saves: unknown[][] = [];
const settings = {
  list: ["국립과천과학관"],
  save: (...args: unknown[]) => saves.push(args),
  show: () => {},
  town: "",
} as unknown as ComponentProps<typeof Context.Provider>["value"];
const AnswerWall = (props: ComponentProps<typeof Wall>) => (
  <Context.Provider value={settings}>
    <Wall {...props} />
  </Context.Provider>
);

const slug = "attractions-families-ko";
const rows = saved.filter((q) => q.slug === slug);
const doors = places
  .filter((p) => references(p, rows).length)
  .map((p) => ({ ...wallRecord(p), week: references(p, rows)[0].week }));
test("질문에 나온 장소마다 문 하나가 있고 대답하기 전에는 결과를 숨겨요", (t) => {
  t.mock.timers.enable({
    apis: ["setTimeout", "Date"],
    now: Date.parse("2027-01-01T10:00:00+09:00"),
  });
  const ui = render(<AnswerWall doors={doors} slug={slug} />);
  assert.equal(
    ui.container.querySelector(".answerStage button.answerKnock, .answerDoor"),
    ui.getByText("똑똑 두드리기"),
  );
  const links = [...ui.container.querySelectorAll(".answerDoor")];
  assert.equal(links.length, 39);
  links.forEach((link, i) => {
    assert.equal(link.getAttribute("href"), pathFor(doors[i].name));
    assert.ok(link.getAttribute("aria-label")?.includes(doors[i].name));
    assert.equal(link.getAttribute("data-state"), null);
  });
  fireEvent.click(ui.getByText("똑똑 두드리기"));
  act(() => t.mock.timers.tick(600));
  assert.equal(ui.container.querySelectorAll("[data-state]").length, 0);
  assert.doesNotMatch(ui.getByRole("status").textContent, /23곳/);
  fireEvent.click(ui.getByText("똑똑 두드리기"));
  act(() => t.mock.timers.tick(220));
  assert.deepEqual(vibrations, [[40, 90, 40]]);
  act(() => t.mock.timers.tick(1020));
  const open = links.filter(
    (link) => link.getAttribute("data-state") === "open",
  );
  assert.equal(open.length, 23);
  assert.ok(open.every((a) => a.querySelector("svg")));
  assert.ok(ui.getByRole("status").textContent.includes("아빠에게 23곳"));
  assert.deepEqual(
    open.map((a) => a.getAttribute("href")),
    doors
      .filter((d) => d.kind === "men")
      .map((d) => pathFor(d.name) + "#result-2027-01-02-600"),
  );
  assert.ok(ui.getByText("남자화장실에 기록이 있는 23곳"));
  assert.equal(ui.getByText("23곳 보기").getAttribute("href"), "#answered");
  const results = () => [...ui.container.querySelectorAll(".answerList li")];
  assert.equal(results().length, 5);
  fireEvent.click(ui.getByText(/18곳 더 보기/));
  assert.equal(results().length, 23);
  const first = doors.find((d) => d.kind === "men")!;
  assert.ok(results()[0].textContent.includes(first.room));
  assert.ok(results()[0].textContent.includes(first.date.slice(0, 4)));
  assert.ok(
    results()[0].querySelector('a[href^="https://map.naver.com/p/search/"]'),
  );
  assert.ok(results()[0].querySelector('a[href="' + source(slug) + '"]'));
  // 목록에서 바로 이번 주말에 담고, 이미 담은 곳은 다르게 보인다.
  fireEvent.click(ui.getByLabelText(first.name + " 이번 주말에 담기"));
  assert.deepEqual(saves, [[first.name, "men"]]);
  assert.equal(
    ui
      .getByLabelText("국립과천과학관 이번 주말에 담기")
      .getAttribute("aria-pressed"),
    "true",
  );
  fireEvent.change(ui.getByLabelText("지역"), {
    target: { value: first.region },
  });
  assert.equal(
    results().length,
    doors.filter((d) => d.kind === "men" && d.region === first.region).length,
  );
  assert.ok(results().every((li) => li.textContent.includes(first.region)));
  assert.ok(
    ui.getByText("남자화장실에 기록이 있는 " + results().length + "곳"),
  );
  fireEvent.click(ui.getByText("엄마가 두드리면?"));
  assert.equal(results().length, 0);
  assert.equal(ui.container.querySelectorAll("[data-state]").length, 0);
  ui.unmount();
  act(() => t.mock.timers.tick(2000));
  assert.equal(vibrations.length, 1);
});

test("움직임을 줄이면 즉시 열리고 닫힌 문 세 종류를 구별해요", () => {
  Object.assign(w, { matchMedia: () => ({ matches: true }) });
  const kinds: Kind[] = ["women", "none", "unknown"];
  const ui = render(
    <AnswerWall
      doors={kinds.map((kind, i) => ({ ...doors[i], kind }))}
      slug={slug}
    />,
  );
  fireEvent.click(ui.getByText("똑똑 두드리기"));
  assert.ok(
    ui.getByRole("status").textContent.includes("아빠에게 0곳이 대답해요"),
  );
  assert.equal(ui.container.querySelector("#answered"), null);
  assert.ok(ui.getByText("엄마가 두드리면?"));
  assert.equal(
    ui.getByText("우리 동네에서 찾기").getAttribute("href"),
    "/#neighborhood",
  );
  assert.deepEqual(vibrations, [[220]]);
  assert.deepEqual(
    [...ui.container.querySelectorAll(".answerDoor span")].map(
      (a) => a.textContent,
    ),
    ["여", "–", "?"],
  );
  assert.equal(ui.container.querySelectorAll(".answerDoor svg").length, 0);
});

test("대조한 곳이 없으면 이름 목록으로 이어지고 소리 단추 둘은 같은 상태예요", async () => {
  const { KnockSound } = await import("../app/KnockSound");
  const ui = render(
    <>
      <AnswerWall doors={[]} slug={slug} />
      <KnockSound />
      <KnockSound />
    </>,
  );
  assert.equal(
    ui.getByText("AI가 추천한 장소 이름 보기").getAttribute("href"),
    "#unchecked",
  );
  const sounds = ui.getAllByRole("button", { name: "노크 소리" });
  fireEvent.click(sounds[0]);
  assert.deepEqual(
    sounds.map((b) => b.getAttribute("aria-pressed")),
    ["true", "true"],
  );
  fireEvent.click(sounds[1]);
  assert.deepEqual(
    sounds.map((b) => b.getAttribute("aria-pressed")),
    ["false", "false"],
  );
});

test("받은 답을 붙여 넣으면 그 답의 장소만 문으로 서고 못 찾으면 동네로 잇는다", async (t) => {
  t.mock.timers.enable({
    apis: ["Date"],
    now: Date.parse("2027-01-02T10:00:00+09:00"),
  });
  Object.assign(w, { matchMedia: () => ({ matches: true }) });
  const { OwnAnswer } = await import("../app/OwnAnswer");
  const own = doors.map((d) => ({ ...d, aliases: [], slug }));
  const ui = render(
    <Context.Provider value={settings}>
      <OwnAnswer doors={own} />
    </Context.Provider>,
  );
  const stand = (text: string) => {
    fireEvent.change(ui.getByLabelText("또는 여기에 직접 붙여 넣기"), {
      target: { value: text },
    });
    fireEvent.click(ui.getByText("문 세우기"));
  };
  fireEvent.click(ui.getByText("문 세우기"));
  assert.ok(ui.getByText(/먼저 붙여 넣어/));
  const [a, b] = [
    doors.find((d) => d.kind === "women")!,
    doors.find((d) => d.kind === "men")!,
  ];
  stand(
    `1. **${a.name}** 추천해요\n2. ${b.name}\n3. 수원 별빛상상놀이터\n4. 율동공원`,
  );
  await ui.findByText("똑똑 두드리기", {}, { timeout: 5000 });
  assert.deepEqual(
    [...ui.container.querySelectorAll(".answerDoor")].map((d) =>
      d.getAttribute("title"),
    ),
    [a.name, b.name, "수원 별빛상상놀이터", "율동공원"],
  );
  assert.equal(ui.container.querySelector("[data-state]"), null);
  fireEvent.click(ui.getByText("똑똑 두드리기"));
  assert.match(
    ui.getByRole("status").textContent,
    /아빠에게 1곳이 대답해요.*1곳은 공중화장실 자료에서 못 찾았어요/,
  );
  const missing = ui.container.querySelector(
    '.answerDoor[data-state="missing"]',
  )!;
  assert.match(
    missing.getAttribute("aria-label")!,
    /공중화장실 자료에서 못 찾았어요/,
  );
  const records = ui.container.querySelectorAll(".ownRecords li");
  assert.ok(records[0].querySelector('a[href="' + source(slug) + '"]'));
  assert.match(records[1].textContent, /측정 주/);
  assert.equal(
    records[2].querySelector("a[target]")?.getAttribute("href"),
    mapUrl("수원 별빛상상놀이터 유아휴게실"),
  );
  assert.equal(
    records[2].querySelector('a[href^="/t/"]')?.getAttribute("href"),
    townPath("경기도 수원시"),
  );
  assert.doesNotMatch(
    records[2].textContent,
    /측정 주|GenRank|설치 기록 없음|기준일/,
  );
  assert.match(records[3].textContent, /행정안전부 기준일/);
  assert.doesNotMatch(records[3].textContent, /측정 주|GenRank/);
  fireEvent.click(ui.getByLabelText("수원 별빛상상놀이터 문 빼기"));
  assert.equal(ui.container.querySelectorAll(".answerDoor").length, 3);
  assert.match(ui.getByRole("status").textContent, /아빠에게 1곳이 대답해요/);
  // 엄마로 바꾼 뒤에는 장소 링크도 엄마 기준으로 이어지고, 문을 빼도 수가 맞는다.
  fireEvent.click(ui.getByText("엄마가 두드리면?"));
  const count = () =>
    +ui.getByRole("status").textContent!.match(/엄마에게 (\d+)곳이/)![1];
  const open = () =>
    ui.container.querySelectorAll('.answerDoor[data-state="open"]').length;
  assert.equal(count(), open());
  const before = ui.container.querySelector(".ownRecords li")!;
  assert.match(before.textContent!, /여자화장실에 기록이 있어요/);
  assert.match(
    before.querySelector(".ownName a")!.getAttribute("href")!,
    /-mom$/,
  );
  fireEvent.click(ui.getByLabelText(a.name + " 문 빼기"));
  assert.equal(count(), open());
  fireEvent.click(ui.getByText("다른 답 붙여 넣기"));
  stand("집에서 쉬세요.");
  await ui.findByText("답에서 장소 이름을 찾지 못했어요");
  assert.equal(ui.container.querySelector(".answerDoor"), null);
  assert.ok(ui.getByText("우리 동네 두드려 보기"));
});

test("새 장소는 등록 자료만 표시하고, 자료에 없는 문만 남아도 설치 여부를 단정하지 않아요", async (t) => {
  t.mock.timers.enable({
    apis: ["Date"],
    now: Date.parse("2027-01-02T10:00:00+09:00"),
  });
  Object.assign(w, { matchMedia: () => ({ matches: true }) });
  const { OwnAnswer } = await import("../app/OwnAnswer");
  const ui = render(
    <Context.Provider value={settings}>
      <OwnAnswer doors={[]} />
    </Context.Provider>,
  );
  fireEvent.change(ui.getByLabelText("또는 여기에 직접 붙여 넣기"), {
    target: { value: "- 영랑호\n- 별빛상상놀이터\n- 새싹놀이터박물관" },
  });
  fireEvent.click(ui.getByText("문 세우기"));
  await ui.findByText("똑똑 두드리기", {}, { timeout: 5000 });
  fireEvent.click(ui.getByLabelText("새싹놀이터박물관 문 빼기"));
  fireEvent.click(ui.getByText("똑똑 두드리기"));
  assert.match(ui.getByRole("status").textContent, /아빠에게 1곳이 대답해요/);
  assert.ok(ui.getByText("영랑호 범바위"));
  assert.equal(ui.container.querySelectorAll(".answerDoor svg").length, 1);
  assert.equal(ui.container.querySelector(".sourceLine, .answerSave"), null);
  assert.equal(ui.container.querySelector('a[href^="/t/"]'), null);
  fireEvent.click(ui.getByLabelText("영랑호 문 빼기"));
  assert.match(
    ui.getByRole("status").textContent,
    /교환대가 있는지는 알 수 없어요/,
  );
  assert.doesNotMatch(
    ui.container.textContent!,
    /설치 기록 없음|교환대 기록이 없어요/,
  );
  fireEvent.click(ui.getByLabelText("별빛상상놀이터 문 빼기"));
  assert.ok(ui.getByText("문을 모두 뺐어요"));
});

test("한국 주말 낮에는 지금을 따라가고, 막대를 옮기면 그 요일에 머물러요", (t) => {
  t.mock.timers.enable({
    apis: ["Date", "setTimeout"],
    now: Date.parse("2027-01-03T13:09:59+09:00"),
  });
  const ui = render(<AnswerWall doors={doors} slug={slug} />);
  const status = ui.getByRole("status");
  assert.match(status.textContent, /지금\(일요일 오후 1시 9분\)/);
  act(() => t.mock.timers.tick(1000));
  assert.match(status.textContent, /일요일 오후 1시 10분/);
  fireEvent.change(ui.getByRole("slider"), { target: { value: "1080" } });
  assert.match(status.textContent, /일요일 저녁 6시에 두드려 보세요/);
  assert.equal(ui.getByText("지금").getAttribute("aria-pressed"), "false");
});

for (const [now, expected] of [
  ["2027-01-02T05:00:00+09:00", "토요일 오전 10시"],
  ["2027-01-02T22:00:00+09:00", "일요일 오전 10시"],
  ["2027-01-03T05:00:00+09:00", "일요일 오전 10시"],
  ["2027-01-03T22:00:00+09:00", "토요일 오전 10시"],
])
  test(`주말 밤과 새벽에는 다음 나들이 시각으로 시작해요 ${now}`, (t) => {
    t.mock.timers.enable({
      apis: ["Date", "setTimeout"],
      now: Date.parse(now),
    });
    const ui = render(<AnswerWall doors={doors} slug={slug} />);
    assert.ok(ui.getByRole("status").textContent.startsWith(expected));
  });

test("일요일에 고르는 토요일은 어제가 아니라 다음 토요일이에요", (t) => {
  t.mock.timers.enable({
    apis: ["Date", "setTimeout"],
    now: Date.parse("2027-02-28T13:00:00+09:00"),
  });
  Object.assign(w, { matchMedia: () => ({ matches: true }) });
  const ui = render(<AnswerWall doors={doors} slug={slug} />);
  const href = () =>
    ui.container.querySelector(".answerDoor")!.getAttribute("href")!;
  fireEvent.click(ui.getByText("똑똑 두드리기"));
  assert.ok(href().endsWith("#result-2027-02-28-780"));
  fireEvent.click(ui.getByText("토요일"));
  assert.ok(href().endsWith("#result-2027-03-06-600"));
  fireEvent.click(ui.getByText("일요일"));
  assert.ok(href().endsWith("#result-2027-02-28-600"));
});

test("기록별로 닫음과 시간 미상을 가르고, 열린 화장실로 목록과 길찾기를 바꿔요", (t) => {
  t.mock.timers.enable({
    apis: ["Date"],
    now: Date.parse("2027-01-01T07:12:00+09:00"),
  });
  Object.assign(w, { matchMedia: () => ({ matches: true }) });
  const day = { name: "본관", date: "2026-10-01", h: "정시", d: "09:00~18:00" };
  const night = {
    name: "별관",
    date: "2026-10-02",
    h: "정시",
    d: "18:00~22:00",
  };
  const samples = [[day], [day, night], [{ ...day, d: "-" }]].map(
    (rooms, i) => ({ ...doors[i], kind: "men" as const, rooms }),
  );
  const ui = render(<AnswerWall doors={samples} slug={slug} />);
  const status = ui.getByRole("status");
  assert.match(status.textContent, /토요일 오전 10시에 두드려 보세요/);
  fireEvent.click(ui.getByText("지금"));
  assert.match(status.textContent, /금요일 오전 7시 12분/);
  const slider = ui.getByRole("slider", { name: "갈 시각" });
  fireEvent.change(slider, { target: { value: "900" } });
  assert.match(status.textContent, /토요일 오후 3시/);
  fireEvent.click(ui.getByText("똑똑 두드리기"));
  assert.match(
    status.textContent,
    /아빠에게 2곳이 대답해요.*1곳은 여는 시간을 알 수 없어요/,
  );
  fireEvent.change(slider, { target: { value: "1260" } });
  assert.match(
    status.textContent,
    /토요일 밤 9시, 아빠에게 1곳이 대답해요.*3곳 중 1곳은 이때 닫아요/,
  );
  assert.deepEqual(
    [...ui.container.querySelectorAll(".answerDoor")].map((a) =>
      a.getAttribute("data-state"),
    ),
    ["closed", "open", "untimed"],
  );
  assert.equal(
    ui.container.querySelector(".answerList .answerMap")?.getAttribute("href"),
    mapUrl(samples[1].name + " 별관"),
  );
  assert.match(
    ui.container.querySelector(".answerList li")!.textContent,
    /별관.*18:00~22:00.*2026-10-02/,
  );
  fireEvent.change(slider, { target: { value: "1380" } });
  assert.ok(ui.getByText("3곳 보기"));
  assert.match(slider.getAttribute("aria-valuetext")!, /밤 11시.*0곳/);
});

test("토요일에 같은 장소의 여러 화장실을 한 번만 세고, 막대를 옮겨도 문 순서를 유지해요", (t) => {
  t.mock.timers.enable({
    apis: ["Date"],
    now: Date.parse("2027-01-01T01:00:00Z"),
  });
  Object.assign(w, { matchMedia: () => ({ matches: true }) });
  const all = places.map((p) => ({ ...wallRecord(p), week: "2026-12-27" }));
  for (const [items, counts, unknown] of [
    [doors, [23, 23, 20, 18, 15], 0],
    [all, [50, 50, 41, 36, 30], 2],
  ] as const) {
    const ui = render(<AnswerWall doors={items} slug={slug} />);
    const slider = ui.getByRole("slider");
    const links = () => [...ui.container.querySelectorAll(".answerDoor")];
    fireEvent.click(ui.getByText("똑똑 두드리기"));
    for (const [i, hour] of [10, 15, 18, 21, 23].entries()) {
      fireEvent.change(slider, { target: { value: String(hour * 60) } });
      const current = links();
      assert.deepEqual(
        current.map((a) => a.getAttribute("title")),
        items.map((d) => d.name),
      );
      assert.equal(
        current.filter((a) => a.getAttribute("data-state") === "open").length,
        counts[i],
      );
      assert.equal(
        current.filter((a) => a.getAttribute("data-state") === "untimed")
          .length,
        unknown,
      );
    }
    ui.unmount();
  }
});

test("같은 문을 엄마가 두드리면 여자화장실 기록으로 열리고, 아빠에게 안 열리는 문을 가려 줘요", (t) => {
  t.mock.timers.enable({
    apis: ["Date"],
    now: Date.parse("2027-01-01T10:00:00+09:00"),
  });
  Object.assign(w, { matchMedia: () => ({ matches: true }) });
  const ui = render(<AnswerWall doors={doors} slug={slug} />);
  const status = ui.getByRole("status");
  const count = (selector: string) =>
    ui.container.querySelectorAll(".answerDoor" + selector).length;
  fireEvent.click(ui.getByText("똑똑 두드리기"));
  assert.match(status.textContent, /아빠에게 23곳이 대답해요/);
  assert.equal(count("[data-alone]"), 0);
  fireEvent.click(ui.getByText("엄마가 두드리면?"));
  assert.match(
    status.textContent,
    /엄마에게 32곳이 대답해요.*주황 문 10곳은 아빠에게 안 열려요/,
  );
  assert.equal(count('[data-state="open"]'), 32);
  assert.equal(count("[data-alone]"), 10);
  // 32 - 23 = 9가 아니라 10인 까닭: 아빠에게만 열리는 문이 한 곳 있다.
  assert.equal(
    doors.filter((d) => d.kind === "men" && !d.moms.length).length,
    1,
  );
  assert.ok(ui.getByText("여자화장실에 기록이 있는 32곳"));
  // 시각 막대도 두드리는 사람의 기록을 센다.
  assert.match(
    ui.getByRole("slider").getAttribute("aria-valuetext")!,
    /32곳 열림/,
  );
  const women = doors.find((d) => d.kind === "women" && d.moms.length)!;
  const door = ui.container.querySelector(
    `.answerDoor[title="${women.name}"]`,
  )!;
  assert.match(
    door.getAttribute("aria-label")!,
    /여자화장실에 기록이 있어요 · 아빠에게는 안 열려요/,
  );
  fireEvent.click(ui.getByText("아빠가 두드리면?"));
  assert.equal(count('[data-state="open"]'), 23);
  assert.match(
    door.getAttribute("aria-label")!,
    /여자화장실에만 기록이 있어요/,
  );
});
