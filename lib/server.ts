import "server-only";
import { cache } from "react";
import { unstable_cache } from "next/cache";
import { after } from "next/server";
import { check, update, once, quota, type Read } from "./refresh";
import { saved } from "./catalog";
import type { Room, Question } from "./core";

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
function weekly(week: string, rows?: Question[]) {
  return unstable_cache(
    async () => {
      if (!rows) throw Error("저장 전");
      return rows;
    },
    ["week-v1", week],
    { revalidate: 35 * 86400 },
  )();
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
      return weekly(week).catch(() => []);
    }),
  );
  const rows = [
    ...new Map(
      [...state.last, ...recent.flat()].map((q) => [q.slug + q.week, q]),
    ).values(),
  ];
  const weeks = [...new Set(rows.map((q) => q.week))].sort().slice(-4);
  return rows
    .filter((q) => weeks.includes(q.week))
    .sort((a, b) => a.week.localeCompare(b.week));
}

export const edition = cache(async (): Promise<Read<Question[]>> => {
  const token = key(process.env.GENRANK_API_KEY);
  if (!token) return update(saved);
  const hour = String(Math.floor(Date.now() / 3600000));
  const result = state
    .questions(hour, () =>
      unstable_cache(
        async () => {
          const previous = await history();
          const data = await update(previous, token);
          if (data.status === "latest") {
            state.last = data.value;
            const newest = data.value.at(-1)!.week;
            if (newest !== previous.at(-1)!.week)
              await weekly(
                newest,
                data.value.filter((q) => q.week === newest),
              ).catch(() => {});
          }
          return data;
        },
        ["trip-v1", hour],
        { revalidate: 3600 },
      )(),
    )
    .catch(() => ({ value: state.last, status: "offline" as const }));
  const current = await Promise.race([
    result,
    new Promise<null>((resolve) => setTimeout(() => resolve(null), 1100)),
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
  const pending = Promise.all(
    rooms.map((r) => {
      const id = today + "-" + r.id;
      return state
        .toilet(id, () =>
          unstable_cache(
            async (): Promise<Read<Room>> => {
              if (!state.take(today)) return { value: r, status: "limit" };
              return check(r, token);
            },
            ["restroom-v1", id],
            { revalidate: 86400 },
          )(),
        )
        .catch(() => ({ value: r, status: "offline" as const }));
    }),
  );
  const reads = await Promise.race([
    pending,
    new Promise<null>((resolve) => setTimeout(() => resolve(null), 1250)),
  ]);
  if (!reads) {
    after(async () => {
      await pending;
    });
    return { rooms, statuses: ["slow" as const] };
  }
  return {
    rooms: reads.map((r) => r.value),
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
