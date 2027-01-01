"use client";

import { useEffect, useState, type CSSProperties } from "react";
import { mapUrl, townPath } from "@/lib/core";
import { weekendText } from "@/lib/hours";
import { oldRecord, yearRange } from "@/lib/measurement";
import type { Town } from "@/lib/towns";
import { reduce } from "./Doors";
import { KnockSound, playKnock } from "./KnockSound";
import { Icon } from "./icons";

type Totals = Omit<Town, "code" | "rooms">;

function TownActions({ name, yes, men, earliest, latest }: Totals) {
  const [message, say] = useState("");
  const [manual, setManual] = useState("");
  const dates = earliest === latest ? latest : earliest + " ~ " + latest;
  const data = `${name} 공중화장실 중 기저귀 교환대 기록은 ${yes}곳, 남자화장실에 기록이 있는 곳은 ${men}곳이에요.\n행정안전부 자료 기준일 ${dates}`;
  async function copy(text: string, done: string) {
    try {
      await navigator.clipboard.writeText(text);
      say(done);
      setManual("");
    } catch {
      setManual(text);
      say("아래 내용을 길게 눌러 복사하세요.");
    }
  }
  async function share() {
    const url = location.origin + townPath(name);
    const text = data + "\n가기 전에 전화로 확인해 보세요.";
    if (navigator.share) {
      try {
        await navigator.share({ title: name + " · 아빠가 갈 곳", text, url });
        return;
      } catch (error) {
        if (error instanceof Error && error.name === "AbortError") return;
      }
    }
    await copy(text + "\n" + url, "동네 기록과 주소를 복사했어요.");
  }
  return (
    <div className="townActions">
      <div>
        <button onClick={share}>
          <Icon name="share" size={18} />
          공유
        </button>
        <button
          onClick={() =>
            copy(
              `안녕하세요. ${name}에서 아이와 외출할 때 아빠도 쓸 수 있는 기저귀 교환대를 찾고 있어요. 남자화장실이나 공용 공간에 설치된 곳과 이용 시간을 알려 주세요. 아직 없는 곳에는 설치를 검토해 주시면 감사하겠습니다.`,
              "관리기관에 보낼 문구를 복사했어요.",
            )
          }
        >
          <Icon name="copy" size={18} />
          관리기관에 보낼 문구 복사
        </button>
      </div>
      <small role="status">{message}</small>
      {manual && (
        <textarea
          readOnly
          aria-label="복사할 내용"
          value={manual}
          onFocus={(e) => e.currentTarget.select()}
        />
      )}
    </div>
  );
}

// 전체에 고르게 배치하되 문마다 타이머를 만들지 않고 CSS로 한 번에 연다.
function Doors({
  yes,
  men,
  unknown,
  played,
}: Pick<Totals, "yes" | "men" | "unknown"> & { played: boolean }) {
  const columns = Math.min(yes, Math.ceil(Math.sqrt(yes * 1.5)));
  const known = yes - unknown;
  return (
    <div className={"townWall" + (played ? " knocked" : "")} aria-hidden="true">
      <div
        className="townDoors"
        style={{ "--columns": columns } as CSSProperties}
      >
        {Array.from({ length: yes }, (_, i) => {
          if (!played) return <i key={i} />;
          const open =
            i < known &&
            Math.floor(((i + 1) * men) / known) > Math.floor((i * men) / known);
          const lag = 200 + Math.round((800 * i) / Math.max(yes - 1, 1));
          return (
            <i
              key={i}
              className={open ? "answered" : i >= known ? "unlisted" : "women"}
              style={{ "--lag": lag + "ms" } as CSSProperties}
            >
              {!open && <span>{i >= known ? "?" : "여"}</span>}
            </i>
          );
        })}
      </div>
    </div>
  );
}

export function TownWall(town: Totals) {
  const { name, total, yes, men, women, unknown, earliest, latest } = town;
  const [round, play] = useState(0);
  const [waiting, wait] = useState(false);
  useEffect(() => {
    try {
      localStorage.setItem("town", name);
    } catch {}
  }, [name]);
  useEffect(() => {
    if (!waiting) return;
    const reply = men ? setTimeout(() => playKnock(true), 460) : undefined;
    const timer = setTimeout(() => wait(false), 1320);
    return () => {
      clearTimeout(reply);
      clearTimeout(timer);
    };
  }, [waiting, round, men]);
  const old = oldRecord(earliest)
    ? town.dates.reduce(
        (sum, { date, count }) => sum + (oldRecord(date) ? count : 0),
        0,
      )
    : 0;
  return (
    <section className="townIntro">
      <h1>{name}</h1>
      <p>
        공중화장실 {total.toLocaleString("ko-KR")}곳 중{" "}
        <strong>기저귀 교환대 기록은 {yes}곳</strong>이에요.
      </p>
      <div className="townStage">
        {yes > 0 && (
          <div className="wallFigure">
            <Doors key={round} {...town} played={round > 0} />
            <small>
              문 하나가 기록 한 곳이에요. 자리는 실제 위치와 관계없어요.
            </small>
          </div>
        )}
        <div className="townAnswer">
          {yes > 0 ? (
            <>
              <h2 aria-live="polite" aria-atomic="true" aria-busy={waiting}>
                {waiting ? (
                  "똑똑…"
                ) : round ? (
                  <>
                    <strong>{men}곳</strong>
                    <small>
                      교환대 기록 {yes}곳 중 남자화장실 ·{" "}
                      {yearRange(earliest, latest)} 기준
                    </small>
                  </>
                ) : (
                  "남자화장실에도 교환대가 있을까요?"
                )}
              </h2>
              <div className="townButtons">
                <button
                  className="townKnock"
                  aria-disabled={waiting}
                  onClick={() => {
                    if (waiting) return;
                    const immediate = reduce();
                    wait(!immediate);
                    play((n) => n + 1);
                    if (!immediate) playKnock();
                    navigator.vibrate?.(men ? [40, 90, 40] : [220]);
                  }}
                >
                  <Icon name="hand" />
                  {round && !waiting ? "다시 두드리기" : "똑똑 두드리기"}
                </button>
                <KnockSound />
              </div>
              {round > 0 && !waiting && (
                <div className="townLegend">
                  <span>
                    <i className="answered" aria-hidden="true" />
                    남자화장실 {men}곳
                  </span>
                  <span>
                    <i className="women" aria-hidden="true">
                      <span>여</span>
                    </i>
                    여자화장실에만 {women}곳
                  </span>
                  {unknown > 0 && (
                    <span>
                      <i className="unlisted" aria-hidden="true">
                        <span>?</span>
                      </i>
                      위치 미기재 {unknown}곳
                    </span>
                  )}
                </div>
              )}
            </>
          ) : (
            <h2>교환대 설치 기록이 없어요.</h2>
          )}
          <small>
            행정안전부 자료 기준일{" "}
            {earliest !== latest && (
              <>
                <time>{earliest}</time> ~{" "}
              </>
            )}
            <time>{latest}</time>
          </small>
          <small>
            {old === town.total
              ? "이 동네 기록은 모두 1년이 넘었어요."
              : old > 0
                ? `공중화장실 자료에 1년 넘은 기록 ${old}곳이 섞여 있어요.`
                : "지금은 다를 수 있어요."}{" "}
            가기 전에 전화로 확인해 보세요.
          </small>
          <TownActions {...town} />
        </div>
      </div>
    </section>
  );
}

export function TownRooms({ name, rooms }: Pick<Town, "name" | "rooms">) {
  const [dong, choose] = useState("");
  if (!rooms.length)
    return (
      <section className="townRooms">
        <h2>남자화장실에 교환대 기록이 없어요.</h2>
        <a
          className="link"
          href={mapUrl(name + " 유아휴게실")}
          target="_blank"
          rel="noreferrer"
        >
          <Icon name="map" />
          지도에서 유아휴게실 찾기
        </a>
      </section>
    );
  const districts = [...new Set(rooms.map((r) => r.dong || "미기재"))].sort(
    (a, b) => a.localeCompare(b, "ko"),
  );
  const list = dong
    ? rooms.filter((r) => (r.dong || "미기재") === dong)
    : rooms;
  const limit = 10;
  return (
    <section className="townRooms">
      <div className="townFilter">
        <h2>
          교환대 기록이 있는 남자화장실{" "}
          <span aria-live="polite">{list.length}곳</span>
        </h2>
        {districts.length > 1 && (
          <label>
            읍면동
            <select value={dong} onChange={(e) => choose(e.target.value)}>
              <option value="">전체</option>
              {districts.map((d) => (
                <option key={d}>{d}</option>
              ))}
            </select>
          </label>
        )}
      </div>
      <RoomList name={name} rooms={list.slice(0, limit)} />
      {list.length > limit && (
        <details key={dong}>
          <summary>화장실 {list.length - limit}곳 더 보기</summary>
          <RoomList name={name} rooms={list.slice(limit)} />
        </details>
      )}
    </section>
  );
}
function RoomList({ name, rooms }: Pick<Town, "name" | "rooms">) {
  return (
    <ul>
      {rooms.map((r, i) => (
        <li key={i}>
          <div>
            <h3>{r.name}</h3>
            <p>{weekendText(r)}</p>
            <p>{r.address || "주소 미기재"}</p>
            <small>
              자료 기준일 <time>{r.date}</time>
              {r.agency && " · " + r.agency}
            </small>
          </div>
          <div className="townLinks">
            <a
              href={mapUrl(r.address || name + " " + r.name)}
              target="_blank"
              rel="noreferrer"
              aria-label={r.name + " 길찾기"}
            >
              <Icon name="map" size={18} />
              길찾기
            </a>
            {r.phone ? (
              <a
                href={"tel:" + r.phone}
                aria-label={r.name + " 전화 확인 " + r.phone}
              >
                <Icon name="phone" size={18} />
                {r.phone}
              </a>
            ) : (
              <a
                href={mapUrl(r.agency || name + " " + r.name)}
                target="_blank"
                rel="noreferrer"
                aria-label={r.name + " 연락처 찾기"}
              >
                <Icon name="search" size={18} />
                연락처 찾기
              </a>
            )}
          </div>
        </li>
      ))}
    </ul>
  );
}
