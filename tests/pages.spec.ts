import { test, expect } from "@playwright/test";
import places from "../data/places.json" with { type: "json" };
import saved from "../data/questions.json" with { type: "json" };
const regions = new Set(places.map((p) => p.region));
import { pathFor, regionPath } from "../lib/core";
test("첫 HTML, 사이트맵, OG 이미지", async ({ request }) => {
  const map = await (await request.get("/sitemap.xml")).text();
  for (const path of [
    ...places.map((p) => pathFor(p.name)),
    ...[...regions].map(regionPath),
    ...saved.map((q) => "/q/" + q.slug),
  ])
    expect(map).toContain(path);
  for (const [path, word] of [
    [pathFor("서울숲"), "방문자센터"],
    [regionPath("서울특별시 성동구"), "서울숲"],
    ["/q/entertainment-best-general-14", "라라쥬"],
  ]) {
    const res = await request.get(path);
    expect(res.ok()).toBeTruthy();
    const html = (await res.text()).split("<script>self.__next_f")[0];
    expect(html).toContain(word);
    expect(html).toMatch(/<title>[^<]+/);
    expect(html).toContain('name="description"');
    const image = html.match(/property="og:image" content="([^"]+)"/)![1];
    const result = await request.get(new URL(image).pathname);
    expect(result.headers()["content-type"]).toContain("image/png");
  }
});
