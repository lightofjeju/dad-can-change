"use client";

import {
  useContext,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import { mapUrl, pathFor, type Kind } from "@/lib/core";
import type { Standing } from "@/lib/own";
import { KnockSound, playKnock } from "./KnockSound";
import { SourceLine } from "./PlaceSource";
import { Context } from "./Shell";
import { Icon } from "./icons";
import { usePhoneKnock } from "./usePhoneKnock";
import {
  partner,
  people,
  useVisitTime,
  VisitTime,
  type VisitRecord,
  type Who,
} from "./VisitTime";

export type Answer = Standing & { kind: Kind };
type Props = {
  doors: ReturnType<typeof useVisitTime>["answered"];
  slug: string;
  hash: string;
  who: Who;
};
function Mark({ kind }: { kind: "closed" | "untimed" }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      width="20"
      height="20"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      fill="none"
    >
      {kind === "closed" ? (
        <path d="M20 15A9 9 0 0 1 9 4a9 9 0 1 0 11 11Z" fill="currentColor" />
      ) : (
        <>
          <circle cx="12" cy="12" r="9" />
          <path d="M12 6v6l4 2" />
        </>
      )}
    </svg>
  );
}
const marks = {
  open: null,
  closed: <Mark kind="closed" />,
  untimed: <Mark kind="untimed" />,
  other: null,
  none: "–",
  unknown: "?",
  missing: "…",
};
const legend: Partial<Record<keyof typeof marks, string>> = {
  open: "열림",
  closed: "이 시각에 닫음",
  untimed: "여는 시간 모름",
  none: "설치 기록 없음",
  unknown: "위치 미기재",
  missing: "공중화장실 자료에서 못 찾음",
};
export const missingLabel = "공중화장실 자료에서 못 찾았어요";
export function doorLabel({ state, alone }: VisitRecord, who: Who) {
  const { room } = people[who];
  const other = people[partner(who)];
  return {
    open:
      room +
      "에 기록이 있어요" +
      (alone ? ` · ${other.name}에게는 안 열려요` : ""),
    closed: room + "에 기록이 있지만 이 시각에는 닫아요",
    untimed: room + "에 기록이 있지만 여는 시간을 알 수 없어요",
    other: other.room + "에만 기록이 있어요",
    none: "교환대 기록이 없어요",
    unknown: "교환대가 있다는 기록은 있지만 어느 화장실인지 적혀 있지 않아요",
    missing: missingLabel,
  }[state];
}
const firstPage = 5;
// 이만큼까지는 문을 크게 세우고 장소 이름을 붙인다.
const named = 12;
const immediate = () =>
  window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

function Results({ doors, slug, hash, who }: Props) {
  const { list, save } = useContext(Context);
  const [region, setRegion] = useState("");
  const [expanded, setExpanded] = useState(false);
  const regions = [...new Set(doors.map((d) => d.region))].sort((a, b) =>
    a.localeCompare(b, "ko"),
  );
  const items = region ? doors.filter((d) => d.region === region) : doors;
  return (
    <div className="answerResults">
      <div className="answerFilter">
        <h2 id="answered" tabIndex={-1}>
          {people[who].room}에 기록이 있는 {items.length}곳
        </h2>
        {regions.length > 1 && (
          <select
            aria-label="지역"
            value={region}
            onChange={(e) => {
              setRegion(e.target.value);
              setExpanded(false);
            }}
          >
            <option value="">전국</option>
            {regions.map((r) => (
              <option key={r}>{r}</option>
            ))}
          </select>
        )}
      </div>
      {doors.length > 0 && (
        <>
          <small>
            행정안전부 등록 기록이에요. 장소를 누르면 전화번호가 나와요. 담아
            두면 주말 내내 첫 화면 맨 위에 서 있어요.
          </small>
          <ul className="answerList">
            {(expanded ? items : items.slice(0, firstPage)).map((d) => {
              const normalize = (s: string) =>
                s.replace(/\s/g, "").toLowerCase();
              const target = normalize(d.room).includes(normalize(d.name))
                ? d.room
                : d.name + " " + d.room;
              const saved = list.includes(d.name);
              return (
                <li key={d.name}>
                  <a href={pathFor(d.name) + hash}>{d.name}</a>
                  {d.state === "closed" && who === "mom" ? (
                    <a
                      className="answerMap"
                      aria-label={d.name + " 유아휴게실 찾기"}
                      href={mapUrl(d.name + " 유아휴게실")}
                      target="_blank"
                      rel="noreferrer"
                    >
                      유아휴게실
                    </a>
                  ) : d.state === "closed" ? (
                    <a
                      className="answerMap"
                      aria-label={d.name + " 대신 갈 곳"}
                      href={pathFor(d.name) + hash}
                    >
                      대신 갈 곳
                    </a>
                  ) : (
                    <a
                      className="answerMap"
                      aria-label={target + " 길찾기"}
                      href={mapUrl(target)}
                      target="_blank"
                      rel="noreferrer"
                    >
                      길찾기
                    </a>
                  )}
                  <div>{d.room}</div>
                  <div className="answerHours">
                    {d.state === "closed" && "이 시각에 닫음 · "}
                    {d.schedule}
                    {who === "mom" && d.alone && " · 아빠에게는 안 열려요"}
                  </div>
                  <small>
                    {d.region} · 기준일 <time dateTime={d.date}>{d.date}</time>
                  </small>
                  <button
                    className="answerSave"
                    aria-label={d.name + " 이번 주말에 담기"}
                    aria-pressed={saved}
                    onClick={() => save(d.name, d.kind)}
                  >
                    <Icon name={saved ? "check" : "bookmark"} size={18} />
                    {saved ? "담음" : "담기"}
                  </button>
                  <SourceLine
                    name={d.name}
                    slug={d.slug ?? slug}
                    week={d.week}
                  />
                </li>
              );
            })}
          </ul>
          {items.length > firstPage && (
            <button
              className="answerMore"
              aria-expanded={expanded}
              onClick={() => setExpanded(!expanded)}
            >
              {expanded ? "접기" : items.length - firstPage + "곳 더 보기"}
            </button>
          )}
        </>
      )}
    </div>
  );
}

export function AnswerWall({
  doors,
  slug,
  children,
  ownRecords,
}: {
  doors: Standing[];
  slug: string;
  children?: ReactNode;
  ownRecords?: (
    done: boolean,
    selected: VisitRecord[],
    hash: string,
    who: Who,
  ) => ReactNode;
}) {
  const [phase, setPhase] = useState<"ready" | "wave" | "opening" | "done">(
    "ready",
  );
  // 아빠가 먼저 두드리고, 문이 열리면 엄마로 바꿔 같은 문을 다시 두드린다.
  const [who, setWho] = useState<Who>("dad");
  const button = useRef<HTMLButtonElement>(null);
  const { states, selected, answered, other, sliding, hash, control } =
    useVisitTime(doors, who);
  const alone = selected.filter((d) => d.alone).length;
  const { count, label } = control;
  const closed = states.filter((kind) => kind === "closed").length;
  const untimed = states.filter((kind) => kind === "untimed").length;
  const missing = doors.filter((d) => d.kind === "missing").length;
  const keys = (Object.keys(marks) as (keyof typeof marks)[]).filter((kind) =>
    states.includes(kind),
  );
  const hasReply = count > 0;
  const hasRecords = answered.length > 0;
  const revealing = phase === "opening" || phase === "done";
  const busy = phase === "wave" || phase === "opening";
  function knock(next = who) {
    if (busy) return;
    setWho(next);
    playKnock();
    if (immediate()) {
      setPhase("done");
      const reply = next === who ? hasReply : other > 0;
      navigator.vibrate?.(reply ? [40, 90, 40] : [220]);
      return;
    }
    setPhase("wave");
  }
  const phone = usePhoneKnock(button, phase === "ready" && !!doors.length, () =>
    knock(),
  );
  useEffect(() => {
    if (phase !== "wave") return;
    const reply = setTimeout(() => {
      if (hasReply) playKnock(true);
      navigator.vibrate?.(hasReply ? [40, 90, 40] : [220]);
      setPhase("opening");
    }, 820);
    return () => clearTimeout(reply);
  }, [phase, hasReply]);
  useEffect(() => {
    if (phase !== "opening") return;
    const finish = setTimeout(() => setPhase("done"), 1020);
    return () => clearTimeout(finish);
  }, [phase]);

  if (!doors.length)
    return (
      <>
        <p>아직 공중화장실 등록 기록과 대조한 장소가 없어요.</p>
        <a className="link" href="#unchecked">
          AI가 추천한 장소 이름 보기
        </a>
        {children}
      </>
    );
  return (
    <div className="answerWall" data-phase={phase}>
      <div
        className="answerStatus"
        role="status"
        aria-live={sliding ? "off" : "polite"}
      >
        {phase === "done" ? (
          <>
            <strong>
              {label}, {people[who].name}에게 {count}곳이 대답해요
            </strong>{" "}
            {!hasRecords
              ? `${people[who].room}에 교환대 기록이 있는 곳이 없어요.`
              : who === "mom" && alone
                ? `주황 문 ${alone}곳은 아빠에게 안 열려요.` +
                  (closed ? ` ${closed}곳은 이때 닫아요.` : "")
                : closed
                  ? `교환대 기록이 있는 ${answered.length}곳 중 ${closed}곳은 이때 닫아요.`
                  : `열린 곳은 ${people[who].room}에 교환대 기록이 있어요.`}
            {untimed > 0 &&
              !(who === "mom" && alone) &&
              ` ${untimed}곳은 여는 시간을 알 수 없어요.`}
            {missing > 0 &&
              ` ${missing}곳은 공중화장실 자료에서 못 찾았어요. 교환대가 있는지는 알 수 없어요.`}
          </>
        ) : (
          <>
            <strong>
              {phase === "ready"
                ? label + "에 두드려 보세요"
                : people[who].name + "가 똑똑…"}
            </strong>
            {people[who].room} 교환대가 그 시각에 열려 있으면 문이 열려요.
          </>
        )}
      </div>
      {/* 키보드로 장소를 모두 거치지 않고 먼저 두드릴 수 있게 해요. */}
      <div className="answerStage">
        <div className="answerActions">
          <KnockSound />
          {phase === "done" && (
            <button className="answerAgain" onClick={() => knock(partner(who))}>
              {people[partner(who)].name}가 두드리면?
            </button>
          )}
          {phase === "done" ? (
            <a
              className="answerKnock"
              href={hasRecords || ownRecords ? "#answered" : "/#neighborhood"}
            >
              {ownRecords
                ? "장소별 결과 보기"
                : hasRecords
                  ? `${answered.length}곳 보기`
                  : "우리 동네에서 찾기"}
            </a>
          ) : (
            <button
              ref={button}
              className="answerKnock"
              aria-disabled={busy}
              onClick={() => knock()}
            >
              똑똑 두드리기
            </button>
          )}
        </div>
        <div
          className="answerGrid"
          data-named={
            doors.length > named ? undefined : doors.length > 6 ? "many" : "few"
          }
        >
          {selected.map((d, i) => {
            const state = states[i];
            const position = i / Math.max(1, doors.length - 1);
            return (
              <a
                key={d.region + ":" + d.name}
                href={
                  ownRecords && !d.slug
                    ? "#own-" + i
                    : pathFor(d.name) + (revealing ? hash : "")
                }
                aria-label={
                  d.name +
                  (revealing
                    ? " · " +
                      doorLabel(d, who) +
                      (d.date ? " · 기준일 " + d.date : "")
                    : " 문")
                }
                title={d.name}
                className="answerDoor"
                data-state={revealing ? state : undefined}
                data-alone={
                  (revealing && who === "mom" && d.alone) || undefined
                }
                style={
                  {
                    "--wave": Math.round(position * 360) + "ms",
                    "--reply": Math.round(position * 660) + "ms",
                  } as CSSProperties
                }
              >
                {revealing && state === "open" && (
                  <svg
                    viewBox="0 0 32 36"
                    width="32"
                    height="36"
                    aria-hidden="true"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                  >
                    <circle cx="9" cy="12" r="3" fill="currentColor" />
                    <path d="M13 16h7l3-6 4 3M4 17v4h24v-4M8 22v7m16-7v7" />
                  </svg>
                )}
                <span aria-hidden="true">
                  {!revealing
                    ? null
                    : state === "other"
                      ? people[partner(who)].room[0]
                      : marks[state]}
                </span>
                {doors.length <= named && <b>{d.name}</b>}
              </a>
            );
          })}
        </div>
      </div>
      <VisitTime {...control} />
      {children}
      {phone.request ? (
        <button className="link" onClick={phone.request}>
          휴대폰을 쳐서 열기 켜기
        </button>
      ) : (
        phone.receiving && <small>휴대폰을 똑똑 두드려도 열려요.</small>
      )}
      {phase === "done" && (
        <>
          {keys.length > 0 && (
            <p className="answerKey">
              {keys.map((kind, i) => (
                <span key={kind}>
                  {i > 0 && " · "}
                  {kind === "other" ? (
                    <>
                      <b aria-hidden="true">{people[partner(who)].room[0]}</b>{" "}
                      {people[partner(who)].room}에만 기록
                    </>
                  ) : (
                    <>
                      <b aria-hidden="true">{marks[kind]}</b> {legend[kind]}
                    </>
                  )}
                </span>
              ))}
            </p>
          )}
          <small>
            실제 설치 여부와 여는 시간은 등록 기록과 다를 수 있어요.
          </small>
          {hasRecords && !ownRecords && (
            <Results
              key={who}
              doors={answered}
              slug={slug}
              hash={hash}
              who={who}
            />
          )}
        </>
      )}
      {ownRecords?.(phase === "done", selected, hash, who)}
    </div>
  );
}
