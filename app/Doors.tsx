"use client";
import { useState, useRef, useEffect } from "react";
import { labels, pathFor, type Kind, type Referral } from "@/lib/core";
import { period, type Citation } from "@/lib/measurement";
import { Scene } from "./Scene";
import { Icon } from "./icons";
import { PlaceSource, QuestionSource } from "./PlaceSource";
import { usePhoneKnock } from "./usePhoneKnock";
import { KnockSound, playKnock } from "./KnockSound";

export const reduce = () =>
  typeof matchMedia === "function" &&
  matchMedia("(prefers-reduced-motion: reduce)").matches;

export function Memo({
  info,
  inline = false,
}: {
  info: Referral;
  inline?: boolean;
}) {
  if (!info.slug) return null;
  const note = (
    <>
      <div className="excerpt">
        {info.quote ? <q>{info.quote}</q> : info.text}{" "}
        {info.model && <b>{info.model}</b>}
      </div>
      <div className="memoOrigin">
        <QuestionSource slug={info.slug} text={info.text} />
        <small className="sourceDate">
          <time>{info.week}</time> 측정 주
        </small>
      </div>
    </>
  );
  return inline || !info.quote ? (
    note
  ) : (
    <blockquote className="memo">{note}</blockquote>
  );
}
export function Proof({
  rows,
  overall = false,
}: {
  rows: Citation[];
  overall?: boolean;
}) {
  const { weeks, latest, partial } = period(rows);
  if (!weeks.length) return null;
  return (
    <details className="proof">
      <summary>
        <small>
          {overall ? (
            <>
              GenRank {weeks.length}주 측정(<time>{latest}</time>까지){partial}{" "}
              ·{" "}
            </>
          ) : (
            <>
              측정 주{" "}
              {weeks.map((w, i) => (
                <time key={w}>
                  {i ? ", " : ""}
                  {i && weeks[i - 1].slice(0, 4) === w.slice(0, 4)
                    ? w.slice(5)
                    : w}
                </time>
              ))}
            </>
          )}
        </small>
        <span>근거 질문 보기</span>
      </summary>
      {[...new Set(rows.map((q) => q.slug))].map((slug) => {
        const group = rows
          .filter((q) => q.slug === slug)
          .sort((a, b) => b.week.localeCompare(a.week));
        return (
          <div key={slug}>
            {group[0].text}
            <small>
              {group.map((q, i) => (
                <time key={q.week}>
                  {i ? ", " : ""}
                  {q.week}
                </time>
              ))}
            </small>
            <QuestionSource slug={slug} text={group[0].text} />
          </div>
        );
      })}
    </details>
  );
}
export function Recommendation({
  name,
  showName = false,
  info,
  weeks,
}: {
  name: string;
  showName?: boolean;
  info: Referral;
  weeks: number;
}) {
  return (
    <div className="recommendation">
      <b>
        {showName && name + " · "}
        {info.total
          ? `AI 추천 · 최근 ${weeks}주 답 ${info.total}편에 나온 곳`
          : "최근 측정 주에는 추천 기록이 없어요"}
      </b>
      <PlaceSource name={name} />
      {info.week && (
        <small>
          <time>{info.week}</time> 측정 주
        </small>
      )}
    </div>
  );
}
export function Count({
  info,
  refs = [],
  proof = true,
}: {
  info: Referral;
  refs?: Citation[];
  proof?: boolean;
}) {
  return info.total > 0 && info.men !== undefined ? (
    <div className="answerCount">
      화장실을 따로 묻지 않은 나들이 질문에 이곳을 추천한 답 {info.total}편 중
      남자화장실을 말한 답은 {info.men}편이에요.
      {proof && <Proof rows={refs} />}
    </div>
  ) : null;
}
function useDoorKnock(men: boolean, open: boolean, toggle: () => void) {
  const [phase, setPhase] = useState<"knock" | "reply" | "silence">();
  const cancel = useRef<(() => void) | null>(null);
  useEffect(() => () => cancel.current?.(), []);

  function reveal() {
    cancel.current?.();
    cancel.current = null;
    setPhase(undefined);
    toggle();
    if (!open) navigator.vibrate?.(men ? [40, 90, 40] : [220]);
  }

  function knock() {
    if (open || cancel.current || reduce()) {
      reveal();
      return;
    }
    setPhase("knock");
    let silence = playKnock();
    const reply = setTimeout(() => {
      setPhase(men ? "reply" : "silence");
      if (men) silence = playKnock(true);
    }, 460);
    const finish = setTimeout(reveal, 920);
    cancel.current = () => {
      clearTimeout(reply);
      clearTimeout(finish);
      silence?.();
    };
  }

  return { phase, knock, reveal };
}

export function Door({
  kind,
  name,
  open,
  toggle,
  hall = false,
  buttonRef,
  date = "",
  room = "남자화장실",
}: {
  kind: Kind;
  name: string;
  open: boolean;
  toggle: () => void;
  hall?: boolean;
  buttonRef?: React.RefObject<HTMLButtonElement | null>;
  date?: string;
  room?: string;
}) {
  const [drag, move] = useState(0);
  const start = useRef<number | null>(null),
    skip = useRef(false),
    ownButton = useRef<HTMLButtonElement>(null);
  const button = buttonRef ?? ownButton;
  const { phase, knock, reveal } = useDoorKnock(kind === "men", open, toggle);
  const phone = usePhoneKnock(button, !hall && !open && !phase, knock);
  // 휴대폰 브라우저는 빠르거나 비스듬한 밀기를 화면 넘기기로 가로챈다.
  // 옆으로 미는 손짓이면 첫 움직임에서 막고, 위아래로 넘기기는 그대로 둔다.
  // 복도에서는 옆으로 넘겨야 하므로 노란 손잡이에서 시작한 때만 막는다.
  useEffect(() => {
    const el = button.current;
    if (!el || open) return;
    let from: { x: number; y: number } | null = null;
    let push: boolean | null = null;
    const down = (e: TouchEvent) => {
      const grip = (e.target as Element).closest?.(".prompt");
      push = null;
      from =
        e.touches.length === 1 && (!hall || grip)
          ? { x: e.touches[0].clientX, y: e.touches[0].clientY }
          : null;
    };
    const slide = (e: TouchEvent) => {
      if (!from) return;
      push ??=
        Math.abs(e.touches[0].clientX - from.x) >
        Math.abs(e.touches[0].clientY - from.y);
      if (push && e.cancelable) e.preventDefault();
    };
    el.addEventListener("touchstart", down, { passive: true });
    el.addEventListener("touchmove", slide, { passive: false });
    return () => {
      el.removeEventListener("touchstart", down);
      el.removeEventListener("touchmove", slide);
    };
  }, [open, hall, button]);
  function reset() {
    start.current = null;
    move(0);
  }
  const scene = (
    <button
      ref={button}
      className={"scene" + (open ? " open" : "")}
      aria-expanded={open}
      aria-controls={hall ? undefined : "result"}
      aria-label={
        name + " · " + (open ? "문 닫기" : room + " 문 두드리거나 밀어서 열기")
      }
      onPointerDown={(e) => {
        if ((!e.isPrimary && e.pointerType === "touch") || e.button > 0) return;
        skip.current = false;
        if (open) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        // 누르고 있는 사이에 응답 시간이 끝나도 방금 연 문이 닫히지 않도록 한다.
        if (phase) {
          skip.current = true;
          reveal();
          return;
        }
        start.current = e.clientX;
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
          !open &&
          start.current !== null &&
          Math.abs(e.clientX - start.current) > 28
        ) {
          skip.current = true;
          reveal();
        }
        reset();
      }}
      onClick={(e) => {
        if (!skip.current || !e.detail) knock();
        skip.current = false;
      }}
    >
      <Scene
        year={date.slice(0, 4)}
        open={open}
        kind={kind}
        drag={drag}
        room={room}
      />
      {phase && (
        <span key={phase} aria-hidden="true" className={"knocking " + phase}>
          {phase === "silence" ? "대답이 없어요" : "똑똑"}
        </span>
      )}
    </button>
  );
  if (hall) return scene;
  return (
    <div className="knockStage">
      {scene}
      <KnockSound />
      {phone.request ? (
        <button className="knockPermission" onClick={phone.request}>
          휴대폰을 쳐서 열기 켜기
        </button>
      ) : (
        phone.receiving && (
          <span className="knockHint">휴대폰을 똑똑 두드려도 열려요</span>
        )
      )}
    </div>
  );
}

export type HallItem = {
  name: string;
  kind: Kind;
  info: Referral;
  date: string;
  refs?: Citation[];
  weeks?: number;
  room?: string;
};
function HallDoor({
  item,
  showCount,
  open,
  toggle,
}: {
  item: HallItem;
  showCount: boolean;
  open: boolean;
  toggle: () => void;
}) {
  const { name, kind, info, date } = item;
  const button = useRef<HTMLButtonElement>(null);
  return (
    <li>
      <a
        className="plate"
        role={open ? undefined : "button"}
        onKeyDown={(e) => {
          if (!open && e.key === " ") {
            e.preventDefault();
            button.current?.click();
          }
        }}
        href={pathFor(name)}
        onClick={(e) => {
          if (!open) {
            e.preventDefault();
            button.current?.click();
          }
        }}
      >
        {name}
        {!open && <Icon name="down" size={18} />}
      </a>
      <Door
        name={name}
        kind={kind}
        date={date}
        open={open}
        toggle={toggle}
        buttonRef={button}
        hall
      />
      <span role="status" aria-live="polite" className="srOnly">
        {open ? name + ", " + labels[kind] : ""}
      </span>
      <div className="outcome">
        {open && (
          <>
            <strong>{labels[kind]}</strong>
            <div>{item.room}</div>
            <small>
              {date.slice(0, 4)}년 기록 · 행정안전부 기준일 <time>{date}</time>
            </small>
            <Recommendation
              name={name}
              info={info}
              weeks={item.weeks ?? period(item.refs ?? [info]).weeks.length}
            />
            <Memo info={info} />
            {showCount && <Count info={info} proof={false} />}
          </>
        )}
      </div>
    </li>
  );
}
export function Hall({
  items,
  region,
  hasSurvey = false,
}: {
  items: HallItem[];
  hasSurvey?: boolean;
  region?: string;
}) {
  const [opened, setOpened] = useState<string[]>([]);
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
          <strong>
            {items.length}곳 중 {opened.length}곳 열었어요
          </strong>
          <br />
          문을 열고 이름표를 누르면 장소로 이동해요.
        </p>
        <div>
          <KnockSound />
          {items.length > 1 && (
            <>
              <button aria-label="이전 문" onClick={() => step(-1, false)}>
                <Icon name="previous" />
              </button>
              <button aria-label="다음 문" onClick={() => step(1, false)}>
                <Icon name="next" />
              </button>
            </>
          )}
        </div>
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
          <HallDoor
            key={item.name}
            item={item}
            showCount={!hasSurvey && opened.at(-1) === item.name}
            open={opened.includes(item.name)}
            toggle={() =>
              setOpened((prev) =>
                prev.includes(item.name)
                  ? prev.filter((n) => n !== item.name)
                  : [...prev, item.name],
              )
            }
          />
        ))}
      </ul>
    </section>
  );
}
