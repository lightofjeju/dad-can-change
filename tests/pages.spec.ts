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
    ["/", "서울숲"],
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
      expect(html).toContain("Gemini 3.5 Flash Lite");
      expect(html).toContain("이번 주에 새로 추천된 곳");
    }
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
