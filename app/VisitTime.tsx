"use client";

import { useEffect, useMemo, useState } from "react";
import national from "@/data/national.json";
import {
  hours,
  isOpen,
  koreaNow,
  timeText,
  nextSaturday,
  shift,
  visitHash,
  intervalText,
  weekendText,
} from "@/lib/hours";
import type { Kind } from "@/lib/core";
import type { Standing } from "@/lib/own";

const steps = Array.from({ length: 33 }, (_, i) => 420 + 30 * i);
const days = ["지금", "토요일", "일요일"] as const;
type Mode = (typeof days)[number];
// 같은 문도 누가 두드리느냐에 따라 열리거나 닫혀 있다.
export type Who = "dad" | "mom";
export const people = {
  dad: { name: "아빠", room: "남자화장실" },
  mom: { name: "엄마", room: "여자화장실" },
} as const;
export const partner = (who: Who): Who => (who === "dad" ? "mom" : "dad");
export type VisitRecord = Standing & {
  // other는 상대가 쓰는 화장실에만 교환대 기록이 있다는 뜻이다.
  state:
    "open" | "untimed" | "closed" | "other" | "none" | "unknown" | "missing";
  // 이 시각에 상대에게는 열리지 않는 문
  alone?: boolean;
  schedule?: string;
};

function roomsFor(door: Standing, who: Who) {
  if (who === "mom") return door.moms ?? [];
  if (door.kind !== "men") return [];
  return door.rooms?.length
    ? door.rooms
    : [{ name: door.room, date: door.date, h: door.h, d: door.d }];
}

export function useVisitTime(doors: Standing[], who: Who) {
  const [now, setNow] = useState<Date | null>(null);
  const [mode, setMode] = useState<Mode>("토요일");
  const [picked, setPicked] = useState(600);
  const [sliding, setSliding] = useState(false);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    function tick() {
      clearTimeout(timer);
      const current = new Date();
      setNow(current);
      timer = setTimeout(tick, 60000 - (+current % 60000));
    }
    // 주말 낮에 밖에서 열면 지금이, 밤이나 이른 아침이면 다음 나들이가 궁금하다.
    const { day, minute } = koreaNow(new Date());
    const late = minute >= 1260;
    if (day === 6) setMode(late ? "일요일" : minute < 420 ? "토요일" : "지금");
    if (day === 0 && !late) setMode(minute < 420 ? "일요일" : "지금");
    tick();
    document.addEventListener("visibilitychange", tick);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", tick);
    };
  }, []);
  const clock = now ?? new Date(national.received);
  const { day, date, minute } = koreaNow(clock);
  // 일요일에 고르는 토요일은 어제가 아니라 다음 토요일이다.
  const saturday = shift(
    nextSaturday(clock),
    day === 0 && mode === "토요일" ? 7 : 0,
  );
  const sunday = shift(saturday, 1);
  const live = mode === "지금";
  const when = live ? date : mode === "토요일" ? saturday : sunday;
  const value = live ? minute : picked;
  const label = live
    ? `지금(${"일월화수목금토"[day]}요일 ${timeText(value)})`
    : mode + " " + timeText(value);

  const schedules = useMemo(() => {
    const read = (who: Who) =>
      doors.map((door) =>
        roomsFor(door, who).map((room) => ({
          room,
          intervals: hours(room, when),
        })),
      );
    return { dad: read("dad"), mom: read("mom") };
  }, [doors, when]);
  const openAt = (list: (typeof schedules)[Who][number], minute: number) =>
    list.some(({ intervals }) => isOpen(intervals, minute));
  const counts = useMemo(
    () =>
      steps.map(
        (step) => schedules[who].filter((list) => openAt(list, step)).length,
      ),
    [schedules, who],
  );
  const theirs = schedules[partner(who)];

  // 한 곳이라도 열면 대답하고, 모두 닫는다고 확인될 때만 달을 그린다.
  const selected = doors.map((door, i): VisitRecord => {
    const list = schedules[who][i];
    if (!list.length)
      return {
        ...door,
        state:
          door.kind === "men" || door.kind === "women" ? "other" : door.kind,
      };
    const { room, intervals } =
      list.find(({ intervals }) => isOpen(intervals, value)) ??
      list.find(({ intervals }) => intervals === null) ??
      list[0];
    const state =
      intervals === null
        ? "untimed"
        : isOpen(intervals, value)
          ? "open"
          : "closed";
    const schedule =
      live && day !== 6 && day !== 0
        ? "오늘 " + intervalText(intervals)
        : weekendText(room, saturday);
    return {
      ...door,
      room: room.name,
      date: room.date,
      h: room.h,
      d: room.d,
      state,
      alone:
        state === "open" &&
        theirs[i].every(
          ({ intervals }) => intervals !== null && !isOpen(intervals, value),
        ),
      schedule,
    };
  });
  const states = selected.map((door) => door.state);
  const count = states.filter((state) => state === "open").length;
  const other = theirs.filter((list) => openAt(list, value)).length;
  function select(next: Mode) {
    if (next === "지금") setNow(new Date());
    setMode(next);
  }
  function slide(step: number) {
    if (live) setMode(day === 0 ? "일요일" : "토요일");
    setPicked(step);
  }
  const answered = selected
    .filter(
      (_, i): _ is VisitRecord & { kind: Kind } => schedules[who][i].length > 0,
    )
    .sort((a, b) => Number(b.state === "open") - Number(a.state === "open"));
  return {
    states,
    selected,
    sliding,
    answered,
    other,
    hash: visitHash({
      date: when,
      minute: value,
      ...(who === "mom" && { mom: true as const }),
    }),
    control: { mode, label, value, count, counts, select, slide, setSliding },
  };
}

export function VisitTime({
  mode,
  label,
  value,
  count,
  counts,
  select,
  slide,
  setSliding,
}: ReturnType<typeof useVisitTime>["control"]) {
  const max = Math.max(1, ...counts);
  const step = Math.floor(value / 30) * 30;
  return (
    <div className="visitTime">
      <div className="visitDays" role="group" aria-label="요일 선택">
        <b>갈 시각</b>
        {days.map((day) => (
          <button
            key={day}
            aria-pressed={mode === day}
            onClick={() => select(day)}
          >
            {day}
          </button>
        ))}
      </div>
      <div className="visitBars" aria-hidden="true">
        {counts.map((n, i) => (
          <i
            key={steps[i]}
            data-chosen={(step === steps[i] && value <= 1380) || undefined}
            style={{ height: (n / max) * 100 + "%" }}
          />
        ))}
      </div>
      <input
        type="range"
        min={420}
        max={1380}
        step={30}
        value={Math.min(1380, Math.max(420, step))}
        aria-label="갈 시각"
        aria-valuetext={label + ", 등록 기록상 " + count + "곳 열림"}
        onPointerDown={(e) => e.currentTarget.focus({ preventScroll: true })}
        onFocus={() => setSliding(true)}
        onBlur={() => setSliding(false)}
        onChange={(e) => slide(e.currentTarget.valueAsNumber)}
      />
      <div className="visitScale">
        <span>오전 7시</span>
        <b>
          {timeText(value)} · 열림 {count}곳
        </b>
        <span>밤 11시</span>
      </div>
    </div>
  );
}
