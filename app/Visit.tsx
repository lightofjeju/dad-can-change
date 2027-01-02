"use client";
import { useEffect, useRef, useState, useContext, type ReactNode } from "react";
import { Ask, type AnswerStats } from "./Ask";
import { Context, Arms } from "./Shell";
import { Icon } from "./icons";
import { Proof, Recommendation, Count, Door, Memo } from "./Doors";
import { PlaceSource, QuestionSource } from "./PlaceSource";
import national from "../data/national.json";
import { oldRecord, period } from "@/lib/measurement";
import { calendar, outing, reminder } from "@/lib/calendar";
import {
  hours,
  isOpen,
  readVisit,
  visitText,
  weekendClosed,
  weekendText,
  type VisitAt,
} from "@/lib/hours";
import {
  forMom,
  labels,
  mapUrl,
  primary,
  priority,
  regionPath,
  pathFor,
  type Referral,
  type Place,
  type Room,
} from "@/lib/core";

export function Directions({
  room: r,
  alternative = false,
  place = r.placeName ?? "",
}: {
  room: Room;
  place?: string;
  alternative?: boolean;
}) {
  const normalize = (s: string) => s.toLowerCase().replace(/\s/g, "");
  const target = normalize(r.name).includes(normalize(place))
    ? r.name
    : place + " " + r.name;
  return (
    <div className="actions">
      <a
        aria-label={(alternative ? "대신 갈 곳 · " : "") + target + " 길찾기"}
        href={mapUrl(target)}
        target="_blank"
        rel="noreferrer"
      >
        <Icon name="map" />
        <span>
          <span className="mapName">
            {alternative ? r.name : place || r.name}{" "}
          </span>
          길찾기
        </span>
      </a>
      {r.phone ? (
        <a aria-label={target + " 전화 확인"} href={"tel:" + r.phone}>
          <Icon name="phone" />
          전화 확인
        </a>
      ) : (
        <a
          aria-label={target + " 연락처 찾기"}
          href={mapUrl(r.agency || r.name)}
          target="_blank"
          rel="noreferrer"
        >
          <Icon name="search" />
          연락처 찾기
        </a>
      )}
    </div>
  );
}
function OpeningHours({ room }: { room: Room }) {
  const { h, d } = room;
  const text = weekendText(room);
  const simple =
    !d || /^(?:상시|24시간|연중무휴|[\d:시분; ]+[~∼～–-][\d:시분; ]+)$/.test(d);
  const showRaw =
    !simple ||
    h === "미개방" ||
    h === "불규칙" ||
    text === "여는 시간을 알 수 없어요";
  return (
    <>
      {weekendClosed(room) ? (
        <strong>토·일에 연다는 기록이 없어요</strong>
      ) : (
        <small>{text}</small>
      )}
      {showRaw && (h || d) && (
        <small>등록된 글: {[h, d].filter(Boolean).join(" · ")}</small>
      )}
    </>
  );
}

export function Details({
  room: r,
  summary = false,
}: {
  room: Room;
  summary?: boolean;
}) {
  const old = oldRecord(r.date);
  return (
    <div className="details">
      {!summary && <h3>{r.name}</h3>}
      <OpeningHours room={r} />
      <p>{r.address}</p>
      <p>
        {r.location && r.kind !== "unknown"
          ? "교환대 · " + r.location.replace("+", " · ")
          : labels[r.kind]}
      </p>
      <small>
        <span className="recordDate">
          행정안전부 기준일 <time>{r.date}</time> ·{" "}
        </span>
        {r.agency}{" "}
        <span className="phone">{r.phone || "표시할 번호가 없어요"}</span>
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
              <QuestionSource slug={slug} text={all[0].text} />
              <small>
                {all.map((q, i) => (
                  <time key={q.week}>
                    {i ? ", " : ""}
                    {q.week}
                  </time>
                ))}
              </small>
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
  queried?: boolean;
};
export function DatedText({ text }: { text: string }) {
  return (
    <span>
      {text
        .split(/(\d{4}-\d{2}-\d{2})/)
        .map((part, i) => (i % 2 ? <time key={i}>{part}</time> : part))}
    </span>
  );
}
export function Start({
  below = false,
  initial,
  choices,
  lead,
  findings,
  survey,
  children,
  weeks,
}: {
  below?: boolean;
  initial: DestinationData;
  choices?: DestinationData[];
  findings?: ReactNode;
  survey?: AnswerStats;
  children?: ReactNode;
  weeks?: number;
  lead?: string;
}) {
  const { region, ready } = useContext(Context);
  const current = choices?.find((d) => d.place.region === region) ?? initial;
  const { place: p, refs, notice } = current;
  return (
    <div className={choices && !ready ? "pendingHome" : undefined}>
      <Visit
        key={p.name}
        {...current}
        below={below}
        lead={lead}
        findings={findings}
        survey={survey}
        weeks={weeks}
      >
        {children}
        <div className="wrap evidence">
          <details className="allEvidence" open={!choices}>
            <summary>
              {p.name} · 화장실 {p.rooms.length}곳의 기록
            </summary>
            <p>
              {labels[primary(p.rooms, p.name).kind]} ·{" "}
              <a className="link" href={regionPath(p.region)}>
                {p.region}
              </a>
            </p>
            <PlaceSource name={p.name} />
            <div className="records">
              {p.rooms.map((r) => (
                <div key={r.id} className="alternative">
                  <Details room={r} />
                  <Directions room={r} place={p.name} />
                </div>
              ))}
            </div>
            {refs.length ? (
              <>
                <small>GenRank 질문별 측정 주</small>
                <Citations rows={refs} />
              </>
            ) : (
              <p>최근 측정 주에는 이 장소의 추천 기록이 없어요.</p>
            )}
          </details>
          <p className="notice">
            <DatedText text={notice} />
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
  below = false,
  place: p,
  other,
  referral,
  next,
  lead,
  refs = [],
  findings,
  survey,
  queried = false,
  weeks,
  children,
}: {
  below?: boolean;
  place: Place;
  other: Room[];
  referral: Referral;
  next: string;
  lead?: string;
  refs?: Citation[];
  findings?: ReactNode;
  survey?: AnswerStats;
  queried?: boolean;
  weeks?: number;
  children: ReactNode;
}) {
  const [visit, setVisit] = useState<VisitAt>();
  // 갈 시각을 골라 왔으면 그때 여는 화장실을 먼저 보여 준다.
  // 엄마로 두드리다 왔으면 여자화장실 기록으로 같은 화면을 보여 준다.
  const mom = !!visit?.mom;
  const usable = (o: Room) => (mom ? forMom(o) : o.kind === "men");
  const theirs = mom ? p.rooms.filter(forMom) : [];
  const usual = primary(theirs.length ? theirs : p.rooms, p.name);
  const mine = [usual, ...p.rooms.filter((o) => o.id !== usual.id)].filter(
    usable,
  );
  const openAt = (o: Room) =>
    !!visit && isOpen(hours(o, visit.date), visit.minute);
  const r =
    (visit && (mine.find(openAt) ?? mine.find((o) => !hours(o, visit.date)))) ??
    usual;
  const closed = !!visit && usable(r) && !!hours(r, visit.date) && !openAt(r);
  const away = !usable(r) || closed;
  // 대신 갈 곳은 남자화장실만 모아 두었으므로 엄마에게는 보여 주지 않는다.
  const spare =
    !away || mom ? [] : (visit ? other.filter(openAt) : other).slice(0, 3);
  const records = p.rooms.filter((o) => usable(o) && o.id !== r.id);
  const first = spare[0];
  const label = !mom
    ? labels[r.kind]
    : usable(r)
      ? "여자화장실에 기록이 있어요"
      : r.kind === "men"
        ? "남자화장실에만 기록이 있어요"
        : labels[r.kind];
  const heading = closed ? visitText(visit!) + "에는 닫아요" : label;
  const basis = (o: Room) =>
    [
      "같은 도로",
      "같은 " + (o.dong.match(/[동리읍면](?=\d+가$|$)/)?.[0] || "동"),
      "같은 시군구",
    ][priority(p.rooms, o)];
  const { show, list, save, armKnown, now } = useContext(Context);
  const hero = useRef<HTMLElement>(null);
  const [open, setOpen] = useState(false),
    [message, say] = useState(""),
    [manual, text] = useState("");
  const [openedOnce, rememberOpen] = useState(false);
  const saved = list.includes(p.name);
  const dateText =
    `${r.date.slice(0, 4)}년 기록 · 기준일 ${r.date} · ` +
    (queried ? "오늘 조회했어요." : `${national.received}에 받은 자료예요.`);
  useEffect(() => {
    const at = readVisit(window.location.hash);
    setVisit(at);
    if (at || window.location.hash === "#result") {
      rememberOpen(true);
      setOpen(true);
    }
  }, []);
  useEffect(() => {
    if (visit)
      document.getElementById("result")?.scrollIntoView?.({
        block: "start",
        behavior: "instant",
      });
  }, [visit]);
  useEffect(() => {
    if (open && below)
      hero.current?.scrollIntoView?.({ block: "start", behavior: "instant" });
  }, [open, below]);
  function toggle() {
    if (open) {
      setOpen(false);
      say("");
      return;
    }
    rememberOpen(true);
    setOpen(true);
    text("");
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
      label,
      ...(closed ? [heading] : []),
      r.name,
      r.address,
      dateText,
      ...(first
        ? [
            "",
            "대신 갈 곳 · " + first.name,
            first.address,
            "남자화장실 교환대 기록 · " + first.date,
          ]
        : []),
      "가기 전에 전화로 확인해 보세요.",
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
    const current = new Date();
    const url = URL.createObjectURL(
      new Blob(
        [calendar(p.name, r, current, location.origin + pathFor(p.name))],
        {
          type: "text/calendar;charset=utf-8",
        },
      ),
    );
    const a = document.createElement("a");
    a.href = url;
    a.download = p.name + ".ics";
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
    say(
      outing(current).label +
        " 일정 파일을 열어 달력에 추가하세요." +
        (reminder(current) ? " 전날 저녁 8시 알림도 넣었어요." : ""),
    );
  }
  const originalActions = (
    <>
      <div className="secondaryActions">
        <button onClick={share}>
          <Icon name="share" />
          공유
        </button>
        <button onClick={download}>
          <Icon name="calendar" />
          {now && outing(now).label + " "}
          {saved ? "달력 받기" : "달력"}
        </button>
        <button
          className="save"
          aria-pressed={saved}
          onClick={() => save(p.name, r.kind)}
        >
          <Icon name={saved ? "check" : "bookmark"} />
          {saved ? "담았어요" : "이번 주말에 담기"}
        </button>
        {!mom && r.kind !== "men" && (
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
        )}
      </div>
      {message && <p role="status">{message}</p>}
      {manual && (
        <textarea
          readOnly
          aria-label="복사할 내용"
          value={manual}
          onFocus={(e) => e.target.select()}
        />
      )}
    </>
  );
  return (
    <>
      <section ref={hero} className={"hero wrap" + (open ? " active" : "")}>
        <div className="intro">
          {below ? (
            <h2>한 곳씩 두드려 보기</h2>
          ) : (
            <>
              <h1>
                아빠도 기저귀를 <br />
                <em>갈 수 있을까?</em>
              </h1>
              <p className="lead">
                {lead ??
                  "AI가 추천한 나들이 장소에서 남자화장실에 교환대가 있는지 확인하세요."}
              </p>
            </>
          )}
          <div className="memo placeMemo">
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
            {!open && <Memo info={referral} inline />}
          </div>
        </div>
        <div className="doorArea">
          <Door
            date={r.date}
            name={p.name}
            kind={!mom ? r.kind : usable(r) ? "men" : "none"}
            room={mom ? "여자화장실" : undefined}
            open={open}
            toggle={toggle}
          />
          <div className="nextRow">
            {(openedOnce || armKnown) && <Arms />}
            <a className="next" href={next}>
              다음 문
            </a>
          </div>
        </div>
      </section>
      <span className="srOnly" role="status" aria-live="polite">
        {open ? p.name + ", " + heading : ""}
      </span>
      <div id="result" className="wrap">
        {open && (
          <section className="result">
            <div className="resultLead">
              <h2>{heading}</h2>
              <h3 className="primaryName">{r.name}</h3>
              <OpeningHours room={r} />
              <small>
                <DatedText text={dateText} />
              </small>
              {mom && (
                <button
                  className="link"
                  onClick={() =>
                    setVisit({ date: visit!.date, minute: visit!.minute })
                  }
                >
                  아빠 기준으로 보기
                </button>
              )}
            </div>
            <div
              className="tools"
              role="region"
              aria-label={first ? "대신 갈 곳" : p.name}
            >
              {first && (
                <div className="nearest">
                  <h3>
                    대신 갈 곳 <span>· {basis(first)}</span>
                  </h3>
                  <strong>{first.name}</strong>
                  {visit && <small>{visitText(visit)}에 여는 곳이에요.</small>}
                  <OpeningHours room={first} />
                  <small>
                    {first.date.slice(0, 4)}년 기록 · 기준일{" "}
                    <time>{first.date}</time>
                  </small>
                </div>
              )}
              {first ? (
                <Directions room={first} alternative />
              ) : (
                <Directions room={r} place={p.name} />
              )}
              <Recommendation
                name={p.name}
                showName={!!first}
                info={referral}
                weeks={weeks ?? period(refs).weeks.length}
              />
              {away && !first && (
                <div className="noAlternative">
                  <small>
                    {mom ? (
                      "대신 갈 곳은 남자화장실 기록에서만 찾아요. 지도에서 유아휴게실을 찾아보세요."
                    ) : (
                      <>
                        이 지역에서 {visit && visitText(visit) + "에 여는 "}대신
                        갈 곳은 기록으로 확인하지 못했어요.
                      </>
                    )}
                  </small>
                  <a className="next" href={mapUrl(p.region + " 유아휴게실")}>
                    유아휴게실 길찾기
                  </a>
                </div>
              )}
              {first && (
                <div className="nearDetail">
                  <h3 className="recordHeading">대신 갈 곳 · {first.name}</h3>
                  <small>거리는 지도에서 확인하세요.</small>
                  <Details room={first} summary />
                </div>
              )}
              {!away && originalActions}
            </div>
            <div
              className="recordBody"
              role="region"
              aria-label={p.name + " 화장실 정보"}
            >
              <h3 className="recordHeading">
                {!away ? "주소와 이용 정보" : "원래 장소 · " + p.name}
              </h3>
              <Details room={r} summary />
              {away && (
                <div className="originalTools">
                  {first && <Directions room={r} place={p.name} />}
                  {originalActions}
                </div>
              )}

              {records.length > 0 && (
                <div className="recordNames">
                  <b>
                    기록이 있는 화장실 {records.length + 1}곳{" "}
                    <small>위 화장실 포함</small>
                  </b>
                  <ul>
                    {records.slice(0, 5).map((o) => (
                      <li key={o.id}>{o.name}</li>
                    ))}
                  </ul>
                  {records.length > 5 && (
                    <details>
                      <summary>더 보기 · {records.length - 5}곳</summary>
                      <ul>
                        {records.slice(5).map((o) => (
                          <li key={o.id}>{o.name}</li>
                        ))}
                      </ul>
                    </details>
                  )}
                </div>
              )}
              <Count info={referral} refs={refs} />
              {/(몰|스타필드|아울렛|스퀘어원|트리플 스트리트|테마파크|경주월드|서울랜드|벡스코|한국잡월드|스파비스|국립.*관|세종문화회관)/.test(
                p.name,
              ) && (
                <p className="note">
                  큰 시설은 화장실 밖에 유아휴게실이 따로 있을 수 있어요.
                </p>
              )}
            </div>
            {spare.length > 1 && (
              <details className="span">
                <summary>
                  이 지역의 다른 남자화장실 {spare.length - 1}곳
                </summary>
                <small>
                  교환대 기록이 있어요. 거리는 지도에서 확인해 주세요.
                </small>
                {spare.slice(1).map((o) => (
                  <div className="alternative" key={o.id}>
                    <div>
                      <b>{basis(o)}</b>
                      <Details room={o} />
                    </div>
                    <Directions room={o} />
                  </div>
                ))}
              </details>
            )}
            <div className="span">
              <Ask name={p.name} place />
            </div>
            {p.rooms.length > 1 && (
              <details className="span">
                <summary>이 장소의 다른 화장실 {p.rooms.length - 1}곳</summary>
                {p.rooms
                  .filter((o) => o.id !== r.id)
                  .map((o) => (
                    <div key={o.id} className="alternative">
                      <Details room={o} />
                      <Directions room={o} place={p.name} />
                    </div>
                  ))}
              </details>
            )}
            <a className="link" href={regionPath(p.region)}>
              {p.region} 더 보기
            </a>
          </section>
        )}
      </div>
      {children}
      {survey && (
        <section className="findings">
          <div className="wrap">
            <h2>찾은 사실</h2>
            {!open && <Proof rows={survey.refs} overall />}
            {findings}
          </div>
        </section>
      )}
    </>
  );
}
export function ShareFact({ text }: { text?: string } = {}) {
  const [message, setMessage] = useState("");
  async function share() {
    const url = location.origin + "/image/fact";
    try {
      if (navigator.share) {
        if (navigator.canShare) {
          const res = await fetch(url);
          if (!res.ok) throw Error();
          const files = [
            new File([await res.blob()], "아빠가 갈 곳.png", {
              type: "image/png",
            }),
          ];
          if (navigator.canShare({ files })) {
            await navigator.share({ files, text, title: "아빠가 갈 곳" });
            return;
          }
        }
        await navigator.share({ url, text, title: "아빠가 갈 곳" });
      } else {
        await navigator.clipboard.writeText(text ? text + "\n" + url : url);
        setMessage("공유 그림 주소를 복사했어요.");
      }
    } catch (e) {
      if (!(e instanceof Error && e.name === "AbortError"))
        setMessage("그림을 열어 직접 저장하세요.");
    }
  }
  return (
    <div className="fact">
      <button className="next" onClick={share}>
        <Icon name="share" />이 사실 알리기
      </button>{" "}
      <a className="link" href="/image/fact">
        그림 보기
      </a>
      <p role="status">{message}</p>
    </div>
  );
}
