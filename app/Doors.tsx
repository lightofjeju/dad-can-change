"use client";
import { useState, useRef, useEffect } from "react";
import { labels, source, pathFor, type Kind, type Referral } from "@/lib/core";
import { Scene } from "./Scene";

export const reduce = () =>
  typeof matchMedia === "function" &&
  matchMedia("(prefers-reduced-motion: reduce)").matches;

export function Memo({ info }: { info: Referral }) {
  if (!info.slug) return null;
  const link = (
    <a
      className="source"
      href={source(info.slug)}
      title={info.text}
      target="_blank"
      rel="noreferrer"
    >
      {info.quote ? (
        <>GenRank 질문 · {info.week} 측정 주</>
      ) : (
        <>
          {info.text} · GenRank · {info.week} 측정 주
        </>
      )}
    </a>
  );
  return info.quote ? (
    <blockquote className="memo">
      <q>{info.quote}</q>
      <div>
        <b>{info.model}</b>
        {link}
      </div>
    </blockquote>
  ) : (
    link
  );
}
export function Count({ info }: { info: Referral }) {
  return info.total > 0 ? (
    <p className="answerCount">
      최근 4주 동안 이곳을 추천한 AI 답 {info.total}편 중 남자화장실이나
      교환대를 말한 답은 {info.mentioned}편이에요.
    </p>
  ) : null;
}
export function Door({
  kind,
  name,
  open,
  toggle,
  hall = false,
}: {
  kind: Kind;
  name: string;
  open: boolean;
  toggle: () => void;
  hall?: boolean;
}) {
  const [drag, move] = useState(0);
  const start = useRef<number | null>(null),
    skip = useRef(false);
  const id = encodeURIComponent(name).replaceAll("%", "_");
  function reset() {
    start.current = null;
    move(0);
  }
  return (
    <button
      className={"scene" + (open ? " open" : "")}
      aria-expanded={open}
      aria-controls={hall ? undefined : "result"}
      aria-label={
        (hall ? name + " · " : "") +
        (open ? "문 닫기" : "남자화장실 문 밀어서 열기")
      }
      onPointerDown={(e) => {
        if ((!e.isPrimary && e.pointerType === "touch") || e.button > 0) return;
        skip.current = false;
        if (open) return;
        start.current = e.clientX;
        e.currentTarget.setPointerCapture(e.pointerId);
      }}
      onPointerMove={(e) => {
        if (start.current !== null && !reduce())
          move(
            Math.min(
              1,
              Math.abs(e.clientX - start.current) /
                (e.currentTarget.clientWidth * 0.55),
            ),
          );
      }}
      onPointerCancel={reset}
      onPointerUp={(e) => {
        if (
          start.current !== null &&
          Math.abs(e.clientX - start.current) > 28
        ) {
          skip.current = true;
          toggle();
        }
        reset();
      }}
      onClick={(e) => {
        if (!skip.current || !e.detail) toggle();
        skip.current = false;
      }}
    >
      <Scene id={id} open={open} kind={kind} drag={drag} />
    </button>
  );
}

export type HallItem = {
  name: string;
  kind: Kind;
  info: Referral;
  date: string;
};
function HallDoor({ item }: { item: HallItem }) {
  const [open, set] = useState(false);
  const { name, kind, info, date } = item;
  return (
    <li>
      <div className="above">
        <Memo info={info} />
      </div>
      {open ? (
        <a className="plate" href={pathFor(name)}>
          {name}
        </a>
      ) : (
        <button className="plate" onClick={() => set(true)}>
          {name}
        </button>
      )}
      <Door
        name={name}
        kind={kind}
        open={open}
        toggle={() => set(!open)}
        hall
      />
      <div className="outcome" aria-live="polite">
        {open && (
          <>
            <strong>{labels[kind]}</strong>
            <Count info={info} />
            <small>행정안전부 기준일 {date}</small>
          </>
        )}
      </div>
    </li>
  );
}
export function Hall({
  items,
  region,
}: {
  items: HallItem[];
  region?: string;
}) {
  const track = useRef<HTMLUListElement>(null);
  useEffect(() => {
    if (region)
      try {
        localStorage.setItem("region", region);
      } catch {}
  }, [region]);
  if (!items.length) return null;
  function step(delta: number, focus: boolean) {
    const el = track.current;
    if (!el) return;
    const doors = Array.from(el.querySelectorAll<HTMLButtonElement>(".scene"));
    const stride =
      doors[1].getBoundingClientRect().left -
      doors[0].getBoundingClientRect().left;
    const i = focus
      ? doors.findIndex((d) =>
          d.parentElement?.contains(document.activeElement),
        )
      : Math.round(el.scrollLeft / stride);
    const dest = doors[Math.max(0, Math.min(doors.length - 1, i + delta))];
    if (focus) dest.focus({ preventScroll: true });
    dest.scrollIntoView({
      inline: "start",
      block: "nearest",
      behavior: reduce() ? "instant" : "smooth",
    });
  }
  return (
    <section className="hall" aria-label="남자화장실 복도">
      <div className="between">
        <p>
          {items.length > 1 ? "옆으로 넘겨 보세요. " : ""}노란 단추를 밀고
          이름표를 누르면 장소가 열려요.
        </p>
        {items.length > 1 && (
          <div>
            <button aria-label="이전 문" onClick={() => step(-1, false)}>
              ‹
            </button>
            <button aria-label="다음 문" onClick={() => step(1, false)}>
              ›
            </button>
          </div>
        )}
      </div>
      <ul
        ref={track}
        onKeyDown={(e) => {
          if (items.length > 1 && ["ArrowLeft", "ArrowRight"].includes(e.key)) {
            e.preventDefault();
            step(e.key === "ArrowLeft" ? -1 : 1, true);
          }
        }}
      >
        {items.map((item) => (
          <HallDoor key={item.name} item={item} />
        ))}
      </ul>
    </section>
  );
}
