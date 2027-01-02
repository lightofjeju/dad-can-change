import test from "node:test";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { AsyncLocalStorage } from "node:async_hooks";
import { renderToStaticMarkup } from "react-dom/server";
import { JSDOM } from "jsdom";
import slugs from "../data/genrank-slugs.json";
import { Shell } from "../app/Shell";
import { lookup, places, saved, regions } from "../lib/catalog";
import { labels, pathFor, source } from "../lib/core";
import { weekLabel, period, oldRecord, tally } from "../lib/measurement";

// 서버 전용 표시에는 Next와 같은 조건을 쓰고 React DOM은 Node에서 직접 렌더링한다.
Object.assign(globalThis, { AsyncLocalStorage });
const hooks = registerHooks({
  resolve(s, c, next) {
    return next(
      s,
      s === "server-only"
        ? { ...c, conditions: [...c.conditions, "react-server"] }
        : c,
    );
  },
});
delete process.env.DATA_GO_KR_KEY;
delete process.env.GENRANK_API_KEY;
const { Destination, Directory } = await import("../app/content");
const { info, metadata } = await import("../lib/meta");
const { GET: image } = await import("../app/image/[kind]/[slug]/route");
const { GET: fact } = await import("../app/image/fact/route");
const { shareImage } = await import("../app/ShareImage");
const { default: sitemap } = await import("../app/sitemap");
const { towns } = await import("../lib/towns");
hooks.deregister();
function html(element: React.ReactNode) {
  return renderToStaticMarkup(
    <Shell entries={[]} questions={[]} regions={[]}>
      {element}
    </Shell>,
  );
}
const request = new Request("http://localhost/");
function picture(kind: string, slug: string) {
  return image(request, { params: Promise.resolve({ kind, slug }) });
}
async function png(response: Response) {
  assert.match(response.headers.get("content-type")!, /image\/png/);
  assert.match(response.headers.get("cache-control")!, /no-store/);
  const bytes = Buffer.from(await response.arrayBuffer());
  assert.deepEqual(
    [bytes.readUInt32BE(16), bytes.readUInt32BE(20)],
    [1200, 630],
  );
  return bytes;
}
test("한국 시각 일요일과 자료 기준일 경계, 누락된 질문 수", () => {
  const sunday = Date.parse("2027-01-02T15:00:00Z");
  assert.equal(weekLabel("2026-12-27", sunday - 1), "이번 주");
  assert.equal(weekLabel("2026-12-27", sunday), "2026-12-27 주");
  assert.equal(oldRecord("2026-01-03", sunday), false);
  assert.equal(oldRecord("2026-01-02", sunday), true);
  assert.equal(period(saved.slice(0, -1)).count, 13);
  assert.deepEqual(tally(places), { men: 53, women: 40, none: 33, unknown: 0 });
});
test("첫 HTML의 첫 문장, 질문 연결, 새 문, 집계와 공유 그림", async () => {
  const body = html(
    await Destination({ place: lookup.get("전주 한옥마을")!, home: true }),
  );
  assert.ok(
    body.includes(
      "AI가 추천한 나들이 장소 가운데 공중화장실 자료와 대조한 126곳 중 73곳은 남자화장실에 교환대 기록이 없어요",
    ),
  );
  const doc = new JSDOM(body).window.document;
  assert.equal(doc.querySelectorAll("h1").length, 1);
  assert.equal(
    doc.querySelector("h1")?.textContent,
    "AI가 추천한 39곳, 아빠도 기저귀를 갈 수 있을까?",
  );
  assert.equal(
    doc.querySelector(".answerQuestion q")?.textContent,
    "가족이 가기 좋은 명소는?",
  );
  const scene = doc.querySelector(".answerScene")!;
  assert.equal(scene.querySelectorAll(".answerDoor").length, 39);
  assert.equal(scene.querySelectorAll(".answerDoor[data-state]").length, 0);
  assert.match(
    scene.querySelector(".answerStatus")!.textContent,
    /토요일 오전 10시에 두드려 보세요/,
  );
  assert.equal(
    scene.querySelector('input[type="range"]')?.getAttribute("value"),
    "600",
  );
  assert.match(
    doc.querySelector(".answerTotal h2")!.textContent,
    /AI 답 318편 중 남자화장실을 말한 답은 0편/,
  );
  assert.equal(doc.querySelectorAll(".nightBars i").length, 48);
  // 숫자 옆에 그 숫자를 만든 장소와 두 원본이 함께 있다.
  assert.match(
    doc.querySelector(".pairBars")!.textContent,
    /엄마 여자화장실 91곳.*아빠 남자화장실 53곳/,
  );
  const records = [...doc.querySelectorAll(".momOnly li")];
  assert.equal(records.length, 5);
  for (const li of records) {
    const place = lookup.get(li.querySelector("a")!.textContent!)!;
    assert.ok(place.rooms.every((r) => r.kind !== "men"));
    assert.match(li.textContent!, /추천한 답 \d+편.*기준일 \d{4}-\d\d-\d\d/);
    assert.ok(li.querySelector('a[href*="/ko-kr/e/"]'));
    assert.ok(li.querySelector('a[href*="/ko-kr/q/"]'));
  }
  assert.match(
    doc.querySelector(".answerTotal")!.textContent,
    /4,057곳 중 토요일 오후 3시에 연다고 적힌 곳은 [\d,]+곳, 밤 10시에는 [\d,]+곳이에요/,
  );
  assert.ok(
    scene.querySelector('a[href="' + source("attractions-families-ko") + '"]'),
  );
  assert.equal(scene.querySelectorAll('a[href*="/ko-kr/e/"]').length, 39);
  assert.match(scene.textContent, /행정안전부.*기준일/);
  assert.equal(
    doc.querySelector(".answerTotal details:last-child summary")?.textContent,
    "집계한 질문 14개",
  );
  assert.equal(
    doc.querySelectorAll('.answerTotal details:last-child a[href*="/ko-kr/q/"]')
      .length,
    14,
  );
  for (const row of doc.querySelectorAll(".fresh > div > div")) {
    const name = decodeURIComponent(
      row.querySelector('a[href^="/p/"]')!.getAttribute("href")!.slice(3),
    );
    const entity = (slugs as Record<string, string>)[name];
    assert.ok(
      row.querySelector(
        'a[href="https://www.genrank.com/ko-kr/e/' +
          encodeURIComponent(entity) +
          '"]',
      ),
    );
    assert.ok(row.querySelector('a[href*="/ko-kr/q/"]'));
  }
  assert.ok(
    body.indexOf("AI가 새로 추천한 곳 12곳") > 0 &&
      body.indexOf("AI가 새로 추천한 곳 12곳") <
        body.indexOf('class="wrap evidence"'),
  );
  for (const slug of new Set(saved.map((q) => q.slug)))
    assert.ok(body.includes(source(slug)));
  for (const word of [
    "화장실을 따로 묻지 않은 나들이 질문 14개의 답",
    "등록 기록 9,834건",
    "2026-12-31",
    "근거 질문 보기",
    "/image/fact",
  ])
    assert.ok(body.includes(word), word);
  assert.doesNotMatch(body, /저장본|질문 14개 기준/);
  assert.ok(
    body.replace(/<\/?time>/g, "").includes("GenRank 4주 측정(2026-12-27까지)"),
  );
  assert.equal(body.match(/남자화장실을 말한 답은/g)?.length, 1);
  assert.match(
    (await metadata("home", "main")).description!,
    /화장실을 따로 묻지 않은 나들이 질문 14개의 답 318편/,
  );
  await png(await fact());
});
test("질문 전환은 대조한 장소가 다섯 곳 이상인 질문으로만 연결해요", async () => {
  const questions = [...new Set(saved.map((q) => q.slug))].map((slug) => {
    const rows = saved.filter((q) => q.slug === slug);
    const matches = new Set(
      rows
        .flatMap((q) => q.names.map((n) => lookup.get(n)?.name))
        .filter(Boolean),
    );
    return { slug, matches };
  });
  const options = questions
    .filter((q) => q.matches.size >= 5)
    .map((q) => "/q/" + q.slug);
  for (const { slug, matches } of questions) {
    const doc = new JSDOM(html(await Directory({ kind: "q", slug }))).window
      .document;
    const scene = doc.querySelector(".answerScene")!;
    const text = saved.find((q) => q.slug === slug)!.text;
    if (matches.size) {
      assert.equal(scene.querySelector(".answerQuestion q")?.textContent, text);
      assert.ok(
        scene.querySelector("h1")?.textContent?.includes(matches.size + "곳"),
      );
    } else {
      // 대조한 곳이 없을 뿐 AI가 추천하지 않은 것은 아니다.
      assert.equal(scene.querySelector("h1")?.textContent, text);
      assert.ok(doc.querySelector("#unchecked"));
    }
    assert.equal(
      scene.querySelector(".answerOrigin > a")?.getAttribute("href"),
      source(slug),
    );
    assert.deepEqual(
      [...scene.querySelectorAll('.answerOrigin a[href^="/q/"]')].map((a) =>
        a.getAttribute("href"),
      ),
      options,
    );
    const doors = [...scene.querySelectorAll(".answerDoor")];
    assert.equal(doors.length, matches.size);
    assert.deepEqual(
      new Set(
        doors.map((a) => decodeURIComponent(a.getAttribute("href")!.slice(3))),
      ),
      matches,
    );
    assert.equal(!!scene.querySelector(".answerKnock"), matches.size > 0);
  }
});
test("지역·질문의 저장본 복도와 공유 그림", async () => {
  for (const [kind, slug] of [
    ["r", "경상북도 경주시"],
    ["q", "places-best-general"],
  ]) {
    const body = html(await Directory({ kind, slug }));
    assert.match(body, /<time>2026-12-31<\/time>에 받은 자료/);
    assert.match(body, /\d+곳 중 0곳 열었어요/);
    assert.doesNotMatch(body, /class="memo"/);
    await png(await picture(kind, slug));
  }
});
test("모든 장소와 지역, 질문의 첫 HTML과 메타데이터", async () => {
  const pages = [
    ...places.map((p) => ["p", p.name]),
    ...regions.map((r) => ["r", r]),
    ...[...new Set(saved.map((q) => q.slug))].map((q) => ["q", q]),
  ];
  const urls = new Set();
  for (const [kind, slug] of pages) {
    const body = html(
      kind === "p"
        ? await Destination({ place: lookup.get(slug)! })
        : await Directory({ kind, slug }),
    );
    const meta = await metadata(kind, slug);
    assert.ok(meta.title && meta.description && meta.openGraph?.images, slug);
    assert.ok(
      body.includes("https://www.genrank.com/ko-kr/q/") &&
        body.includes("측정 주"),
      slug,
    );
    if (kind !== "q") assert.ok(body.includes("행정안전부 기준일"), slug);
    urls.add(meta.alternates?.canonical);
  }
  assert.equal(urls.size, 213);
});
test("모든 별칭은 정식 장소로 영구 이동", async () => {
  for (const [alias, p] of lookup) {
    if (alias === p.name) continue;
    await assert.rejects(
      info("p", encodeURIComponent(alias)),
      (e: { digest: string }) =>
        e.digest.includes(";" + pathFor(p.name) + ";308;"),
    );
  }
});
test("당일 변경된 화장실은 본문·메타·공유 PNG에 같이 반영", async (t) => {
  const p = lookup.get("1100고지")!;
  const cache = new Map();
  Object.assign(globalThis, {
    __incrementalCache: {
      generateSimpleCacheKey: async (k: string) => k,
      get: async (k: string) => cache.get(k),
      set: async (k: string, value: unknown) => cache.set(k, { value }),
    },
  });
  process.env.DATA_GO_KR_KEY = "test";
  const r = p.rooms[0];
  const calls = t.mock.method(globalThis, "fetch", async () =>
    Response.json({
      data: [
        {
          MNG_NO: r.id,
          RSTRM_NM: r.name,
          DAT_CRTR_YMD: "2027-01-01",
          DIAP_EXCHCON_EN: "Y",
          DIAP_EXCHCON_PLC: "남자화장실",
        },
      ],
    }),
  );
  const body = html(await Destination({ place: p }));
  assert.ok(body.includes(labels.men));
  assert.ok((await metadata("p", p.name)).description?.includes(labels.men));
  const actual = await png(await picture("p", p.name));
  const expected = await png(
    await shareImage(p.name, {
      ...p,
      rooms: [{ ...r, kind: "men", date: "2027-01-01" }],
    }),
  );
  assert.ok(actual.equals(expected));
  assert.equal(calls.mock.callCount(), 1);
});
test("동네별 첫 HTML과 공유 그림, 지역 복도에서 오는 길", async () => {
  const names = ["제주특별자치도 서귀포시", "서울특별시 마포구"];
  const pictures: Buffer[] = [];
  for (const slug of names) {
    const meta = await metadata("t", encodeURIComponent(slug));
    assert.ok(meta.description?.includes(slug));
    const path = "/t/" + encodeURIComponent(slug);
    assert.ok(meta.alternates?.canonical?.toString().endsWith(path));
    const body = html(await Directory({ kind: "t", slug }));
    assert.ok(body.includes(slug));
    assert.ok(body.includes("기준일"));
    assert.ok(body.includes("AI에게 다시 물을 때"));
    pictures.push(await png(await picture("t", slug)));
  }
  assert.ok(!pictures[0].equals(pictures[1]));
  for (const slug of regions) {
    const body = html(await Directory({ kind: "r", slug }));
    assert.match(body, /href="\/t\//, slug);
  }
});
test("홈의 동네 목록과 질문별 근거는 첫 HTML에서 확인할 수 있다", async () => {
  const home = html(
    await Destination({ place: lookup.get("전주 한옥마을")!, home: true }),
  );
  assert.ok(home.includes("남자화장실 교환대 기록이 0곳인 동네"));
  assert.ok(
    home.includes("/t/" + encodeURIComponent("제주특별자치도 서귀포시")),
  );
  const question = html(
    await Directory({ kind: "q", slug: "attractions-families-ko" }),
  );
  assert.equal(question.match(/<article>/g)?.length, 39);
  assert.equal(question.match(/<article><details>/g)?.length, 39);
  assert.match(question, /summary[^>]*>아직 확인하지 못한 곳/);
});
test("228개 동네의 제목과 설명, 공유 주소가 고유하고 사이트맵에 모두 실린다", async () => {
  const paths = new Set(sitemap().map((e) => e.url));
  const titles = new Set(),
    descriptions = new Set(),
    images = new Set();
  for (const town of towns) {
    const meta = await metadata("t", town.name);
    const canonical = String(meta.alternates?.canonical);
    assert.ok(paths.has(canonical), town.name);
    titles.add(meta.title);
    descriptions.add(meta.description);
    images.add(JSON.stringify(meta.openGraph?.images));
  }
  assert.deepEqual(
    [titles.size, descriptions.size, images.size],
    [228, 228, 228],
  );
});
