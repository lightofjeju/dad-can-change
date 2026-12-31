"use client";

import {
  useContext,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import { labels, mapUrl, pathFor, type Kind } from "@/lib/core";
import type { Standing } from "@/lib/own";
import { KnockSound, playKnock } from "./KnockSound";
import { SourceLine } from "./PlaceSource";
import { Context } from "./Shell";
import { Icon } from "./icons";
import { usePhoneKnock } from "./usePhoneKnock";

export type Answer = {
  name: string;
  region: string;
  week: string;
  room: string;
  date: string;
  kind: Kind;
  slug?: string;
};
type Props = { doors: Answer[]; slug: string };
const marks = { women: "여", none: "–", unknown: "?", missing: "…" };
const legend = {
  women: "여자화장실에만 기록",
  none: "설치 기록 없음",
  unknown: "위치 미기재",
  missing: "공중화장실 자료에서 못 찾음",
};
export const doorLabels = {
  ...labels,
  missing: "공중화장실 자료에서 못 찾았어요",
};
const firstPage = 5;
// 이만큼까지는 문을 크게 세우고 장소 이름을 붙인다.
const named = 12;
const immediate = () =>
  window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

function Results({ doors, slug }: Props) {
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
          남자화장실에 기록이 있는 {items.length}곳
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
                  <a href={pathFor(d.name) + "#result"}>{d.name}</a>
                  <a
                    className="answerMap"
                    aria-label={target + " 길찾기"}
                    href={mapUrl(target)}
                    target="_blank"
                    rel="noreferrer"
                  >
                    길찾기
                  </a>
                  <div>{d.room}</div>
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
  ownRecords?: (done: boolean) => ReactNode;
}) {
  const [phase, setPhase] = useState<"ready" | "wave" | "opening" | "done">(
    "ready",
  );
  const button = useRef<HTMLButtonElement>(null);
  const answered = doors.filter((d): d is Answer => d.kind === "men");
  const missing = doors.filter((d) => d.kind === "missing").length;
  const keys = (Object.keys(marks) as (keyof typeof marks)[]).filter((kind) =>
    ownRecords ? doors.some((d) => d.kind === kind) : kind !== "missing",
  );
  const hasReply = answered.length > 0;
  const revealing = phase === "opening" || phase === "done";
  const busy = phase === "wave" || phase === "opening";
  function knock() {
    if (busy) return;
    playKnock();
    if (immediate()) {
      setPhase("done");
      navigator.vibrate?.(hasReply ? [40, 90, 40] : [220]);
      return;
    }
    setPhase("wave");
  }
  const phone = usePhoneKnock(
    button,
    phase === "ready" && !!doors.length,
    knock,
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
      <div className="answerStatus" role="status">
        {phase === "done" ? (
          <>
            <strong>
              {hasReply || ownRecords
                ? `${doors.length}곳 중 ${answered.length}곳이 대답했어요`
                : `${doors.length}곳 모두 대답이 없어요`}
            </strong>{" "}
            {missing
              ? `${missing}곳은 공중화장실 자료에서 못 찾았어요. 교환대가 있는지는 알 수 없어요.`
              : hasReply
                ? "열린 곳은 남자화장실에 교환대 기록이 있어요."
                : "남자화장실에 교환대 기록이 있는 곳이 없어요."}
          </>
        ) : (
          <>
            <strong>
              {phase === "ready" ? "한꺼번에 두드려 보세요" : "똑똑…"}
            </strong>
            {ownRecords
              ? "남자화장실에 교환대 기록이 있으면 문이 열려요."
              : "화장실 자료와 대조한 곳이에요. 기록이 있으면 열려요."}
          </>
        )}
      </div>
      {/* 키보드로 장소를 모두 거치지 않고 먼저 두드릴 수 있게 해요. */}
      <div className="answerStage">
        <div className="answerActions">
          <KnockSound />
          {phase === "done" && !immediate() && (
            <button className="answerAgain" onClick={knock}>
              다시
            </button>
          )}
          {phase === "done" ? (
            <a
              className="answerKnock"
              href={hasReply || ownRecords ? "#answered" : "/#neighborhood"}
            >
              {ownRecords
                ? "장소별 결과 보기"
                : hasReply
                  ? `기록이 있는 ${answered.length}곳 보기`
                  : "우리 동네에서 찾기"}
            </a>
          ) : (
            <button
              ref={button}
              className="answerKnock"
              aria-disabled={busy}
              onClick={knock}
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
          {doors.map((d, i) => {
            const position = i / Math.max(1, doors.length - 1);
            return (
              <a
                key={d.region + ":" + d.name}
                href={
                  ownRecords && !d.slug
                    ? "#own-" + i
                    : pathFor(d.name) + (revealing ? "#result" : "")
                }
                aria-label={
                  d.name +
                  (revealing
                    ? " · " +
                      doorLabels[d.kind] +
                      (d.date ? " · 기준일 " + d.date : "")
                    : " 문")
                }
                title={d.name}
                className="answerDoor"
                data-kind={revealing ? d.kind : undefined}
                style={
                  {
                    "--wave": Math.round(position * 360) + "ms",
                    "--reply": Math.round(position * 660) + "ms",
                  } as CSSProperties
                }
              >
                {revealing && d.kind === "men" && (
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
                  {revealing && d.kind !== "men" ? marks[d.kind] : null}
                </span>
                {doors.length <= named && <b>{d.name}</b>}
              </a>
            );
          })}
        </div>
      </div>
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
                  <b>{marks[kind]}</b> {legend[kind]}
                </span>
              ))}
            </p>
          )}
          <small>등록 기록과 실제 설치 여부는 다를 수 있어요.</small>
          {hasReply && !ownRecords && <Results doors={answered} slug={slug} />}
        </>
      )}
      {ownRecords?.(phase === "done")}
    </div>
  );
}
