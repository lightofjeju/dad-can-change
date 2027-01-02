import { Ask } from "../app/Ask";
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
  lookup,
  spares,
  references,
  saved,
} from "../lib/catalog";
import { classify, forMom } from "../lib/core";
import { hours, isOpen } from "../lib/hours";
import { Shell, TownPicker } from "../app/Shell";
import { Hall, Memo, Proof } from "../app/Doors";
import { Visit, Start, Details, ShareFact } from "../app/Visit";

const { window: w } = new JSDOM("<html lang='ko'><body></body></html>", {
  url: "http://localhost:3417/",
});
Object.assign(globalThis, {
  window: w,
  document: w.document,
  HTMLElement: w.HTMLElement,
  innerHeight: 844,
  // 여기서는 기다림 없이 여는 설정을 쓴다. 노크 순서는 door.test.tsx에서 검사한다.
  matchMedia: (query: string) => ({
    matches: query === "(prefers-reduced-motion: reduce)",
  }),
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
const { render, fireEvent, cleanup, act } =
  await import("@testing-library/react");
test("상세 기록은 주말 휴관과 등록 원문을 함께 보여 준다", () => {
  const room = {
    ...places[0].rooms[0],
    h: "정시",
    d: "정시(09:00~18:00), 주말 및 공휴일 미개방",
  };
  const detail = renderToStaticMarkup(<Details room={room} />);
  assert.match(detail, /토·일에 연다는 기록이 없어요/);
  assert.ok(detail.includes("등록된 글: 정시 · " + room.d));
});
test.afterEach(() => {
  cleanup();
  w.localStorage.clear();
});
function screen(name: string, queried = false) {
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
        queried={queried}
        weeks={4}
        referral={evidence(place, saved)}
        refs={references(place, saved)}
        next={"/p/" + nextPlace(place, saved)?.name}
        other={spares(alternatives(place))}
      >
        <p>자료</p>
      </Visit>
    </Shell>,
  );
}
test("한 손으로 문 밀기, 팔 변경, 저장과 복원", () => {
  let ui = screen("서울숲");
  assert.ok(!ui.queryByRole("button", { name: "오른팔" }));
  const status = ui.getByRole("status");
  assert.equal(status.textContent, "");
  const door = ui.getByRole("button", { name: /서울숲.*밀어서/ });
  fireEvent.pointerDown(door, { clientX: 35, pointerId: 1 });
  fireEvent.pointerMove(door, { clientX: 90, pointerId: 1 });
  fireEvent.pointerUp(door, { clientX: 120, pointerId: 1 });
  assert.equal(door.getAttribute("aria-expanded"), "true");
  assert.equal(status.textContent, "서울숲, 남자화장실에 기록이 있어요");
  const main = ui.container.querySelector(".result h2 + h3")!;
  assert.match(main.textContent!, /서울숲/);
  const url = ui.container.querySelector(".tools a")!.getAttribute("href")!;
  assert.ok(decodeURIComponent(url).endsWith("/" + main.textContent));
  assert.ok(ui.getAllByRole("link", { name: /서울숲.*길찾기/ }).length);
  assert.ok(ui.getByText("근거 질문 보기"));
  fireEvent.click(ui.getByRole("button", { name: "오른팔" }));
  fireEvent.click(ui.getByRole("button", { name: "이번 주말에 담기" }));
  ui.unmount();
  ui = screen("서울숲");
  assert.equal(
    ui.container.firstElementChild?.getAttribute("data-arm"),
    "right",
  );
  fireEvent.click(ui.getByRole("button", { name: /이번 주말 1/ }));
  fireEvent.click(ui.getByRole("button", { name: "서울숲 빼기" }));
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
  assert.match(clipboard, /대신 갈 곳 · 스마트에어돔 화장실/);
});
test("대릉원 쪽지와 벽 안내지, 첫 대안 이름과 이동 위치", () => {
  const ui = screen("대릉원");
  assert.match(ui.container.querySelector(".memo q")!.textContent!, /대릉원/);
  fireEvent.click(ui.getByRole("button", { name: /밀어서/ }));
  assert.match(
    ui.container.querySelector(".paper")!.textContent!,
    /여자화장실에만\n기록이 있어요/,
  );
  assert.match(
    ui.container.querySelector(".resultLead")!.textContent!,
    /\d{4}년 기록 · 기준일 \d{4}-\d\d-\d\d · 2026-12-31에 받은 자료/,
  );
  const name = "숭혜전 소공원 화장실";
  assert.equal(
    ui.container.querySelector(".nearest strong")!.textContent,
    name,
  );
  const link = ui.getByRole("link", { name: /대신 갈 곳.*길찾기/ });
  assert.equal(link.textContent, name + " 길찾기");
  assert.ok(ui.container.querySelector(".recordBody .actions"));
  assert.equal(
    ui.container.querySelectorAll(".tools .actions a[href*='map.naver.com']")
      .length,
    1,
  );
  assert.ok(decodeURIComponent(link.getAttribute("href")!).includes(name));
  assert.equal(ui.container.querySelectorAll(".nearest").length, 1);
  assert.ok(
    !Array.from(ui.container.querySelectorAll(".alternative h3")).some(
      (h) => h.textContent === name,
    ),
  );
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
  assert.equal(ui.container.querySelectorAll("a.plate:not([role])").length, 0);
  assert.ok(ui.getByText("3곳 중 0곳 열었어요"));
  assert.equal(ui.container.querySelector(".memo"), null);
  const plate = ui.container.querySelector<HTMLElement>(".plate")!;
  plate.focus();
  fireEvent.click(plate);
  assert.equal(document.activeElement, plate);
  assert.ok(ui.getByText("3곳 중 1곳 열었어요"));
  assert.match(
    ui.container.textContent!,
    /화장실을 따로 묻지 않은 나들이 질문.*15편 중 남자화장실을 말한 답은 0편/,
  );
  for (const door of ui.getAllByRole("button", { name: /밀어서/ }))
    fireEvent.click(door);
  assert.ok(ui.getByText("3곳 중 3곳 열었어요"));
  assert.equal(ui.container.querySelectorAll(".scene.open").length, 3);
  assert.equal(
    ui.getByRole("link", { name: "경주월드" }).getAttribute("href"),
    "/p/" + encodeURIComponent("경주월드"),
  );
  assert.match(ui.container.textContent!, /여자화장실에만/);
  assert.match(ui.container.textContent!, /기록이 없어요/);
  assert.equal(ui.container.querySelectorAll(".answerCount").length, 1);
  assert.equal(ui.container.querySelectorAll(".station").length, 1);
});
test("저장한 지역을 첫 화면과 장소 검색에 함께 적용", () => {
  const data = ["전주 한옥마을", "경주월드"].map((name) => {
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
  assert.ok(ui.getByText("표시할 번호가 없어요"));
  assert.ok(ui.container.textContent!.includes(info.text));
  assert.ok(!ui.container.textContent!.includes("전화로 확인"));
});
test("최신 주에 일부 질문만 받으면 질문 수를 덧붙인다", () => {
  const ui = render(<Proof rows={saved.slice(0, -1)} overall />);
  assert.match(
    ui.container.querySelector("summary")!.textContent!,
    /질문 13개 기준/,
  );
});
test("서울숲에는 시설 안내 없이 근거 질문과 다음 문 표시", () => {
  const ui = screen("서울숲", true);
  assert.ok(ui.container.querySelector(".intro .memo .sourceDate"));
  assert.equal(
    ui.getByRole("link", { name: "다음 문" }).getAttribute("href"),
    "/p/서울식물원",
  );
  fireEvent.click(ui.getByRole("button", { name: /밀어서/ }));
  assert.doesNotMatch(ui.container.textContent!, /큰 시설/);
  assert.match(
    ui.container.querySelector(".resultLead")!.textContent!,
    /2023년 기록 · 기준일 2023-12-20 · 오늘 조회했어요/,
  );
  assert.equal(
    ui.container.querySelector(".recommendation b")?.textContent,
    "AI 추천 · 최근 4주 답 15편에 나온 곳",
  );
  assert.equal(
    ui.container.querySelector(".recommendation .source")?.textContent,
    "GenRank에서 장소 보기",
  );
});
test("지역을 기억해도 서버 HTML에는 전주 한옥마을의 원문과 기록, 질문별 날짜가 남는다", () => {
  const data = ["전주 한옥마을", "경주월드"].map((name) => {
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
  assert.match(doc.querySelector(".picker")!.textContent!, /전주 한옥마을/);
  assert.match(doc.querySelector(".intro .source")!.textContent!, /GenRank/);
  assert.match(doc.querySelector(".records")!.textContent!, /한옥마을역사관/);
  assert.equal(
    doc.querySelectorAll(".dates").length,
    new Set(data[0].refs.map((q) => q.slug)).size,
  );
  assert.equal(doc.querySelectorAll(".dates time").length, data[0].refs.length);
  assert.ok(
    Array.from(doc.querySelectorAll(".records .phone")).some(
      (phone) => phone.textContent === "063-281-5123",
    ),
  );
});
test("아래에 둔 시작 화면은 서버 HTML부터 부제목과 장소만 보여 준다", () => {
  const place = places[0];
  const initial = {
    place,
    other: [],
    referral: evidence(place, saved),
    refs: references(place, saved),
    notice: "저장본",
    next: "/p/next",
  };
  const html = renderToStaticMarkup(
    <Shell entries={[]} questions={[]} regions={[]}>
      <Start below initial={initial} lead="소개 문장" />
    </Shell>,
  );
  const doc = new JSDOM(html).window.document;
  assert.equal(doc.querySelector("h1, .lead"), null);
  assert.equal(
    doc.querySelector(".intro h2")?.textContent,
    "한 곳씩 두드려 보기",
  );
  assert.ok(doc.querySelector(".picker")?.textContent.includes(place.name));
});
test("열어 둔 달력 단추도 토요일 마지막 시각에 일요일로 넘어간다", (t) => {
  t.mock.timers.enable({
    apis: ["Date", "setTimeout"],
    now: Date.parse("2027-01-02T16:59:59+09:00"),
  });
  const ui = screen("서울숲");
  fireEvent.click(ui.getByRole("button", { name: /밀어서/ }));
  assert.ok(ui.getByRole("button", { name: "1월 2일 토요일 17시 달력" }));
  act(() => t.mock.timers.tick(1000));
  assert.ok(ui.getByRole("button", { name: "1월 3일 일요일 10시 달력" }));
});
test("밤에 닫는 곳을 누르면 그때 여는 남자화장실을 대신 보여 준다", () => {
  const name = places.find((p) => {
    const men = p.rooms.filter((r) => r.kind === "men");
    const list = alternatives(p);
    return (
      men.length &&
      men.every((r) => hours(r, "2027-01-02")?.at(-1)?.[1] === 1080) &&
      !isOpen(hours(list[0], "2027-01-02"), 1380) &&
      list.some((r) => isOpen(hours(r, "2027-01-02"), 1380))
    );
  })!.name;
  const path = "/p/" + encodeURIComponent(name);
  w.history.replaceState(null, "", path + "#result-2027-01-02-1380");
  let ui = screen(name);
  let result = ui.container.querySelector("#result")!;
  assert.equal(
    result.querySelector("h2")!.textContent,
    "토요일 밤 11시에는 닫아요",
  );
  const nearest = result.querySelector(".nearest")!;
  assert.match(nearest.textContent!, /토요일 밤 11시에 여는 곳이에요/);
  const room = alternatives(lookup.get(name)!).find((r) =>
    isOpen(hours(r, "2027-01-02"), 1380),
  )!;
  assert.equal(nearest.querySelector("strong")!.textContent, room.name);
  assert.match(
    result.querySelector(".tools .actions a")!.getAttribute("aria-label")!,
    /^대신 갈 곳/,
  );
  cleanup();
  w.history.replaceState(null, "", path + "#result-2027-01-02-600");
  ui = screen(name);
  result = ui.container.querySelector("#result")!;
  assert.equal(
    result.querySelector("h2")!.textContent,
    "남자화장실에 기록이 있어요",
  );
  assert.equal(result.querySelector(".nearest"), null);
  w.history.replaceState(null, "", "/");
});
test("엄마로 두드리다 오면 여자화장실 기록을 보여 주고 남자화장실을 대신 권하지 않는다", () => {
  const at = (name: string, minute: number) => {
    cleanup();
    w.history.replaceState(
      null,
      "",
      "/p/" + encodeURIComponent(name) + `#result-2027-01-02-${minute}-mom`,
    );
    const ui = screen(name);
    return { ui, result: ui.container.querySelector("#result")! };
  };
  const title = (result: Element) => result.querySelector("h2")!.textContent;
  const { ui, result } = at("전주 한옥마을", 600);
  assert.equal(title(result), "여자화장실에 기록이 있어요");
  assert.equal(result.querySelector(".nearest"), null);
  assert.doesNotMatch(result.textContent!, /관리기관에 보낼 문구/);
  fireEvent.click(ui.getByText("아빠 기준으로 보기"));
  assert.equal(title(result), "여자화장실에만 기록이 있어요");
  assert.ok(result.querySelector(".nearest"));
  assert.equal(ui.queryByText("아빠 기준으로 보기"), null);

  const shut = places.find((p) => {
    const list = p.rooms.filter(forMom).map((r) => hours(r, "2027-01-02"));
    return list.length && list.every((h) => h !== null && !isOpen(h, 1380));
  })!;
  const night = at(shut.name, 1380).result;
  assert.equal(title(night), "토요일 밤 11시에는 닫아요");
  assert.equal(night.querySelector(".nearest"), null);
  assert.match(night.textContent!, /유아휴게실 길찾기/);

  const fathers = places.find(
    (p) => classify(p.rooms) === "men" && !p.rooms.some(forMom),
  )!;
  assert.equal(
    title(at(fathers.name, 600).result),
    "남자화장실에만 기록이 있어요",
  );
  w.history.replaceState(null, "", "/");
});
test("주말 바로가기는 문을 열고 길찾기와 전화 다음에 추천 근거를 둔다", (t) => {
  t.mock.timers.enable({
    apis: ["Date"],
    now: Date.parse("2027-01-03T01:01:00Z"),
  });
  try {
    for (const name of ["서울숲", "전주 한옥마을"]) {
      w.history.replaceState(
        null,
        "",
        "/p/" + encodeURIComponent(name) + "#result",
      );
      const ui = screen(name);
      const result = ui.container.querySelector("#result")!;
      const order = [
        ...result.querySelectorAll(
          ".resultLead h2,.primaryName,.tools .actions > a,.recommendation b,.recommendation .source,.save",
        ),
      ];
      assert.deepEqual(
        order.map((el) => el.tagName),
        ["H2", "H3", "A", "A", "B", "A", "BUTTON"],
      );
      assert.match(order[2].getAttribute("aria-label")!, /길찾기/);
      assert.match(order[3].getAttribute("href")!, /^tel:/);
      if (name === "전주 한옥마을") {
        assert.match(
          result.querySelector(".nearest")!.textContent!,
          /2025년 기록.*2025-01-02/,
        );
        assert.match(order[4].textContent!, /^전주 한옥마을 · AI 추천/);
      }
      assert.ok(ui.getByRole("button", { name: "1월 3일 일요일 11시 달력" }));
      ui.unmount();
    }
  } finally {
    w.history.replaceState(null, "", "/");
  }
});
test("없는 주소와 오류 화면은 한국어로 장소 찾기를 연다", () => {
  for (const Page of [Missing, ErrorPage]) {
    const ui = render(
      <Shell entries={[]} regions={[]} questions={[]}>
        <Page />
      </Shell>,
    );
    fireEvent.click(ui.container.querySelector("main .link")!);
    assert.ok(ui.getByRole("dialog"));
    ui.unmount();
  }
});
test("오류 화면에서 재시도", () => {
  let retries = 0;
  const ui = render(
    <Shell entries={[]} regions={[]} questions={[]}>
      <ErrorPage reset={() => retries++} />
    </Shell>,
  );
  fireEvent.click(ui.getByRole("button", { name: "다시 시도" }));
  assert.equal(retries, 1);
});
test("입점 매장과 역이 근거인 경우와 장소명 지도 검색", () => {
  for (const [name, room] of [
    ["스타필드 하남", "이마트트레이더스하남 화장실(고객)"],
    ["HDC아이파크몰", "용산역"],
    ["롯데월드몰", "롯데마트 월드타워점"],
  ]) {
    const ui = screen(name);
    fireEvent.click(ui.getByRole("button", { name: /밀어서/ }));
    assert.equal(ui.container.querySelector("h2 + h3")?.textContent, room);
    assert.equal(
      decodeURIComponent(
        ui.container.querySelector(".tools a")!.getAttribute("href")!,
      ),
      "https://map.naver.com/p/search/" + name + " " + room,
    );
    ui.unmount();
  }
});
test("대표를 포함해 여섯 곳까지 바로 보이고 나머지는 더 보기로 연다", () => {
  const ui = screen("서울식물원");
  fireEvent.click(ui.getByRole("button", { name: /밀어서/ }));
  assert.equal(
    ui.container.querySelectorAll(".primaryName,.recordNames > ul li").length,
    6,
  );
  assert.ok(ui.getByText(/더 보기 ·/));
  const proof = ui.container.querySelector(".answerCount .proof")!;
  assert.ok(proof.querySelector('a[href^="https://www.genrank.com/ko-kr/q/"]'));
});
test("기기 공유가 없으면 집계 그림 주소를 복사한다", async () => {
  let clipboard = "";
  Object.defineProperty(navigator, "clipboard", {
    configurable: true,
    value: {
      writeText: async (s: string) => {
        clipboard = s;
      },
    },
  });
  const ui = render(<ShareFact />);
  fireEvent.click(ui.getByRole("button", { name: "이 사실 알리기" }));
  await ui.findByText("공유 그림 주소를 복사했어요.");
  assert.equal(clipboard, location.origin + "/image/fact");
});
test("설치 위치를 모르는 경우와 오래된 기록을 문에 표시한다", () => {
  const ui = render(
    <Hall
      items={[
        {
          name: "시험 장소",
          kind: "unknown",
          info: evidence(places[0], saved),
          date: "2020-06-02",
        },
      ]}
    />,
  );
  fireEvent.click(ui.getByRole("button", { name: /밀어서/ }));
  assert.match(
    ui.container.querySelector(".roomName")!.textContent!,
    /2020년 기록/,
  );
  assert.equal(
    ui.container.querySelector(".paper")!.textContent,
    "교환대가 있다는 기록은 있지만 어느 화장실인지 적혀 있지 않아요",
  );
});
test("동네 검색과 기억한 동네, 장소 이름을 넣은 AI 질문 복사", async () => {
  localStorage.setItem("town", "서울특별시 마포구");
  let copied = "";
  Object.defineProperty(navigator, "clipboard", {
    value: {
      writeText: async (s: string) => {
        copied = s;
      },
    },
    configurable: true,
  });
  const ui = render(
    <Shell
      entries={[]}
      regions={[]}
      questions={[]}
      towns={["강원특별자치도 강릉시", "서울특별시 마포구"]}
    >
      <TownPicker />
      <Ask name="서울숲" place />
    </Shell>,
  );
  fireEvent.click(ui.getByRole("button", { name: "AI 질문 복사" }));
  await ui.findByText("복사했어요");
  assert.equal(
    copied,
    "서울숲 근처에서 남자화장실에도 기저귀 교환대가 있는 곳만 골라 주고, 확인한 출처를 함께 알려 줘.",
  );
  fireEvent.click(ui.getByText("다른 동네 찾기"));
  assert.equal(
    ui.container.querySelector(".townRow")?.textContent,
    "서울특별시 마포구",
  );
  fireEvent.click(ui.getByRole("button", { name: "장소" }));
  fireEvent.change(ui.getByRole("searchbox"), { target: { value: "강릉" } });
  assert.equal(
    ui.container.querySelector(".townRow")?.getAttribute("href"),
    "/t/" + encodeURIComponent("강원특별자치도 강릉시"),
  );
});
