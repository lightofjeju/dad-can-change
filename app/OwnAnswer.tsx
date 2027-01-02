"use client";

import { useContext, useRef, useState } from "react";
import { mapUrl, pathFor, townPath } from "@/lib/core";
import type { VisitRecord, Who } from "./VisitTime";
import { readAnswer, type Standing } from "@/lib/own";
import { AnswerWall, doorLabel, missingLabel, type Answer } from "./AnswerWall";
import { Icon } from "./icons";
import { SourceLine } from "./PlaceSource";
import { Context, TownPicker } from "./Shell";

export type OwnDoor = Answer & { aliases: string[]; slug: string };
function RecordDetail({
  door,
  hash,
  who,
}: {
  door: VisitRecord;
  hash: string;
  who: Who;
}) {
  const { name, kind, region, slug, date, week, room, several } = door;
  const { list, save } = useContext(Context);
  const usable = ["open", "closed", "untimed"].includes(door.state);
  if (kind === "missing")
    return (
      <>
        <strong>
          {several
            ? "같은 이름이 여러 곳에 있어 고르지 못했어요"
            : missingLabel}
        </strong>
        <div className="ownLinks">
          <a
            href={mapUrl(name + " 유아휴게실")}
            aria-label={name + " 유아휴게실 찾기"}
            target="_blank"
            rel="noreferrer"
          >
            네이버 지도에서 유아휴게실 찾기
          </a>
          {region && <a href={townPath(region)}>{region} 문 두드리기</a>}
        </div>
      </>
    );
  return (
    <>
      <strong>{doorLabel(door, who)}</strong>
      {room && room !== name && <div>{room}</div>}
      {door.schedule && <div>{door.schedule}</div>}
      <small>
        {region} · 행정안전부 기준일 <time>{date}</time>
      </small>
      {slug && <SourceLine name={name} slug={slug} week={week} />}
      {usable && (
        <div className="ownLinks">
          <a
            href={mapUrl(
              region + " " + (room.includes(name) ? room : name + " " + room),
            )}
            target="_blank"
            rel="noreferrer"
            aria-label={name + " 길찾기"}
          >
            길찾기
          </a>
          {who === "mom" && door.state === "closed" && (
            <a
              href={mapUrl(name + " 유아휴게실")}
              target="_blank"
              rel="noreferrer"
              aria-label={name + " 유아휴게실 찾기"}
            >
              유아휴게실 찾기
            </a>
          )}
          {who === "dad" && slug && door.state === "closed" && (
            <a href={pathFor(name) + hash} aria-label={name + " 대신 갈 곳"}>
              대신 갈 곳
            </a>
          )}
          {slug && (
            <button
              className="answerSave"
              aria-label={name + " 이번 주말에 담기"}
              aria-pressed={list.includes(name)}
              onClick={() => save(name, kind)}
            >
              {list.includes(name) ? "담음" : "담기"}
            </button>
          )}
        </div>
      )}
      {who === "dad" &&
        (!usable || door.state === "closed") &&
        !slug &&
        region && (
          <div className="ownLinks">
            <a href={townPath(region)}>{region} 문 두드리기</a>
          </div>
        )}
    </>
  );
}

export function OwnAnswer({ doors }: { doors: OwnDoor[] }) {
  const [text, setText] = useState("");
  const [message, say] = useState("");
  const [result, setResult] = useState<Standing[]>();
  const [loading, setLoading] = useState(false);
  const [removed, setRemoved] = useState(false);
  const input = useRef<HTMLTextAreaElement>(null);
  async function stand(value: string) {
    if (!value.trim()) {
      say("AI가 준 답을 먼저 붙여 넣어 주세요.");
      input.current?.focus();
      return;
    }
    setLoading(true);
    say("공중화장실 자료에서 찾고 있어요.");
    try {
      const { default: index } = await import("@/data/facilities.json");
      setResult(readAnswer(value, doors, index));
      setRemoved(false);
      say("");
    } catch {
      say("자료를 확인하지 못했어요. 잠시 후 다시 눌러 주세요.");
    } finally {
      setLoading(false);
    }
  }
  async function paste() {
    try {
      const value = (await navigator.clipboard.readText()).slice(0, 20000);
      setText(value);
      stand(value);
    } catch {
      say("아래 칸을 길게 눌러 붙여 넣은 다음 ‘문 세우기’를 눌러 주세요.");
      input.current?.focus();
    }
  }
  if (!result)
    return (
      <div className="ownForm">
        <button className="answerKnock" onClick={paste} disabled={loading}>
          복사한 답 붙여 넣기
        </button>
        <label htmlFor="own">또는 여기에 직접 붙여 넣기</label>
        <textarea
          id="own"
          ref={input}
          rows={6}
          maxLength={20000}
          readOnly={loading}
          value={text}
          placeholder="ChatGPT나 다른 AI가 추천한 나들이 장소 답"
          onChange={(e) => setText(e.target.value)}
        />
        <button
          className="answerMore"
          onClick={() => stand(text)}
          disabled={loading}
        >
          문 세우기
        </button>
        <p role="status">{message}</p>
        <small>
          붙여 넣은 글은 이 기기 안에서만 읽고 보내거나 저장하지 않아요.
        </small>
      </div>
    );
  return (
    <div className="ownResult">
      {result.length ? (
        <AnswerWall
          doors={result}
          slug=""
          ownRecords={(done, selected, hash, who) => (
            <div className="answerResults">
              <h2 id="answered" tabIndex={-1}>
                {done ? "장소별 결과" : "답에서 찾은 장소"} {result.length}곳
              </h2>
              <small>잘못 읽은 장소는 목록에서 뺄 수 있어요.</small>
              <ul className="ownRecords">
                {result.map((door, i) => (
                  <li
                    key={door.region + ":" + door.name}
                    id={"own-" + i}
                    tabIndex={-1}
                  >
                    <div className="ownName">
                      {door.slug ? (
                        <a href={pathFor(door.name) + (done ? hash : "")}>
                          {door.name}
                        </a>
                      ) : (
                        <b>{door.name}</b>
                      )}
                      <button
                        aria-label={door.name + " 문 빼기"}
                        onClick={() => {
                          setResult(result.filter((_, at) => i !== at));
                          setRemoved(true);
                        }}
                      >
                        빼기
                      </button>
                    </div>
                    {done && (
                      <RecordDetail door={selected[i]} hash={hash} who={who} />
                    )}
                  </li>
                ))}
              </ul>
            </div>
          )}
        />
      ) : (
        <div className="ownEmpty">
          <h2>
            {removed ? "문을 모두 뺐어요" : "답에서 장소 이름을 찾지 못했어요"}
          </h2>
          <p>장소 이름을 한 줄에 하나씩 적어 보세요.</p>
          <TownPicker />
        </div>
      )}
      <button
        className="link"
        onClick={() => {
          setResult(undefined);
          setText("");
        }}
      >
        <Icon name="again" size={18} />
        다른 답 붙여 넣기
      </button>
    </div>
  );
}
