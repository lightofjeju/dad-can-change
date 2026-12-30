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
    await page.screenshot({ path: ".cache/view" + width + ".png" });
    const door = page.getByRole("button", { name: /밀어서/ });
    const box = (await door.boundingBox())!;
    const x = box.x + box.width * 0.42,
      y = box.y + box.height * 0.64;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + 100, y, { steps: 6 });
    await page.mouse.up();
    await expect(page.locator("#result")).toContainText("방문자센터");
    await page.waitForTimeout(1200);
    await page.screenshot({ path: ".cache/open" + width + ".png" });
    await expect(page.getByText(/라라쥬 동물원/).first()).toBeVisible();
  });
test("아이 안은 팔과 이번 주말 목록 유지", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: /밀어서/ }).tap();
  const save = page.getByRole("button", { name: "이번 주말에 담기" });
  const right = (await save.boundingBox())!.x;
  await page.getByRole("button", { name: "오른팔" }).tap();
  expect((await save.boundingBox())!.x).toBeLessThan(right - 40);
  await save.tap();
  await page.reload();
  await expect(page.getByRole("button", { name: "오른팔" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await page.getByRole("button", { name: /이번 주말 1/ }).tap();
  await expect(page.getByRole("dialog")).toContainText("서울숲");
  await page.getByRole("button", { name: "빼기" }).tap();
  await expect(page.getByRole("dialog")).toContainText("아직 담은");
});
test("검색과 대안, 복사, 길찾기", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/");
  await page.getByRole("button", { name: /장소 변경/ }).tap();
  await page.getByRole("searchbox").fill("경주월드");
  await page.getByRole("link", { name: /경주월드/ }).tap();
  await page.getByRole("button", { name: /밀어서/ }).tap();
  const result = page.locator("#result");
  await expect(result).toContainText("여자화장실에만");
  await expect(result.locator(".alternative").first()).toContainText(
    "남자화장실",
  );
  await expect(
    result.getByRole("link", { name: "길찾기" }).first(),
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
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await page.locator(".scene").press("Enter");
  await expect(page.locator(".door")).toHaveCSS("transition-duration", "0s");
  await expect(page.locator("#result")).toContainText("남자화장실에 교환대");
  await page.locator(".scene").press("Space");
  await expect(page.locator("#result")).toBeEmpty();
  await page.locator(".scene").press("Space");
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "토요일 달력" }).tap();
  const file = await download;
  expect(file.suggestedFilename()).toBe("서울숲.ics");
  expect(readFileSync(await file.path(), "utf8")).toContain("T010000Z");
});
