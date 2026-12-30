import { aliases } from "./names";
import {
  room,
  summarize,
  type Raw,
  type Result,
  type Room,
  type Question,
} from "./core";
import national from "../data/national.json";
const fallback = `${national.received}에 받은 자료를 보여 드려요.`;
export const notices = {
  missing: "조회 키가 없어 " + fallback,
  empty: "조회 결과가 비어 있어 " + fallback,
  slow: "응답이 늦어 " + fallback,
  limit: "오늘 조회 한도를 다 써서 " + fallback,
  offline: "연결하지 못해 " + fallback,
  latest: "오늘 다시 조회했어요.",
};
export type Status = keyof typeof notices;
export type Read<T> = { value: T; status: Status };
type Get = (url: URL, init: RequestInit) => Promise<Response>;
export function quota() {
  let day = -1,
    count = 0;
  return (today: number) => {
    if (day !== today) {
      count = 0;
      day = today;
    }
    return ++count <= 500;
  };
}
export function once<T>() {
  const requests = new Map<string, Promise<T>>();
  return (key: string, run: () => Promise<T>) => {
    const pending = requests.get(key);
    if (pending) return pending;
    const promise = run().finally(() => requests.delete(key));
    requests.set(key, promise);
    return promise;
  };
}
async function json(get: Get, url: URL, key?: string) {
  const res = await get(url, {
    redirect: "error",
    cache: "no-store",
    headers: key ? { Authorization: "Bearer " + key } : {},
    signal: AbortSignal.timeout(key ? 15000 : 3500),
  });
  if (res.status === 429) throw "limit";
  if ([408, 504].includes(res.status)) throw "slow";
  const body = await res.text();
  if (
    /LIMITED_NUMBER_OF_SERVICE_REQUEST|<returnReasonCode>22<|"resultCode"\s*:\s*"22"|TOO_MANY_REQUESTS/i.test(
      body,
    )
  )
    throw "limit";
  if (!res.ok || res.headers.has("X-GenRank-Stale")) throw "offline";
  if (!body.trim()) throw "empty";
  return JSON.parse(body);
}
function failure<T>(value: T, error: unknown): Read<T> {
  const status =
    error === "limit" || error === "empty" || error === "slow"
      ? error
      : error instanceof Error &&
          ["TimeoutError", "AbortError"].includes(error.name)
        ? "slow"
        : "offline";
  return { value, status };
}
export async function check(
  value: Room,
  key?: string,
  get: Get = fetch,
): Promise<Read<Room>> {
  if (!key) return { value, status: "missing" };
  try {
    const url = new URL(
      "https://apis.data.go.kr/1741000/public_restroom_info_v2/info_v2",
    );
    url.search = new URLSearchParams({
      serviceKey: key,
      pageNo: "1",
      numOfRows: "1",
      returnType: "JSON",
      "cond[MNG_NO::EQ]": value.id,
    }).toString();
    const body = await json(get, url);
    const items =
      body?.data ?? body?.response?.body?.items?.item ?? body?.body?.items;
    const t: Raw = (Array.isArray(items) ? items : [items]).find(
      (row: Raw) => row?.MNG_NO === value.id,
    );
    if (
      !t?.RSTRM_NM ||
      !/^\d{4}-\d\d-\d\d$/.test(t.DAT_CRTR_YMD) ||
      t.DAT_CRTR_YMD < value.date ||
      !["Y", "N"].includes(t.DIAP_EXCHCON_EN)
    )
      throw "empty";
    const next = room(t);
    return {
      status: "latest",
      value: {
        ...next,
        address: next.address || value.address,
        road: next.road || value.road,
        dong: next.dong || value.dong,
      },
    };
  } catch (e) {
    return failure(value, e);
  }
}
// 같은 질문·측정 주는 한 번만 센다. 장기간 빠진 질문은 마지막으로
// 받은 주를 남겨 두되 이번 주의 응답으로 날짜를 바꾸지 않는다.
export function recentQuestions(rows: Question[]) {
  const unique = [
    ...new Map(rows.map((q) => [q.week + q.slug, q])).values(),
  ].sort((a, b) => a.week.localeCompare(b.week));
  const latest = new Map(unique.map((q) => [q.slug, q]));
  const weeks = new Set([...new Set(unique.map((q) => q.week))].slice(-4));
  return unique.filter((q) => weeks.has(q.week) || latest.get(q.slug) === q);
}

export async function update(
  value: Question[],
  key?: string,
  get: Get = fetch,
): Promise<Read<Question[]>> {
  if (!key) return { value, status: "missing" };
  const request = (path: string) =>
    json(get, new URL("https://www.genrank.com/api/v2/" + path), key);
  try {
    const { runs } = await request("runs?language=ko");
    const week = runs
      ?.filter(
        (r: { status: string; week_start: string }) =>
          r.status === "completed" && /^\d{4}-\d\d-\d\d$/.test(r.week_start),
      )
      .map((r: Result) => r.week_start)
      .sort()
      .at(-1);
    if (!week) throw "empty";
    const slugs = [...new Set(value.map((q) => q.slug))];
    const received = new Set(
      value.filter((q) => q.week === week).map((q) => q.slug),
    );
    if (value.some((q) => q.week > week) || received.size === slugs.length)
      return { value, status: "latest" };
    const { results } = await request(
      "questions/results?language=ko&slugs=" + slugs.join(","),
    );
    const fresh = new Map<string, Question>();
    for (const r of (results || []) as Result[]) {
      if (
        !slugs.includes(r?.question?.slug) ||
        r.week_start !== week ||
        received.has(r.question.slug) ||
        typeof r.question.text !== "string" ||
        !r.question.text.trim() ||
        !Array.isArray(r.responses)
      )
        continue;
      try {
        const q = summarize(r, aliases);
        if (q.total >= 3) fresh.set(q.slug, q);
      } catch {
        // 한 질문의 응답 형식이 달라져도 나머지는 갱신한다.
      }
    }
    if (!fresh.size) throw "empty";
    return {
      value: recentQuestions([...value, ...fresh.values()]),
      status: "latest",
    };
  } catch (e) {
    return failure(value, e);
  }
}
