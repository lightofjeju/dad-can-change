import { test, expect } from "@playwright/test";
import places from "../data/places.json" with { type: "json" };
import saved from "../data/questions.json" with { type: "json" };
const regions = new Set(places.map((p) => p.region));
import { classify, labels, pathFor, regionPath } from "../lib/core";
test("첫 HTML, 사이트맵, OG 이미지", async ({ request }) => {
  const map = await (await request.get("/sitemap.xml")).text();
  for (const path of [
    ...places.map((p) => pathFor(p.name)),
    ...[...regions].map(regionPath),
    ...saved.map((q) => "/q/" + q.slug),
  ])
    expect(map).toContain(path);
  for (const [path, word] of [
    ["/", "전주 한옥마을"],
    [pathFor("서울숲"), "방문자센터"],
    [regionPath("서울특별시 성동구"), "서울숲"],
    ["/q/entertainment-best-general-14", "라라쥬"],
  ]) {
    const res = await request.get(path);
    expect(res.ok()).toBeTruthy();
    const html = (await res.text()).replace(
      /<script\b[^>]*>[\s\S]*?<\/script>/g,
      "",
    );
    if (path === "/") {
      expect(html).toContain('class="picker"');
      expect(html).toContain("근거 질문 보기");
      expect(html).toContain("AI가 새로 추천한 곳");
    }
    // 장소 자료 옆에는 GenRank의 그 장소 페이지 링크가 첫 HTML부터 있다.
    expect(html).toContain("https://www.genrank.com/ko-kr/e/");
    if (path.startsWith("/r/") || path.startsWith("/q/")) {
      const key = decodeURIComponent(path.slice(3));
      const names = new Set(
        saved.filter((q) => q.slug === key).flatMap((q) => q.names),
      );
      const items = places.filter((p) =>
        path.startsWith("/r/")
          ? p.region === key
          : [p.name, ...p.aliases].some((n) => names.has(n)),
      );
      expect(html).toContain('class="hall"');
      const articles = html.match(/<article>[\s\S]*?<\/article>/g) ?? [];
      expect(articles.length).toBe(items.length);
      for (const p of items) {
        const article = articles.find((a) => a.includes(pathFor(p.name)));
        expect(article).toContain(
          labels[classify(p.rooms as { kind: keyof typeof labels }[])],
        );
      }
    }
    expect(html).toContain(word);
    expect(html).toMatch(/<title>[^<]+/);
    expect(html).toContain('name="description"');
    const image = html.match(/property="og:image" content="([^"]+)"/)![1];
    const result = await request.get(new URL(image).pathname);
    expect(result.headers()["content-type"]).toContain("image/png");
  }
});
test("별칭은 정식 주소로 보내고 집계 그림은 PNG로 제공한다", async ({
  request,
}) => {
  const res = await request.get(pathFor("어린이대공원"), { maxRedirects: 0 });
  expect(res.status()).toBe(308);
  expect(decodeURIComponent(res.headers().location)).toContain(
    "/p/서울어린이대공원",
  );
  const image = await request.get("/image/fact");
  expect(image.headers()["content-type"]).toContain("image/png");
  expect((await image.body()).length).toBeGreaterThan(10000);
});
