import { test, expect, type Page, devices } from "@playwright/test";
import { writeFileSync } from "node:fs";
import { townPath, pathFor } from "../lib/core";

const screens = [
  [320, 640],
  [360, 721],
  [390, 844],
  [430, 932],
  [768, 1024],
  [1280, 900],
] as const;

async function measure(page: Page) {
  return page.evaluate(async () => {
    await document.fonts.ready;
    await new Promise((resolve) =>
      requestAnimationFrame(() => requestAnimationFrame(resolve)),
    );
    const root = document.documentElement;
    const shown = (el: Element) =>
      el.getClientRects().length > 0 &&
      getComputedStyle(el).visibility === "visible";
    const controls = [
      ...document.querySelectorAll(
        "a[href],button,summary,input,select,textarea,[role=button]",
      ),
    ]
      .filter(shown)
      .map((el) => {
        const { width, height } = el.getBoundingClientRect();
        return {
          target:
            el.getAttribute("aria-label") ||
            el.textContent?.trim().slice(0, 32),
          width,
          height,
        };
      });
    const sizes = new Set<number>();
    const splitDates: string[] = [];
    const text = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    let node: Node | null;
    while ((node = text.nextNode())) {
      const el = node.parentElement;
      if (
        !el ||
        !node.textContent?.trim() ||
        !shown(el) ||
        el.closest("script,style,.srOnly")
      )
        continue;
      sizes.add(parseFloat(getComputedStyle(el).fontSize));
      for (const match of node.textContent.matchAll(/\d{4}-\d\d-\d\d/g)) {
        const range = new Range();
        range.setStart(node, match.index);
        range.setEnd(node, match.index + 10);
        if (new Set([...range.getClientRects()].map((r) => r.top)).size > 1)
          splitDates.push(match[0]);
      }
    }
    function box(selector: string) {
      const el = document.querySelector(selector);
      if (!el || !shown(el)) return null;
      const { top, bottom, left, right } = el.getBoundingClientRect();
      return {
        top,
        bottom,
        left,
        right,
        inside:
          top >= 0 && bottom <= innerHeight && left >= 0 && right <= innerWidth,
      };
    }
    return {
      width: innerWidth,
      height: innerHeight,
      documentHeight: root.scrollHeight,
      scrollY,
      overflow:
        Math.max(root.scrollWidth, document.body.scrollWidth) -
        root.clientWidth,
      minTap: Math.min(...controls.map((c) => Math.min(c.width, c.height))),
      smallTargets: controls.filter((c) => c.width < 44 || c.height < 44),
      minFont: Math.min(...sizes),
      fontSizes: [...sizes].sort((a, b) => a - b),
      splitDates,
      wall: box(".answerGrid"),
      knock: box(".answerKnock"),
      introHeight: Array.from(
        document.querySelectorAll("main > .answerScene,main > .answerTotal"),
      ).reduce((sum, el) => sum + el.getBoundingClientRect().height, 0),
      door: box(".hero .scene"),
      handle: box(".hero .handle"),
      alternative: box(".nearest strong"),
      result: box(".resultLead h2"),
      name: box(".primaryName"),
      contact: box(".tools .actions > a:nth-child(2)"),
      recommendation: box(".tools .recommendation b"),
      source: box(".tools .recommendation .source"),
      directions: box(
        ".tools .noAlternative a, .tools .actions > a:first-child",
      ),
    };
  });
}

test("여섯 화면의 크기와 손가락 조작 범위를 기록한다", async ({ page }) => {
  test.setTimeout(50000);
  const report: Record<string, Awaited<ReturnType<typeof measure>>> = {};
  async function record(state: string) {
    const result = await measure(page);
    const key = result.width + "x" + result.height + "/" + state;
    report[key] = result;
    expect.soft(result.overflow, key).toBe(0);
    expect.soft(result.smallTargets, key).toEqual([]);
    expect.soft(result.minFont, key).toBeGreaterThanOrEqual(14);
    expect.soft(result.fontSizes.length, key).toBeLessThanOrEqual(6);
    expect.soft(result.splitDates, key).toEqual([]);
    // 가장 작은 화면에서도 문을 다 본 채로 두드릴 수 있다.
    if (state === "home" && result.width <= 430)
      expect.soft(result.knock?.inside, key).toBe(true);
    if (state === "home" && result.width === 390) {
      expect.soft(result.wall?.top, key).toBeLessThanOrEqual(330);
      expect.soft(result.wall?.inside, key).toBe(true);
      expect.soft(result.knock?.inside, key).toBe(true);
      // 새 질문 영역을 제외한 기존 홈의 길이도 계속 검사한다.
      expect
        .soft(result.documentHeight - result.introHeight, key)
        .toBeLessThanOrEqual(2600);
    }
    if (state === "place" && result.width === 390) {
      expect.soft(result.door?.top, key).toBeLessThanOrEqual(330);
      expect.soft(result.door?.inside, key).toBe(true);
      expect.soft(result.handle?.inside, key).toBe(true);
    }
    if (state === "question")
      expect.soft(result.documentHeight, key).toBeLessThan(6000);
    if (state.startsWith("open-") && [320, 360, 390].includes(result.width)) {
      if (state !== "open-yes")
        expect.soft(result.alternative?.inside, key).toBe(true);
      if (state !== "open-home") expect.soft(result.scrollY, key).toBe(0);
      for (const field of [
        "door",
        "result",
        "name",
        "directions",
        "contact",
      ] as const)
        expect.soft(result[field]?.inside, key + " " + field).toBe(true);
      if (result.width === 390) {
        expect.soft(result.recommendation?.inside, key).toBe(true);
        expect.soft(result.source?.inside, key).toBe(true);
        expect
          .soft(result.recommendation!.top, key)
          .toBeGreaterThanOrEqual(result.contact!.bottom);
      }
    }
  }
  await page.emulateMedia({ reducedMotion: "reduce" });
  for (const [path, state] of [
    ["/", "home"],
    [pathFor("전주 한옥마을"), "open-no"],
    [pathFor("서울숲"), "open-yes"],
    [townPath("제주특별자치도 서귀포시"), "seogwipo"],
    [townPath("서울특별시 마포구"), "mapo"],
    ["/q/attractions-families-ko", "question"],
    ["/my", "my"],
  ]) {
    await page.goto(path);
    await page.locator('[data-ready="true"]').waitFor();
    const town = state === "seogwipo" || state === "mapo";
    if (town) {
      for (const [width, height] of screens) {
        await page.setViewportSize({ width, height });
        await record(state + "-closed");
      }
      await page.locator(".townKnock").click();
    }
    for (const [width, height] of screens) {
      await page.setViewportSize({ width, height });
      await page.evaluate(() => window.scrollTo(0, 0));
      if (state === "home" || state.startsWith("open-")) {
        if (state === "open-no") await record("place");
        if (state === "home") {
          await record("home");
          await expect(page.locator(".comparison a")).toHaveCount(2);
          await expect(
            page.locator(".comparison a").first().locator("i"),
          ).toHaveCount(96);
          await expect(
            page.locator(".comparison a").last().locator(".answered"),
          ).toHaveCount(73);
          await expect(page.locator(".fresh + .neighborhood h2")).toContainText(
            "기록이 0곳인 동네 11곳",
          );
        }
        // 키 입력은 브라우저의 자동 가운데 정렬 없이 실제 버튼을 작동시킨다.
        const door = page.locator(".hero .scene");
        await door.evaluate((el) =>
          (el as HTMLElement).focus({ preventScroll: true }),
        );
        await page.keyboard.press("Enter");
        await expect(door).toHaveAttribute("aria-expanded", "true");
        const action = page.locator(".tools .actions > a").first();
        await expect(action).toHaveAttribute(
          "aria-label",
          state !== "open-yes" ? /대신 갈 곳.*길찾기/ : /서울숲.*길찾기/,
        );
        await expect(page.locator(".tools .recommendation .source")).toHaveText(
          "GenRank에서 장소 보기",
        );
        if (state !== "open-yes")
          await expect(action).toHaveText("한바탕국민체육센터 길찾기");
        await record(state === "home" ? "open-home" : state);
        await page.keyboard.press("Space");
        await expect(door).toHaveAttribute("aria-expanded", "false");
      } else {
        if (town) {
          await expect(page.locator(".townDoors .answered")).toHaveCount(
            state === "mapo" ? 73 : 0,
          );
          await expect(page.locator(".townDoors > i")).toHaveCount(
            state === "mapo" ? 103 : 96,
          );
          await expect(page.locator(".townDoors .women")).toHaveCount(
            state === "mapo" ? 30 : 96,
          );
          if (state === "seogwipo")
            await expect(page.locator(".townAnswer h2")).toHaveText(
              /0곳\s*교환대 기록 96곳 중 남자화장실 · 2024년 기준/,
            );
        }
        await record(state);
      }
    }
  }
  writeFileSync("docs/phone.json", JSON.stringify(report, null, 2) + "\n");
});

test("320px에서 긴 이름과 자료에 없는 장소도 읽고 문을 뺄 수 있다", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/my");
  await page.locator('[data-ready="true"]').waitFor();
  await page
    .locator("#own")
    .fill("- 서울숲\n- 율동공원\n- 서귀포 별빛어린이자연생태체험박물관");
  await page.getByRole("button", { name: "문 세우기" }).click();
  await expect(page.locator(".answerDoor")).toHaveCount(3);
  for (const done of [false, true]) {
    if (done) await page.getByRole("button", { name: "똑똑 두드리기" }).click();
    const result = await measure(page);
    expect(result.overflow).toBe(0);
    expect(result.minFont).toBeGreaterThanOrEqual(14);
    expect(result.smallTargets).toEqual([]);
    expect(result.splitDates).toEqual([]);
  }
  await expect(page.locator(".answerStatus")).toContainText(
    "1곳은 공중화장실 자료에서 못 찾았어요",
  );
  const last = page.locator(".ownRecords li").last();
  await expect(last.locator('a[href^="/t/"]')).toHaveAttribute(
    "href",
    townPath("제주특별자치도 서귀포시"),
  );
  await expect(last.locator('a[href^="https://map.naver.com/"]')).toHaveCount(
    1,
  );
  await last.getByRole("button", { name: /문 빼기/ }).click();
  await expect(page.locator(".answerDoor")).toHaveCount(2);
});

test("첫 화면도 휴대폰을 두 번 두드려 한꺼번에 연다", async ({ browser }) => {
  const context = await browser.newContext({
    ...devices["Galaxy S9+"],
    viewport: { width: 360, height: 721 },
  });
  const page = await context.newPage();
  await page.goto("/");
  await page.locator('[data-ready="true"]').first().waitFor();
  const send = (values: number[]) =>
    page.evaluate((values) => {
      for (const [i, z] of values.entries()) {
        const event = new Event("devicemotion");
        Object.defineProperties(event, {
          timeStamp: { value: 1000 + i * 16 },
          acceleration: { value: { x: 0, y: 0, z } },
        });
        window.dispatchEvent(event);
      }
    }, values);
  await expect
    .poll(async () => {
      await send([0]);
      return page.getByText("휴대폰을 똑똑 두드려도 열려요.").count();
    })
    .toBe(1);
  const quiet = Array(8).fill(0);
  await send([...quiet, 16, ...quiet, 16, ...quiet]);
  await expect(page.locator(".answerStatus")).toContainText(
    "39곳 중 23곳이 대답했어요",
  );
  await expect(page.locator('.answerDoor[data-kind="men"]')).toHaveCount(23);
  // 아래쪽 장소 문은 화면 밖이라 함께 열리지 않는다.
  await expect(page.locator(".hero .scene")).toHaveAttribute(
    "aria-expanded",
    "false",
  );
  await context.close();
});

for (const ms of [16, 33])
  test("휴대폰을 두 번 두드려 열기 " + ms + "ms", async ({ browser }) => {
    // 안드로이드 크롬처럼 띄운다. 컴퓨터에서는 센서를 듣지 않는다.
    const context = await browser.newContext({
      ...devices["Galaxy S9+"],
      viewport: { width: 360, height: 721 },
    });
    const page = await context.newPage();
    await page.goto(pathFor("전주 한옥마을"));
    await page.locator('[data-ready="true"]').waitFor();
    await expect(page.locator(".knockHint")).toHaveCount(0);
    const send = async (values: number[]) =>
      page.evaluate(
        ({ ms, values }) => {
          for (const [i, z] of values.entries()) {
            const event = new Event("devicemotion");
            Object.defineProperties(event, {
              timeStamp: { value: 1000 + i * ms },
              acceleration: { value: { x: 0, y: 0, z } },
            });
            window.dispatchEvent(event);
          }
        },
        { ms, values },
      );
    await expect
      .poll(async () => {
        await send([0]);
        return page.locator(".knockHint").count();
      })
      .toBe(1);
    const quiet = Array(8).fill(0);
    await send([...quiet, 16, ...quiet, 16, ...quiet]);
    await expect(page.locator(".scene")).toHaveAttribute(
      "aria-expanded",
      "true",
    );
    await expect(page.locator(".knockHint")).toHaveCount(0);
    await send([...quiet, 16, ...quiet, 16, ...quiet]);
    await expect(page.locator(".scene")).toHaveAttribute(
      "aria-expanded",
      "true",
    );
    await context.close();
  });
