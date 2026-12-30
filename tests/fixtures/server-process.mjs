// 프로세스 사이에는 Next의 저장소 내용만 넘긴다. 중첩 캐시 판단은 설치된
// unstable_cache가 App Router 요청과 동일한 workAsyncStorage 안에서 한다.
import { AsyncLocalStorage } from "node:async_hooks";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
globalThis.AsyncLocalStorage = AsyncLocalStorage;
const require = createRequire(import.meta.url);
const {
  workAsyncStorage,
} = require("next/dist/server/app-render/work-async-storage.external");
const { edition, inspect } = await import("../../lib/server.ts");
const { week, count, entries, hour } = JSON.parse(readFileSync(0, "utf8"));
const data = new Map(entries);
const store = {
  route: "/",
  incrementalCache: {
    generateSimpleCacheKey: async (key) => key,
    get: async (key) => (data.has(key) ? { value: data.get(key) } : null),
    set: async (key, value) => data.set(key, value),
  },
};
Date.now = () => Date.parse(week + "T00:00:00Z") + hour * 3600000;
process.env.GENRANK_API_KEY = process.env.DATA_GO_KR_KEY = "test";
const calls = [];
globalThis.fetch = async (url) => {
  if (url.pathname.endsWith("runs"))
    return Response.json({ runs: [{ status: "completed", week_start: week }] });
  if (url.pathname.endsWith("results")) {
    const slugs = url.searchParams.get("slugs").split(",");
    return Response.json({
      results: slugs.slice(0, count).map((slug) => ({
        question: { slug, text: "나들이 장소" },
        week_start: week,
        responses: Array(3).fill({
          response_text: "서울숲",
          entities: [{ name: "서울숲" }],
        }),
      })),
    });
  }
  const id = url.searchParams.get("cond[MNG_NO::EQ]");
  calls.push(id);
  return Response.json({
    data: [
      {
        MNG_NO: id,
        RSTRM_NM: "화장실",
        DAT_CRTR_YMD: id === "a" ? "2026-01-01" : "2025-05-01",
        DIAP_EXCHCON_EN: "Y",
        DIAP_EXCHCON_PLC: "남자화장실",
      },
    ],
  });
};
const rooms = [
  {
    id: "a",
    ids: ["a", "b"],
    dates: { a: "2026-01-01", b: "2025-04-01" },
    date: "2026-01-01",
    kind: "none",
    name: "화장실",
    address: "서울특별시",
    road: "",
    dong: "",
    location: "",
    agency: "",
    phone: "",
  },
];
const result = await workAsyncStorage.run(store, async () => {
  const { value } = await edition();
  const weeks = Object.fromEntries(
    [...new Set(value.map((q) => q.week))].map((w) => [
      w,
      value.filter((q) => q.week === w).length,
    ]),
  );
  const checked = await inspect(rooms);
  await Promise.all(Object.values(store.pendingRevalidates ?? {}));
  return { weeks, calls, checked, entries: [...data] };
});
process.stdout.write(JSON.stringify(result));
