"use client";
import { useState, useEffect, useContext, useRef, type ReactNode } from "react";
import { Context, Arms, Source } from "./Shell";
import { Icon } from "./icons";
import { Scene } from "./Scene";
import { calendar } from "@/lib/calendar";
import {
  labels,
  mapUrl,
  primary,
  priority,
  regionPath,
  pathFor,
  type Place,
  type Room,
} from "@/lib/core";

export function Directions({ room: r }: { room: Room }) {
  return (
    <div className="actions">
      <a href={mapUrl(r.address || r.name)} target="_blank" rel="noreferrer">
        <Icon name="map" />
        길찾기
      </a>
      {r.phone ? (
        <a href={"tel:" + r.phone}>
          <Icon name="phone" />
          전화 확인
        </a>
      ) : (
        <a href={mapUrl(r.agency || r.name)} target="_blank" rel="noreferrer">
          <Icon name="search" />
          연락처 찾기
        </a>
      )}
    </div>
  );
}
export function Details({ room: r }: { room: Room }) {
  const [old, mark] = useState(
    () => Date.now() - Date.parse(r.date) > 365 * 86400000,
  );
  useEffect(
    () => mark(Date.now() - Date.parse(r.date) > 365 * 86400000),
    [r.date],
  );
  return (
    <div className="details">
      <h3>{r.name}</h3>
      <p>{r.address}</p>
      <p>
        {r.location
          ? "교환대 · " + r.location.replace("+", " · ")
          : labels[r.kind]}
      </p>
      <small>
        행정안전부 기준일 {r.date} · {r.agency} {r.phone || "연락처 미기재"}
      </small>
      {old && (
        <small className="old">
          자료가 1년 넘었어요. 방문 전에 전화로 확인하세요.
        </small>
      )}
    </div>
  );
}
export function Visit({
  place: p,
  other,
  referral,
  children,
}: {
  place: Place;
  other: Room[];
  referral: { slug: string; week: string };
  children: ReactNode;
}) {
  const r = primary(p.rooms);
  const { show, list, save } = useContext(Context);
  const [open, setOpen] = useState(false),
    [drag, move] = useState(0),
    [message, say] = useState(""),
    [manual, text] = useState("");
  const start = useRef<number | null>(null),
    skip = useRef(false),
    result = useRef<HTMLDivElement>(null);
  const reduce = () =>
    typeof matchMedia === "function" &&
    matchMedia("(prefers-reduced-motion: reduce)").matches;
  const saved = list.includes(p.name);
  function toggle() {
    if (open) {
      setOpen(false);
      say("");
      return;
    }
    setOpen(true);
    requestAnimationFrame(() => {
      const el = result.current;
      if (el && el.getBoundingClientRect().top > innerHeight - 380)
        window.scrollTo({
          top:
            el.getBoundingClientRect().top +
            scrollY -
            Math.min(300, innerHeight * 0.37),
          behavior: reduce() ? "instant" : "smooth",
        });
    });
  }
  async function copy(value: string, notice: string) {
    try {
      await navigator.clipboard.writeText(value);
      say(notice);
      text("");
    } catch {
      text(value);
      say("아래 내용을 길게 눌러 복사하세요.");
    }
  }
  async function share() {
    const url = location.origin + pathFor(p.name);
    const title = p.name + " · 아빠가 갈 곳";
    const value = [
      p.name,
      labels[r.kind],
      r.name,
      r.address,
      "행정안전부 기준일 " + r.date,
    ].join("\n");
    if (navigator.share)
      try {
        await navigator.share({ title, text: value, url });
        return;
      } catch (e) {
        if (e instanceof Error && e.name === "AbortError") return;
      }
    await copy(value + "\n" + url, "화장실 정보와 주소를 복사했어요.");
  }
  function download() {
    const url = URL.createObjectURL(
      new Blob([calendar(p.name, r)], { type: "text/calendar;charset=utf-8" }),
    );
    const a = document.createElement("a");
    a.href = url;
    a.download = p.name + ".ics";
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
    say("다음 토요일 오전 10시 일정 파일을 열어 달력에 추가하세요.");
  }
  return (
    <>
      <section className={"hero wrap" + (open ? " active" : "")}>
        <div className="intro">
          <h1>
            아빠도 기저귀를 <br />
            <em>갈 수 있을까?</em>
          </h1>
          <p className="lead">
            AI가 추천한 나들이 장소에서
            <br className="wide" /> 남자화장실에 교환대가 있는지 확인하세요.
          </p>
          <button className="picker" onClick={() => show("search")}>
            <Icon name="pin" size={28} />
            <span>
              <small>{p.region}</small>
              <strong>{p.name}</strong>
            </span>
            <span className="change">
              장소 변경 <Icon name="down" size={18} />
            </span>
          </button>
          <Source {...referral} />
        </div>
        <button
          className={"scene" + (open ? " open" : "")}
          aria-expanded={open}
          aria-controls="result"
          aria-label={open ? "문 닫기" : "남자화장실 문 밀어서 열기"}
          onPointerDown={(e) => {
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
          onPointerCancel={() => {
            start.current = null;
            move(0);
          }}
          onPointerUp={(e) => {
            if (
              start.current !== null &&
              Math.abs(e.clientX - start.current) > 28
            ) {
              skip.current = true;
              toggle();
            }
            start.current = null;
            move(0);
          }}
          onClick={(e) => {
            if (!skip.current || !e.detail) toggle();
            skip.current = false;
          }}
        >
          <Scene open={open} available={r.kind === "men"} drag={drag} />
        </button>
        <Arms />
      </section>
      <div id="result" ref={result} className="wrap" aria-live="polite">
        {open && (
          <section className="result">
            <div>
              <h2>{labels[r.kind]}</h2>
              <Details room={r} />
              <p className="note">
                스타필드 같은 곳은 화장실 밖에 유아휴게실이 따로 있을 수 있어요.
              </p>
            </div>
            <div className="tools">
              <Directions room={r} />
              <div className="actions">
                <button onClick={share}>
                  <Icon name="share" />
                  공유
                </button>
                <button onClick={download}>
                  <Icon name="calendar" />
                  토요일 달력
                </button>
              </div>
              <div className="actions">
                <button
                  className="save"
                  aria-pressed={saved}
                  onClick={() => save(p.name)}
                >
                  <Icon name={saved ? "check" : "bookmark"} />
                  {saved ? "이번 주말에 담았어요" : "이번 주말에 담기"}
                </button>
              </div>
              {r.kind !== "men" && (
                <div className="actions">
                  <button
                    onClick={() =>
                      copy(
                        "안녕하세요. " +
                          r.name +
                          "에 아빠도 쓸 수 있는 기저귀 교환대가 있는지, 있다면 어디에 있는지 알려 주세요. 아직 없다면 남자화장실이나 공용 공간에 설치를 부탁드립니다. 감사합니다.",
                        "관리기관에 보낼 문구를 복사했어요.",
                      )
                    }
                  >
                    <Icon name="copy" />
                    관리기관에 보낼 문구 복사
                  </button>
                </div>
              )}
              {message && <p role="status">{message}</p>}
              {manual && (
                <textarea
                  readOnly
                  value={manual}
                  onFocus={(e) => e.target.select()}
                />
              )}
            </div>
            {r.kind !== "men" && (
              <div className="span">
                <h2>같은 지역에서 갈 수 있는 곳</h2>
                {other.length ? (
                  other.map((o) => (
                    <div className="alternative" key={o.id}>
                      <div>
                        <b>
                          {
                            ["같은 도로", "같은 동·읍·면·리", p.region][
                              priority(p.rooms, o)
                            ]
                          }
                        </b>
                        <Details room={o} />
                      </div>
                      <Directions room={o} />
                    </div>
                  ))
                ) : (
                  <p>
                    이 지역은 남자화장실에 교환대가 있다고 확인된 대안이 없어요.{" "}
                    <a className="link" href={mapUrl(p.region + " 유아휴게실")}>
                      지도에서 유아휴게실 찾기
                    </a>
                  </p>
                )}
              </div>
            )}
            {p.rooms.length > 1 && (
              <details className="span">
                <summary>이 장소의 다른 화장실 {p.rooms.length - 1}곳</summary>
                {p.rooms
                  .filter((o) => o.id !== r.id)
                  .map((o) => (
                    <div key={o.id} className="alternative">
                      <Details room={o} />
                      <Directions room={o} />
                    </div>
                  ))}
              </details>
            )}
            <a className="link" href={regionPath(p.region)}>
              {p.region} 더 보기
            </a>
            <div className="actions">
              <button onClick={() => show("search")}>다른 장소 찾기</button>
            </div>
          </section>
        )}
      </div>
      {children}
    </>
  );
}
