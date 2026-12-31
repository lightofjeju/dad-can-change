"use client";

import { useRef, useState } from "react";
import { mapUrl } from "@/lib/core";
import { findPlaces } from "@/lib/own";
import { AnswerWall, type Answer } from "./AnswerWall";
import { Icon } from "./icons";
import { QuestionSource } from "./PlaceSource";
import { TownPicker } from "./Shell";

export type OwnDoor = Answer & { aliases: string[]; slug: string };
type Missing = { name: string; slug: string; week: string };

export function OwnAnswer({
  doors,
  unchecked,
}: {
  doors: OwnDoor[];
  unchecked: Missing[];
}) {
  const [text, setText] = useState("");
  const [message, say] = useState("");
  const [result, setResult] = useState<{
    found: string[];
    missing: string[];
  }>();
  const input = useRef<HTMLTextAreaElement>(null);
  function stand(value: string) {
    if (!value.trim()) {
      say("AI가 준 답을 먼저 붙여 넣어 주세요.");
      input.current?.focus();
      return;
    }
    say("");
    setResult(
      findPlaces(
        value,
        doors,
        unchecked.map((e) => e.name),
      ),
    );
  }
  async function paste() {
    try {
      const value = await navigator.clipboard.readText();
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
        <button className="answerKnock" onClick={paste}>
          복사한 답 붙여 넣기
        </button>
        <label htmlFor="own">또는 여기에 직접 붙여 넣기</label>
        <textarea
          id="own"
          ref={input}
          rows={6}
          maxLength={20000}
          value={text}
          placeholder="ChatGPT나 다른 AI가 추천한 나들이 장소 답"
          onChange={(e) => setText(e.target.value)}
        />
        <button className="answerMore" onClick={() => stand(text)}>
          문 세우기
        </button>
        <p role="status">{message}</p>
        <small>
          붙여 넣은 글은 이 기기 안에서만 읽고 보내거나 저장하지 않아요.
        </small>
      </div>
    );
  const standing = result.found.map((n) => doors.find((d) => d.name === n)!);
  const missing = result.missing.map((n) =>
    unchecked.find((e) => e.name === n)!,
  );
  return (
    <div className="ownResult">
      {standing.length ? (
        <AnswerWall key={result.found.join()} doors={standing} slug="" />
      ) : (
        <div className="ownEmpty">
          <h2>이 답에는 대조해 둔 장소가 없어요</h2>
          <p>
            지금은 나들이 장소 {doors.length}곳만 화장실 자료와 대조했어요.
            가려는 동네의 공중화장실은 바로 볼 수 있어요.
          </p>
          <TownPicker />
        </div>
      )}
      {missing.length > 0 && (
        <details open={!standing.length}>
          <summary>아직 확인하지 못한 곳 {missing.length}곳</summary>
          {missing.map((e) => (
            <div className="answerChoice" key={e.name}>
              <a
                href={mapUrl(e.name + " 유아휴게실")}
                aria-label={e.name + " 유아휴게실 찾기"}
                target="_blank"
                rel="noreferrer"
              >
                {e.name}
              </a>
              <QuestionSource
                slug={e.slug}
                label={e.name + " 추천 질문"}
                short
              />
            </div>
          ))}
          <small>이름을 누르면 네이버 지도에서 유아휴게실을 찾아요.</small>
        </details>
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
