import { test, expect } from "@playwright/test";
import places from "../data/places.json" with { type: "json" };
import saved from "../data/questions.json" with { type: "json" };
import { pathFor, regionPath } from "../lib/core";

const paths = [
  "/",
  "/my",
  ...places.map((p) => pathFor(p.name)),
  ...Array.from(new Set(places.map((p) => p.region)), regionPath),
  ...new Set(saved.map((q) => "/q/" + q.slug)),
];
for (let n = 0; n < 4; n++) {
  test("모든 공개 주소의 첫 HTML 검사 " + (n + 1), async ({ request }) => {
    const titles = new Set<string>();
    for (const path of paths.filter((_, i) => i % 4 === n)) {
      const res = await request.get(path);
      expect(res.status(), path).toBe(200);
      const body = (await res.text()).replace(
        /<script\b[^>]*>[\s\S]*?<\/script>/g,
        "",
      );
      const title = body.match(/<title>([^<]+)<\/title>/)?.[1];
      expect(title, path).toBeTruthy();
      expect(titles.has(title!), path).toBeFalsy();
      titles.add(title!);
      expect(body, path).toContain("<main");
      expect(body, path).toContain('property="og:image"');
      expect(body, path).toContain('name="description"');
      expect(body, path).toContain("https://www.genrank.com/ko-kr/q/");
      expect(body, path).toContain("측정 주");
      if (!path.startsWith("/q/"))
        expect(body, path).toContain("행정안전부 기준일");
      await res.dispose();
    }
  });
}
