import { test, expect } from "@playwright/test";
import { readFileSync } from "node:fs";
test.beforeEach(async ({ page }) => {
  await page.route("**/*", (route) =>
    new URL(route.request().url()).hostname === "127.0.0.1"
      ? route.continue()
      : route.abort(),
  );
  page.on("pageerror", (err) => {
    throw err;
  });
});
for (const width of [360, 390, 768, 1280])
  test("문 밀기 " + width, async ({ page }) => {
    await page.setViewportSize({ width, height: width === 360 ? 740 : 850 });
    await page.goto("/");
    await page.evaluate(() => document.fonts.ready);
    expect(await page.evaluate(() => document.body.scrollWidth)).toBe(width);
    await page.screenshot({
      path: test.info().outputPath("view" + width + ".png"),
    });
    await expect(page.locator(".answerTotal")).toContainText(
      "126곳 중 73곳은 남자화장실에 교환대 기록이 없어요",
    );
    await expect(page.locator(".intro h2")).toHaveText("한 곳씩 두드려 보기");
    await expect(page.locator(".intro .lead")).toHaveCount(0);
    await expect(page.locator(".intro .memoOrigin .source")).toContainText(
      "GenRank",
    );
    await expect(page.locator(".fresh h2")).toContainText(
      "AI가 새로 추천한 곳 12곳",
    );
    await expect(page.locator(".fresh .mini")).toHaveCount(12);
    const proof = page.locator(".findings .proof summary");
    await expect(proof).toHaveText(
      "GenRank 4주 측정(2026-12-27까지) · 근거 질문 보기",
    );
    const origin = page.locator(".intro .memoOrigin");
    const date = await origin.locator(".source").boundingBox();
    const link = await origin.locator("small").boundingBox();
    expect(date!.x + date!.width).toBeLessThanOrEqual(link!.x);
    const ticks = await page.locator(".ticks").boundingBox(),
      label = await page.locator(".promptText").boundingBox();
    expect(ticks!.x + ticks!.width).toBeLessThanOrEqual(label!.x);
    const door = page.getByRole("button", { name: /밀어서/ });
    await door.scrollIntoViewIfNeeded();
    const box = (await door.boundingBox())!;
    const x = box.x + box.width * 0.42,
      y = box.y + box.height * 0.64;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + 100, y, { steps: 6 });
    await page.mouse.up();
    await expect(page.locator("#result")).toContainText("한옥마을역사관");
    await expect(page.locator(".srOnly[role=status]")).toHaveText(
      "전주 한옥마을, 여자화장실에만 기록이 있어요",
    );
    await expect(page.locator(".paper")).toHaveText(
      /여자화장실에만\n기록이 있어요/,
    );
    await expect(page.locator(".nearest strong")).toHaveText(
      "한바탕국민체육센터",
    );
    if (width < 721) {
      const arms = (await page.locator(".arms").boundingBox())!;
      const next = (await page.locator(".nextRow .next").boundingBox())!;
      expect(
        Math.abs(arms.y + arms.height / 2 - next.y - next.height / 2),
      ).toBeLessThan(2);
    }
    await expect(page.locator("#result .answerCount")).toContainText(
      "화장실을 따로 묻지 않은 나들이 질문에 이곳을 추천한 답 24편 중 남자화장실을 말한 답은 0편",
    );
    expect(await page.evaluate(() => document.body.scrollWidth)).toBe(width);
    const map = await page
      .locator("#result .tools .actions a")
      .first()
      .boundingBox();
    const share = await page
      .locator("#result .originalTools button")
      .first()
      .boundingBox();
    expect(map!.width).toBeGreaterThan(share!.width * 2);
    await expect(page.getByText("근거 질문 보기", { exact: true })).toHaveCount(
      1,
    );
    await expect(page.getByText("다른 장소 찾기", { exact: true })).toHaveCount(
      1,
    );
    await page.waitForTimeout(1200);
    await expect(page.locator(".door")).toHaveCSS("visibility", "hidden");
    await page.screenshot({
      path: test.info().outputPath("open" + width + ".png"),
    });
    await expect(page.getByText(/라라쥬 동물원/).first()).toBeVisible();
  });
test("아이 안은 팔과 이번 주말 목록 유지", async ({ page }) => {
  await page.clock.setFixedTime(new Date("2027-01-02T08:00:00+09:00"));
  await page.goto("/");
  await page.getByRole("button", { name: /밀어서/ }).tap();
  const save = page.getByRole("button", { name: "이번 주말에 담기" });
  const right = (await save.boundingBox())!.x;
  await page.getByRole("button", { name: "오른팔" }).tap();
  expect((await save.boundingBox())!.x).toBeLessThan(right - 20);
  await page.locator(".scene").tap();
  const ticks = (await page.locator(".ticks").boundingBox())!;
  const label = (await page.locator(".promptText").boundingBox())!;
  expect(ticks.x).toBeGreaterThanOrEqual(label.x + label.width);
  await page.locator(".scene").tap();
  await save.tap();
  await expect(
    page.getByRole("button", { name: "1월 2일 토요일 10시 달력 받기" }),
  ).toBeVisible();
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.reload();
  const shortcut = page.locator(".weekendLinks a");
  await expect(shortcut).toHaveText("전주 한옥마을");
  const box = (await shortcut.boundingBox())!;
  expect(box.y).toBeGreaterThanOrEqual(0);
  expect(box.y + box.height).toBeLessThanOrEqual(page.viewportSize()!.height);
  await shortcut.tap();
  await expect(page.locator(".scene")).toHaveAttribute("aria-expanded", "true");
  await expect(page.locator("#result .primaryName")).toHaveText(
    "한옥마을역사관",
  );
  await page.locator(".brand").tap();
  await expect(page.getByRole("button", { name: "오른팔" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await page.getByRole("button", { name: /이번 주말 1/ }).tap();
  await expect(page.getByRole("dialog")).toContainText("전주 한옥마을");
  await page.getByRole("button", { name: "전주 한옥마을 빼기" }).tap();
  await expect(page.getByRole("dialog")).toContainText("아직 담은");
});
test("검색과 대안, 복사, 길찾기", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/");
  await page.getByRole("button", { name: /장소 변경/ }).tap();
  await page.getByRole("searchbox").fill("경주월드");
  await page
    .getByRole("dialog")
    .getByRole("link", { name: /경주월드/ })
    .tap();
  await page.getByRole("button", { name: /밀어서/ }).tap();
  await expect(page.locator(".paper")).toContainText("여자화장실에만");
  const result = page.locator("#result");
  await expect(result).toContainText("여자화장실에만");
  await expect(result.locator(".alternative").first()).toContainText(
    "남자화장실",
  );
  await expect(
    result.getByRole("link", { name: /경주월드.*길찾기/ }).first(),
  ).toHaveAttribute("href", /^https:\/\/map.naver.com/);
  await result.getByRole("button", { name: /문구 복사/ }).tap();
  await expect
    .poll(() => page.evaluate(() => navigator.clipboard.readText()))
    .toContain("설치");
  await result.getByRole("button", { name: "공유" }).tap();
  await expect
    .poll(() => page.evaluate(() => navigator.clipboard.readText()))
    .toContain("/p/");
});
test("키보드와 움직임 줄이기, 달력", async ({ page }) => {
  await page.clock.setFixedTime(new Date("2027-01-03T11:15:00+09:00"));
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/p/서울숲");
  await expect(page.locator(".memo q")).toContainText("서울숲");
  await page.locator(".scene").press("Enter");
  await expect(page.locator(".door")).toHaveCSS("transition-duration", "0s");
  await expect(page.locator("#result")).toContainText(
    "남자화장실에 기록이 있어요",
  );
  await page.locator(".scene").press("Space");
  await expect(page.locator("#result")).toBeEmpty();
  await page.locator(".scene").press("Space");
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "1월 3일 일요일 12시 달력" }).tap();
  const file = await download;
  expect(file.suggestedFilename()).toBe("서울숲.ics");
  expect(readFileSync(await file.path(), "utf8")).toContain(
    "DTSTART:20270103T030000Z",
  );
});
test("복도에서 여러 문을 열고 이름표로 이동한 뒤 지역 복원", async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await page.getByRole("button", { name: /장소 변경/ }).tap();
  await page.getByRole("button", { name: "지역", exact: true }).tap();
  const area = "경상북도 경주시";
  await page.getByRole("link", { name: area, exact: true }).tap();
  const hall = page.locator(".hall");
  const doors = hall.locator(".scene");
  await expect(hall.locator(".memo")).toHaveCount(0);
  expect((await doors.first().boundingBox())!.width).toBeCloseTo(240, 0);
  await doors.first().press("Enter");
  await doors.first().press("ArrowRight");
  await expect(doors.nth(1)).toBeFocused();
  await doors.nth(1).press("Space");
  await expect(hall.locator(".open")).toHaveCount(2);
  await expect(hall.getByText(/7곳 중 2곳 열었어요/)).toBeVisible();
  await expect(hall.locator(".door").first()).toHaveCSS(
    "transition-duration",
    "0s",
  );
  expect(await page.evaluate(() => document.body.scrollWidth)).toBe(360);
  const first = await hall.locator(".plate").first().innerText();
  const link = hall.locator("a.plate:not([role])").nth(1);
  const name = await link.innerText();
  await link.tap();
  await expect(page.locator(".picker")).toContainText(name);
  await page.locator(".nextRow .next").tap();
  await expect(page.locator(".picker")).not.toContainText(name);
  await page.locator(".brand").tap();
  await expect(page.locator(".picker")).toContainText(first);
  await page.reload();
  await expect(page.locator(".picker")).toContainText(area);
  await page.locator(".picker").tap();
  await expect(page.locator(".hit").first()).toContainText(area);
  await expect(page.locator(".hit .mini").first()).toBeVisible();
});
test("질문 복도에서 밀기와 옆 문 이동, 잘못된 주소에서 검색", async ({
  page,
}) => {
  await page.goto("/q/places-best-general");
  const hall = page.locator(".hall");
  const grip = hall.locator(".prompt").first();
  await grip.scrollIntoViewIfNeeded();
  const box = (await grip.boundingBox())!;
  const x = box.x + box.width / 2,
    y = box.y + box.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x - 72, y, { steps: 5 });
  await page.mouse.up();
  await expect(hall.locator(".open")).toHaveCount(1);
  await hall.getByRole("button", { name: "다음 문" }).tap();
  await expect
    .poll(() => hall.locator("ul").evaluate((el) => el.scrollLeft))
    .toBeGreaterThan(0);
  await expect(hall.locator("a.plate:not([role])")).toHaveCount(1);
  await page.goto("/p/없는장소");
  await expect(
    page.getByRole("heading", { name: "페이지를 찾을 수 없어요" }),
  ).toBeVisible();
  await page.locator("main").getByRole("button", { name: "장소 찾기" }).tap();
  await expect(page.getByRole("dialog")).toBeVisible();
});
test("넓은 화면 복도에서 이름표를 눌러도 초점이 남는다", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 880 });
  await page.goto("/q/places-best-general");
  const hall = page.locator(".hall");
  const scene = hall.locator(".scene").first();
  const width = (await scene.boundingBox())!.width;
  expect(1280 / width).toBeGreaterThanOrEqual(4);
  expect(1280 / width).toBeLessThanOrEqual(5);
  const plate = hall.locator(".plate").first();
  await plate.press("Enter");
  await expect(plate).toBeFocused();
  await expect(scene).toHaveAttribute("aria-expanded", "true");
});
test("휴대폰에서 빠르고 비스듬하게 밀어도 문이 열리고, 위아래로는 화면이 넘어간다", async ({
  browser,
}) => {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  });
  const page = await context.newPage();
  const cdp = await context.newCDPSession(page);
  // 실제 손가락처럼 브라우저의 화면 넘기기 판단을 거치는 입력을 보낸다.
  const swipe = async (dx: number, dy: number, speed: number) => {
    const box = (await page.locator(".scene").first().boundingBox())!;
    await cdp.send("Input.synthesizeScrollGesture", {
      x: Math.round(box.x + box.width * 0.62),
      y: Math.round(box.y + box.height * 0.68),
      xDistance: dx,
      yDistance: dy,
      speed,
      gestureSourceType: "touch",
      preventFling: true,
    });
  };
  for (const [dx, dy, speed] of [
    [-130, 0, 800],
    [-130, 8, 3000],
    [-130, 40, 1200],
    [-130, -40, 1200],
  ]) {
    await page.goto("/p/전주%20한옥마을");
    await page.locator(".scene").first().waitFor();
    await swipe(dx, dy, speed);
    await expect(page.locator(".scene").first()).toHaveClass(/open/);
  }
  await page.goto("/p/전주%20한옥마을");
  await swipe(0, -300, 1200);
  await expect(page.locator(".scene").first()).not.toHaveClass(/open/);
  expect(await page.evaluate(() => scrollY)).toBeGreaterThan(100);
  await context.close();
});

test("받은 AI 답을 붙여 넣어 두드리고, 대답한 곳을 목록에서 담는다", async ({
  page,
  context,
}) => {
  await page.clock.setFixedTime(new Date("2027-01-02T10:00:00+09:00"));
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/");
  await page.getByRole("link", { name: "내가 받은 AI 답 두드리기" }).tap();
  await page.locator('[data-ready="true"]').waitFor();
  await page.evaluate(() =>
    navigator.clipboard.writeText(
      "아이와 가기 좋은 곳은 서울숲, 전주 한옥마을, 에버랜드예요.",
    ),
  );
  await page.getByRole("button", { name: "복사한 답 붙여 넣기" }).tap();
  await expect(page.locator(".answerDoor")).toHaveCount(3);
  await expect(page.getByRole("slider", { name: "갈 시각" })).toHaveValue(
    "600",
  );
  await page.getByRole("button", { name: "똑똑 두드리기" }).tap();
  await expect(page.locator(".answerStatus")).toContainText(
    "아빠에게 1곳이 대답해요",
  );
  await page.getByRole("button", { name: "에버랜드 문 빼기" }).tap();
  await expect(page.locator(".answerDoor")).toHaveCount(2);
  await expect(page.locator(".answerStatus")).toContainText(
    "아빠에게 1곳이 대답해요",
  );
  await page.getByRole("button", { name: "서울숲 이번 주말에 담기" }).tap();
  await expect(page.getByRole("button", { name: "이번 주말 1" })).toBeVisible();
  await page.goto("/");
  await expect(page.locator(".weekendLinks a")).toHaveText("서울숲");
  await page.getByText("두드리지 않고 39곳 기록 보기").tap();
  await expect(page.locator(".answerRecord")).toHaveCount(39);
  await expect(
    page.locator(".answerRecord .answerMap", { hasText: "대신 갈 곳" }),
  ).toHaveCount(16);
});

test("밤에 닫는 문을 누르면 그때 여는 남자화장실로 이어진다", async ({
  page,
}) => {
  await page.clock.setFixedTime(new Date("2027-01-01T09:00:00+09:00"));
  await page.goto("/");
  await page.getByRole("button", { name: "똑똑 두드리기" }).click();
  await page.getByRole("slider", { name: "갈 시각" }).fill("1380");
  const shut = page.locator('.answerDoor[data-state="closed"]');
  await expect(shut).toHaveCount(8);
  await shut.first().click();
  const result = page.locator("#result");
  await expect(result.locator("h2")).toHaveText("토요일 밤 11시에는 닫아요");
  await expect(result.locator("h2")).toBeInViewport();
  await expect(
    result.getByText("토요일 밤 11시에 여는 곳이에요."),
  ).toBeVisible();
});
