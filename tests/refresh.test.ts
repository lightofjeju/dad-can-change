import test from "node:test";
import assert from "node:assert/strict";
import { update, check, quota, once, recentQuestions } from "../lib/refresh";
import { saved, places } from "../lib/catalog";
const base = places[0].rooms[0];
test("키가 없으면 요청을 만들지 않는다", async () => {
  let calls = 0;
  const get = async () => {
    calls++;
    return Response.json({});
  };
  assert.equal((await update(saved, undefined, get)).status, "missing");
  assert.equal((await check(base, "", get)).status, "missing");
  assert.equal(calls, 0);
});
test("요청 실패는 원본 보존, 원인별 안내", async () => {
  for (const [error, get] of Object.entries({
    empty: async () => Response.json({ runs: [], data: [] }),
    slow: async () => {
      throw new DOMException("", "TimeoutError");
    },
    limit: async () => new Response(null, { status: 429 }),
    offline: async () => {
      throw Error();
    },
  })) {
    const t = await check(base, "test", get),
      q = await update(saved, "test", get);
    assert.equal(t.status, error);
    assert.equal(q.status, error);
    assert.equal(t.value, base);
    assert.equal(q.value, saved);
  }
});
test("새 주를 추가하고 가장 오래된 주만 제외", async () => {
  const week = "2027-01-03";
  const x = await update(saved, "test", async (url) =>
    Response.json(
      url.pathname.endsWith("runs")
        ? { runs: [{ status: "completed", week_start: week }] }
        : {
            results: saved
              .filter((s) => s.week === "2026-12-27")
              .map((q) => ({
                question: q,
                week_start: week,
                responses: Array(3).fill({
                  model_id: "new-model",
                  response_text: "**서울숲**에는 남자화장실이 있어요.[2]",
                  entities: [{ name: "새 장소" }, { name: "서울숲" }],
                }),
              })),
          },
    ),
  );
  assert.equal(x.value.filter((q) => q.week === week).length, 14);
  assert.equal(
    x.value.some((q) => q.week === "2026-12-06"),
    false,
  );
  const answer = x.value.at(-1)!.answers[0];
  assert.deepEqual(
    [answer.model, answer.lines["서울숲"], answer.mentioned],
    ["new-model", "서울숲에는 남자화장실이 있어요.", true],
  );
  assert.ok(x.value.at(-1)?.names.includes("서울숲"));
});
test("응답이 세 편 미만인 질문은 앞 주를 유지하고 도착한 질문만 같은 주에 추가", async () => {
  const week = "2027-01-03";
  const previous = saved.filter((q) => q.week === "2026-12-27");
  const result = (q: (typeof previous)[number], count: number) => ({
    question: q,
    week_start: week,
    responses: [
      ...Array(count).fill({
        status: "ok",
        response_text: "서울숲",
        entities: [{ name: "서울숲" }],
      }),
      { status: "failed", response_text: "실패" },
      { status: "ok", response_text: " " },
    ],
  });
  const read = (rows: typeof previous, results: ReturnType<typeof result>[]) =>
    update(rows, "test", async (url) =>
      Response.json(
        url.pathname.endsWith("runs")
          ? { runs: [{ status: "completed", week_start: week }] }
          : { results },
      ),
    );
  const partial = await read(
    saved,
    previous.slice(1).map((q, i) => result(q, i === 0 ? 2 : 3)),
  );
  assert.equal(partial.status, "latest");
  assert.equal(partial.value.filter((q) => q.week === week).length, 12);
  const lastWeek = (rows: typeof previous, i: number) =>
    rows
      .filter((q) => q.slug === previous[i].slug)
      .map((q) => q.week)
      .sort()
      .at(-1);
  assert.equal(lastWeek(partial.value, 0), "2026-12-27");
  assert.equal(lastWeek(partial.value, 1), "2026-12-27");
  const late = await read(partial.value, [
    result(previous[0], 3),
    result(previous[2], 3),
  ]);
  assert.equal(late.value.filter((q) => q.week === week).length, 13);
  assert.equal(lastWeek(late.value, 0), week);
  assert.equal(lastWeek(late.value, 1), "2026-12-27");
  assert.deepEqual((await read(late.value, [])).value, late.value);
});
test("장기간 빠진 질문도 마지막 실제 측정 주만 남긴다", () => {
  const [a, b] = saved.filter((q) => q.week === "2026-12-27");
  const more = ["2027-01-03", "2027-01-10", "2027-01-17", "2027-01-24"].map(
    (week) => ({ ...a, week }),
  );
  const rows = recentQuestions([
    a,
    b,
    { ...b, week: "2026-12-20" },
    ...more,
    ...more,
  ]);
  assert.deepEqual(rows, [b, ...more]);
  const back = { ...b, week: "2027-01-24" };
  assert.deepEqual(recentQuestions([...rows, back]), [...more, back]);
});
test("관리번호가 맞고 저장본보다 오래되지 않았을 때만 적용", async () => {
  const read = (id: string, date = "2027-01-01") =>
    check(base, "test", async (u) => {
      assert.equal(u.searchParams.get("cond[MNG_NO::EQ]"), base.id);
      return Response.json({
        data: [
          {
            MNG_NO: id,
            RSTRM_NM: "갱신",
            DIAP_EXCHCON_EN: "Y",
            DIAP_EXCHCON_PLC: "남자화장실",
            DAT_CRTR_YMD: date,
            OPN_HR: "정시",
            OPN_HR_DTL: "09:00~18:00",
          },
        ],
      });
    });
  assert.equal((await read("other")).value, base);
  assert.equal((await read(base.id, "2000-01-01")).value, base);
  const fresh = (await read(base.id)).value;
  assert.deepEqual(
    [fresh.kind, fresh.h, fresh.d],
    ["men", "정시", "09:00~18:00"],
  );
});
test("동시 요청 병합과 날짜별 500회 제한", async () => {
  let calls = 0;
  const read = once<number>();
  await Promise.all(
    Array.from({ length: 10 }, () => read("a", async () => ++calls)),
  );
  assert.equal(calls, 1);
  const take = quota();
  for (let i = 0; i < 500; i++) assert.ok(take(1));
  assert.equal(take(1), false);
  assert.ok(take(2));
});
