"use client";
import { useState, useEffect, useContext, useRef, type ReactNode } from "react";
import { Context, Arms } from "./Shell";
import { Icon } from "./icons";
import { Count, Door, Memo, reduce } from "./Doors";
import { calendar } from "@/lib/calendar";
import {
  labels,
  mapUrl,
  primary,
  priority,
  regionPath,
  pathFor,
  source,
  type Referral,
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
        행정안전부 기준일 {r.date} · {r.agency}{" "}
        <span className="phone">{r.phone || "연락처 미기재"}</span>
      </small>
      {old && (
        <small className="old">
          자료가 1년 넘었어요.{" "}
          {r.phone
            ? "방문 전에 전화로 확인하세요."
            : "지도에서 연락처를 찾아 확인하세요."}
        </small>
      )}
    </div>
  );
}
export type Citation = Pick<Referral, "slug" | "text" | "week">;
export function Citations({ rows }: { rows: Citation[] }) {
  return (
    <div>
      {[...new Set(rows.map((q) => q.slug))].map((slug) => {
        const all = rows
          .filter((q) => q.slug === slug)
          .sort((a, b) => b.week.localeCompare(a.week));
        return (
          <div className="citation dates" key={slug}>
            <a href={"/q/" + slug}>{all[0].text}</a>
            <div>
              {all.map((q) => (
                <a
                  key={q.week}
                  className="source"
                  href={source(slug)}
                  target="_blank"
                  rel="noreferrer"
                  title={"GenRank · " + q.week + " 측정 주"}
                  aria-label={q.text + " GenRank · " + q.week + " 측정 주"}
                >
                  {q.week.slice(5).replace("-", ".")}
                </a>
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}
export type DestinationData = {
  place: Place;
  other: Room[];
  referral: Referral;
  refs: Citation[];
  next: string;
  notice: string;
};
export function Start({
  initial,
  choices,
  lead,
}: {
  initial: DestinationData;
  choices?: DestinationData[];
  lead?: string;
}) {
  const { region, ready } = useContext(Context);
  const current = choices?.find((d) => d.place.region === region) ?? initial;
  const { place: p, refs, notice } = current;
  return (
    <div className={choices && !ready ? "pendingHome" : undefined}>
      <Visit key={p.name} {...current} lead={lead}>
        <div className="wrap evidence">
          <details open={!choices}>
            <summary>
              {p.name} · 화장실 {p.rooms.length}곳의 기록
            </summary>
            <p>
              {labels[primary(p.rooms).kind]} ·{" "}
              <a className="link" href={regionPath(p.region)}>
                {p.region}
              </a>
            </p>
            <div className="records">
              {p.rooms.map((r) => (
                <div key={r.id} className="alternative">
                  <Details room={r} />
                  <Directions room={r} />
                </div>
              ))}
            </div>
            {refs.length ? (
              <>
                <small>GenRank 질문별 측정 주 · 월.일</small>
                <Citations rows={refs} />
              </>
            ) : (
              <p>최근 측정 주에는 이 장소의 추천 기록이 없어요.</p>
            )}
          </details>
          <p className="notice">
            {notice}
            {choices && (
              <a className="link" href={pathFor(p.name)}>
                {p.name} 상세 보기
              </a>
            )}
          </p>
        </div>
      </Visit>
    </div>
  );
}
export function Visit({
  place: p,
  other,
  referral,
  next,
  lead,
  children,
}: {
  place: Place;
  other: Room[];
  referral: Referral;
  next: string;
  lead?: string;
  children: ReactNode;
}) {
  const r = primary(p.rooms);
  const { show, list, save } = useContext(Context);
  const [open, setOpen] = useState(false),
    [message, say] = useState(""),
    [manual, text] = useState("");
  const result = useRef<HTMLDivElement>(null);
  const area = useRef<HTMLDivElement>(null);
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
          // 결과를 끌어올려도 열린 문 안의 안내지는 남겨 둔다.
          top:
            scrollY +
            Math.min(
              el.getBoundingClientRect().top -
                Math.min(300, innerHeight * 0.37),
              (area.current?.querySelector(".scene")?.getBoundingClientRect()
                .top ?? 0) - 8,
            ),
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
            {lead ??
              "AI가 추천한 나들이 장소에서 남자화장실에 교환대가 있는지 확인하세요."}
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
        </div>
        <div className="doorArea" ref={area}>
          <Memo info={referral} />
          <Door name={p.name} kind={r.kind} open={open} toggle={toggle} />
          <div className="nextRow">
            <a className="next" href={next}>
              다음 문
            </a>
          </div>
        </div>
        <Arms />
      </section>
      <div id="result" ref={result} className="wrap" aria-live="polite">
        {open && (
          <section className="result">
            <div>
              <h2>{labels[r.kind]}</h2>
              <Count info={referral} />
              <Details room={r} />
              {/(몰|스타필드|아울렛|스퀘어원|디큐브시티|트리플 스트리트|테마파크|경주월드|서울랜드|벡스코|한국잡월드|스파비스|국립.*관|세종문화회관)/.test(
                p.name,
              ) && (
                <p className="note">
                  큰 시설은 화장실 밖에 유아휴게실이 따로 있을 수 있어요.
                </p>
              )}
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
