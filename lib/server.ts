import "server-only";
import { cache } from "react";
import { unstable_cache } from "next/cache";
import { after } from "next/server";
import {
  check,
  update,
  once,
  quota,
  recentQuestions,
  type Read,
} from "./refresh";
import { saved } from "./catalog";
import { mergeRooms, type Room, type Question } from "./core";

const day = () => Math.floor((Date.now() + 9 * 3600000) / 86400000);
function shared() {
  return {
    take: quota(),
    toilet: once<Read<Room>>(),
    questions: once<Read<Question[]>>(),
    last: saved,
  };
}
const root = globalThis as typeof globalThis & {
  dadData?: ReturnType<typeof shared>;
};
const state = (root.dadData ??= shared());
function key(s?: string) {
  return s?.trim() && !/[·…*]/.test(s) ? s.trim() : undefined;
}

// 새 프로세스도 이전 일요일에 확인한 답변을 이어서 쓸 수 있게 한다.
const weekKey = (offset: number) => {
  const sunday = day() - ((day() + 4) % 7) - offset * 7;
  return new Date(sunday * 86400000).toISOString().slice(0, 10);
};
function weekly(week: string, rows?: Question[], slug = "") {
  return unstable_cache(
    async () => {
      if (!rows) throw Error("저장 전");
      return rows;
    },
    ["week-v3", week, slug],
    { revalidate: 35 * 86400 },
  )();
}

// 최초 저장된 주간 캐시는 덮어쓸 수 없다. 그때 빠졌던 질문만
// 질문별 키로 보충한다. 끝내 오지 않으면 앞 주의 날짜와 답을 유지한다.
async function readWeek(week: string) {
  const batch = await weekly(week).catch(() => []);
  return Promise.all(
    batch.map(async (q) => {
      if (q.week === week) return q;
      const late = await weekly(week, undefined, q.slug).catch(() => []);
      return late[0] ?? q;
    }),
  );
}

async function saveWeek(rows: Question[]) {
  const week = rows.at(-1)!.week;
  const latest = new Map(rows.map((q) => [q.slug, q]));
  const batch = await weekly(week, [...latest.values()]);
  await Promise.all(
    batch.map(async (q) => {
      const next = latest.get(q.slug);
      if (q.week !== week && next?.week === week)
        await weekly(week, [next], q.slug);
    }),
  );
}

async function history() {
  const lastSaved = saved
    .map((q) => q.week)
    .sort()
    .at(-1)!;
  const recent = await Promise.all(
    [0, 1, 2, 3].map(async (offset) => {
      const week = weekKey(offset);
      if (week <= lastSaved) return [];
      return readWeek(week);
    }),
  );
  return recentQuestions([...state.last, ...recent.flat()]);
}

export const edition = cache(async (): Promise<Read<Question[]>> => {
  const token = key(process.env.GENRANK_API_KEY);
  if (!token) return update(saved);
  const hour = String(Math.floor(Date.now() / 3600000));
  const result = state
    .questions(hour, async () => {
      // Next는 unstable_cache 콜백 안에서 또 호출한 캐시의 읽기를 건너뛴다.
      const previous = await history();
      state.last = previous;
      const data = await unstable_cache(
        () => update(previous, token),
        ["trip-v3", hour],
        { revalidate: 3600 },
      )();
      state.last = data.value;
      const newest = data.value.at(-1)!.week;
      if (
        data.status === "latest" &&
        data.value.some(
          (q) =>
            q.week === newest &&
            !previous.some((p) => p.week === q.week && p.slug === q.slug),
        )
      )
        await saveWeek(data.value).catch(() => {});
      return data;
    })
    .catch(() => ({ value: state.last, status: "offline" as const }));
  const current = await Promise.race([
    result,
    new Promise<null>((resolve) =>
      setTimeout(() => resolve(null), 1100).unref(),
    ),
  ]);
  if (current) {
    state.last = current.value;
    return current;
  }
  after(async () => {
    await result;
  });
  return { value: state.last, status: "slow" };
});
export const inspect = cache(async (rooms: Room[]) => {
  const token = key(process.env.DATA_GO_KR_KEY);
  if (!token) return { rooms, statuses: ["missing" as const] };
  const today = day();
  const records = rooms.flatMap(({ ids, dates, ...room }) =>
    (ids ?? [room.id]).map((id) => ({
      ...room,
      id,
      date: dates?.[id] ?? room.date,
    })),
  );
  // 본문·메타·이미지 모두 같은 날짜의 조회 결과를 쓴다. 별도의 화면별
  // 타임아웃을 두지 않고 check의 요청 제한 시간과 실패 처리도 공유한다.
  const reads = await Promise.all(
    records.map((r) => {
      const id = today + "-" + r.id;
      return state
        .toilet(id, () =>
          unstable_cache(
            async (): Promise<Read<Room>> => {
              if (!state.take(today)) return { value: r, status: "limit" };
              return check(r, token);
            },
            ["restroom-v2", id],
            { revalidate: 86400 },
          )(),
        )
        .catch(() => ({ value: r, status: "offline" as const }));
    }),
  );
  return {
    rooms: mergeRooms(reads.map((r) => r.value)),
    statuses: [...new Set(reads.map((r) => r.status))],
  };
});
export function origin() {
  const domain =
    process.env.VERCEL_PROJECT_PRODUCTION_URL || process.env.VERCEL_URL;
  return domain && /^[a-z0-9.-]+$/i.test(domain)
    ? "https://" + domain
    : "http://localhost:3417";
}
