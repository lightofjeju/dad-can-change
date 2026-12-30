import { aliases } from "./names";
import {
  room,
  summarize,
  type Raw,
  type Result,
  type Room,
  type Question,
} from "./core";
export const notices = {
  missing: "조회 키가 없어 저장본을 보여 드려요.",
  empty: "조회 결과가 비어 있어 저장본을 보여 드려요.",
  slow: "응답이 늦어 저장본을 보여 드려요.",
  limit: "오늘 조회 한도를 다 써서 저장본을 보여 드려요.",
  offline: "연결하지 못해 저장본을 보여 드려요.",
  latest: "최신 자료를 확인했어요.",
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
      page: "1",
      perPage: "1",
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
    if (
      week <=
      value
        .map((q) => q.week)
        .sort()
        .at(-1)!
    )
      return { value, status: "latest" };
    const slugs = [...new Set(value.map((q) => q.slug))];
    const { results } = await request(
      "questions/results?language=ko&slugs=" + slugs.join(","),
    );
    const fresh = new Map<string, Question>();
    for (const r of (results || []) as Result[]) {
      if (
        !slugs.includes(r?.question?.slug) ||
        r.week_start !== week ||
        !r.question.text?.trim()
      )
        continue;
      const q = summarize(r, aliases);
      if (q.total && q.names.length) fresh.set(q.slug, q);
    }
    if (fresh.size !== slugs.length) throw "empty";
    const weeks = [...new Set(value.map((q) => q.week))].sort().slice(-3);
    return {
      value: [
        ...value.filter((q) => weeks.includes(q.week)),
        ...fresh.values(),
      ],
      status: "latest",
    };
  } catch (e) {
    return failure(value, e);
  }
}
