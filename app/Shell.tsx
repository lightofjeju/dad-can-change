"use client";
import {
  createContext,
  useContext,
  useState,
  useEffect,
  useRef,
  type ReactNode,
} from "react";
import national from "../data/national.json";
import { QuestionSource } from "./PlaceSource";
import { Icon, Logo } from "./icons";
import { nextSaturday, outing } from "@/lib/calendar";
import {
  compact,
  mapUrl,
  pathFor,
  regionPath,
  townPath,
  type Kind,
} from "@/lib/core";
export type Entry = {
  name: string;
  region: string;
  aliases: string[];
  kind: Kind;
  slug: string;
  week: string;
};
type Panel = "towns" | "search" | "saved" | "questions" | "regions";
type Trip = { name: string; kind: Kind; date: string };
type RecordStatus = { date?: string; kind: Kind; saved: boolean };
type Settings = {
  now: Date | null;
  town: string;
  region: string;
  ready: boolean;
  arm: string;
  armKnown: boolean;
  setArm: (a: string) => void;
  show: (p: Panel) => void;
  list: string[];
  save: (s: string, kind: Kind) => void;
};
export const Context = createContext<Settings>(null!);
function write(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}
const tabs = {
  search: "장소",
  towns: "동네",
  regions: "지역",
  questions: "질문",
  saved: "이번 주말",
};
function restore(data: unknown[], entries: Entry[]) {
  const trips = new Map<string, Trip>();
  const retained: unknown[] = [];
  const saturday = nextSaturday();
  for (const item of data) {
    const raw = typeof item === "string" ? { name: item } : item;
    if (
      !raw ||
      typeof raw !== "object" ||
      !("name" in raw) ||
      typeof raw.name !== "string"
    ) {
      retained.push(item);
      continue;
    }
    const name = raw.name;
    const entry = entries.find(
      (e) => e.name === name || e.aliases.includes(name),
    );
    // 이번 대조에서 제외된 장소는 조회하지 않되 기기에 남아 있는 값을 보존한다.
    if (!entry) {
      retained.push(item);
      continue;
    }
    // 이름만 저장하던 버전에서는 처음 불러온 주말과 저장본이 비교 기준이다.
    const date =
      "date" in raw &&
      typeof raw.date === "string" &&
      /^\d{4}-\d\d-\d\d$/.test(raw.date)
        ? raw.date
        : saturday;
    const kind =
      "kind" in raw &&
      typeof raw.kind === "string" &&
      Object.hasOwn(compact, raw.kind)
        ? (raw.kind as Kind)
        : entry.kind;
    trips.set(date + entry.name, { name: entry.name, kind, date });
  }
  return { trips: [...trips.values()], retained };
}

async function readRecord(entry: Entry): Promise<RecordStatus> {
  try {
    const res = await fetch("/api/weekend/" + encodeURIComponent(entry.name));
    if (res.ok) {
      const current = await res.json();
      if (Object.hasOwn(compact, current.kind)) return current;
    }
  } catch {
    // 오프라인에서도 목록을 열 수 있다.
  }
  return { kind: entry.kind, saved: true };
}
export function Shell({
  entries,
  unchecked = [],
  questions,
  regions,
  towns = [],
  children,
}: {
  entries: Entry[];
  unchecked?: { name: string; slug: string; week: string }[];
  questions: { text: string; slug: string; week: string }[];
  regions: string[];
  towns?: string[];
  children: ReactNode;
}) {
  const [town, setTown] = useState("");
  const [region, remember] = useState(""),
    [ready, loaded] = useState(false);
  const [armKnown, knowArm] = useState(false),
    [arm, set] = useState("left"),
    [trips, change] = useState<Trip[]>([]),
    [records, setRecords] = useState<Record<string, RecordStatus>>({}),
    [panel, pick] = useState<Panel>("search"),
    [query, filter] = useState(""),
    [temporary, warn] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const request = useRef(0);
  const retained = useRef<unknown[]>([]);
  const [now, setNow] = useState<Date | null>(null);
  const saturday = now ? nextSaturday(now) : "";
  const currentTrips = trips.filter((t) => t.date === saturday);
  const pastTrips = trips.filter((t) => t.date < saturday);
  const futureTrips = trips.filter((t) => t.date > saturday);
  const weekend = currentTrips.map((t) => t.name);
  const list = [...weekend, ...(now ? futureTrips.map((t) => t.name) : [])];
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    function refresh() {
      clearTimeout(timer);
      const current = new Date();
      setNow(current);
      timer = setTimeout(refresh, 3600000 - (+current % 3600000));
    }
    refresh();
    window.addEventListener("pageshow", refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("pageshow", refresh);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, []);
  useEffect(() => {
    try {
      const lastTown = localStorage.getItem("town");
      if (lastTown && towns.includes(lastTown)) setTown(lastTown);
      remember(localStorage.getItem("region") || "");
      const remembered = localStorage.getItem("arm");
      if (remembered === "left" || remembered === "right") {
        set(remembered);
        knowArm(true);
      }
      const data = JSON.parse(localStorage.getItem("weekend") || "[]");
      if (Array.isArray(data)) {
        const restored = restore(data, entries);
        change(restored.trips);
        retained.current = restored.retained;
        const migrated = JSON.stringify([
          ...restored.trips,
          ...restored.retained,
        ]);
        if (JSON.stringify(data) !== migrated && !write("weekend", migrated))
          warn(true);
      }
    } catch {
      warn(true);
    }
    loaded(true);
  }, [entries]);
  function show(p: Panel) {
    pick(p);
    filter("");
    if (p === "saved") {
      const id = ++request.current;
      setRecords({});
      for (const e of entries.filter((e) =>
        trips.some((t) => t.name === e.name),
      )) {
        void readRecord(e).then((record) => {
          if (request.current === id)
            setRecords((prev) => ({ ...prev, [e.name]: record }));
        });
      }
    }
    dialog.current?.showModal();
    dialog.current?.scrollTo(0, 0);
  }
  function setArm(a: string) {
    knowArm(true);
    set(a);
    if (!write("arm", a)) warn(true);
  }
  function updateTrips(next: Trip[]) {
    change(next);
    if (!write("weekend", JSON.stringify([...next, ...retained.current])))
      warn(true);
  }
  function save(name: string, kind: Kind) {
    // 일요일 저녁에 담으면 달력과 같이 다음 주말로 잡는다.
    const date = nextSaturday(outing(new Date()).start);
    const existing = trips.find((t) => t.name === name && t.date >= saturday);
    updateTrips(
      existing
        ? trips.filter((t) => t !== existing)
        : [...trips, { name, kind, date }],
    );
  }
  const match = (s: string) =>
    s
      .toLowerCase()
      .replaceAll(" ", "")
      .includes(query.trim().toLowerCase().replaceAll(" ", ""));
  const hits = entries.filter((e) =>
    [e.name, e.region, ...e.aliases].some(match),
  );
  const preferred = (a: string, b: string) =>
    Number(b === region) - Number(a === region);
  hits.sort((a, b) => preferred(a.region, b.region));
  const matchedTowns = towns
    .filter(
      (name) =>
        match(name) ||
        match(name.replace(/특별자치도|특별시|광역시|특별자치시/g, "")),
    )
    .sort((a, b) => Number(b === town) - Number(a === town));
  const townRow = (name: string) => (
    <a
      key={name}
      className="row townRow"
      href={townPath(name)}
      onClick={() => write("town", name)}
    >
      <Icon name="pin" size={18} />
      {name}
    </a>
  );
  const more =
    panel === "search" && query.trim()
      ? unchecked.filter((e) => match(e.name))
      : [];
  function hit(e: Entry, trip?: Trip) {
    const record = trip && records[e.name];
    const kind = record?.kind ?? trip?.kind ?? e.kind;
    return (
      <div className="hit" key={(trip?.date ?? "") + e.name}>
        <a href={pathFor(e.name)}>
          <MiniDoor kind={kind} />
          <span>
            <strong>{e.name}</strong>
            <small>
              {e.region} · {compact[kind]}
            </small>
            {trip && (
              <>
                <small>
                  <time>{trip.date}</time> 토요일
                </small>
                {record && record.kind !== trip.kind && (
                  <small>
                    <b>담은 뒤 기록이 바뀐 곳</b> · 담을 때는{" "}
                    {compact[trip.kind]}
                  </small>
                )}
                <small>
                  {!record ? (
                    "기록을 확인하고 있어요."
                  ) : record.date ? (
                    <>
                      {record.date.slice(0, 4)}년 기록 · 기준일{" "}
                      <time>{record.date}</time> ·{" "}
                      {record.saved ? (
                        <>
                          <time>{national.received}</time>에 받은 자료예요.
                        </>
                      ) : (
                        "오늘 조회했어요."
                      )}
                    </>
                  ) : record.saved ? (
                    <span className="savedDate">
                      {national.received}에 받은 자료예요.
                    </span>
                  ) : (
                    "기준일을 확인하지 못했어요."
                  )}
                </small>
              </>
            )}
          </span>
        </a>
        <div>
          <Source {...e} />
          {trip && (
            <button
              aria-label={
                e.name +
                (trip.date === saturday ? "" : " " + trip.date) +
                " 빼기"
              }
              onClick={() => updateTrips(trips.filter((t) => t !== trip))}
            >
              빼기
            </button>
          )}
        </div>
      </div>
    );
  }
  function savedRows(group: Trip[]) {
    return group.map((t) => {
      const entry = entries.find((e) => e.name === t.name);
      return entry ? hit(entry, t) : null;
    });
  }
  return (
    <Context.Provider
      value={{
        now,
        town,
        region,
        ready,
        arm,
        armKnown,
        setArm,
        list,
        save,
        show,
      }}
    >
      <div data-arm={arm} data-ready={ready}>
        <header>
          <div className="wrap bar">
            <a className="brand" href="/">
              <Logo />
              아빠가 갈 곳
            </a>
            <nav>
              <button onClick={() => show("search")}>
                <Icon name="search" />
                <span>장소 찾기</span>
              </button>
              <button onClick={() => show("saved")}>
                <Icon name="bookmark" />
                이번 주말 <b>{weekend.length}</b>
              </button>
            </nav>
          </div>
        </header>
        {weekend.length > 0 && window.location.pathname === "/" && (
          <nav className="wrap weekendLinks" aria-label="이번 주말에 담은 장소">
            <strong>이번 주말</strong>
            {weekend.map((name) => (
              <a className="link" key={name} href={pathFor(name) + "#result"}>
                {name}
              </a>
            ))}
          </nav>
        )}
        {temporary && (
          <p role="status" className="wrap">
            기기에 저장할 수 없어 이 화면에서만 선택이 유지돼요.
          </p>
        )}
        {children}
        <footer>
          <div className="wrap">
            <strong>아빠가 갈 곳</strong>
            <span>
              출처:{" "}
              <a
                href="https://www.genrank.com/ko-kr"
                target="_blank"
                rel="noreferrer"
              >
                GenRank.com
              </a>
              , 행정안전부 공중화장실 정보
            </span>
            <button onClick={() => show("search")}>
              <Icon name="search" />
              다른 장소 찾기
            </button>
          </div>
        </footer>
        <dialog
          ref={dialog}
          aria-label="나들이 찾기"
          onClick={(e) => {
            if (e.target === e.currentTarget) dialog.current?.close();
          }}
        >
          <div className="sheet">
            <div className="sheetTop">
              <div className="between">
                <h2>{panel === "saved" ? "이번 주말" : "나들이 찾기"}</h2>
                <button
                  aria-label="닫기"
                  onClick={() => dialog.current?.close()}
                >
                  <Icon name="close" />
                </button>
              </div>
              <div className="tabs">
                {(Object.keys(tabs) as Panel[]).map((k) => (
                  <button
                    key={k}
                    aria-pressed={panel === k}
                    onClick={() => show(k)}
                  >
                    {tabs[k]}
                  </button>
                ))}
              </div>
              {panel !== "saved" && (
                <input
                  aria-label="검색"
                  type="search"
                  placeholder={
                    panel === "search"
                      ? "장소나 시군구 검색"
                      : panel === "towns"
                        ? "시군구 검색"
                        : tabs[panel] + " 검색"
                  }
                  value={query}
                  onChange={(e) => filter(e.target.value)}
                />
              )}
            </div>
            {panel === "towns" ? (
              matchedTowns.length ? (
                matchedTowns.map(townRow)
              ) : (
                <p>시군구 이름으로 다시 찾아보세요.</p>
              )
            ) : panel === "regions" ? (
              regions
                .filter(match)
                .sort(preferred)
                .map((r) => (
                  <a
                    key={r}
                    className="row"
                    onClick={() => write("region", r)}
                    href={regionPath(r)}
                  >
                    {r}
                  </a>
                ))
            ) : panel === "questions" ? (
              questions
                .filter((q) => match(q.text))
                .map((q) => (
                  <div key={q.slug}>
                    <a className="row" href={"/q/" + q.slug}>
                      {q.text}
                    </a>
                    <Source {...q} />
                  </div>
                ))
            ) : panel === "saved" ? (
              <>
                <p>
                  {weekend.length
                    ? "이 기기에 담아 둔 장소예요."
                    : "이번 주말에는 아직 담은 장소가 없어요. 문을 열고 ‘이번 주말에 담기’를 눌러 보세요."}
                </p>
                {savedRows(currentTrips)}
                {futureTrips.length > 0 && (
                  <>
                    <h3>앞으로 갈 곳</h3>
                    {savedRows(
                      futureTrips.sort((a, b) => a.date.localeCompare(b.date)),
                    )}
                  </>
                )}
                {pastTrips.length > 0 && (
                  <>
                    <h3>지난 주말</h3>
                    {savedRows(
                      pastTrips.sort((a, b) => b.date.localeCompare(a.date)),
                    )}
                  </>
                )}
              </>
            ) : (
              <>
                {query.trim()
                  ? matchedTowns.map(townRow)
                  : town
                    ? townRow(town)
                    : null}
                {hits.map((e) => hit(e))}
                {((!hits.length && !matchedTowns.length) ||
                  more.length > 0) && (
                  <>
                    <h3>아직 확인하지 못한 곳</h3>
                    {more.map((e) => (
                      <div key={e.name} className="hit">
                        <a href={mapUrl(e.name)}>
                          <MiniDoor kind="unknown" />
                          {e.name}
                        </a>
                        <Source {...e} />
                      </div>
                    ))}
                    <a className="link" href={mapUrl(query + " 유아휴게실")}>
                      네이버 지도에서 유아휴게실 찾기
                    </a>
                  </>
                )}
              </>
            )}
          </div>
        </dialog>
      </div>
    </Context.Provider>
  );
}
export function Source({ slug, week }: { slug: string; week: string }) {
  return slug ? (
    <span className="questionOrigin">
      <QuestionSource slug={slug} />
      <small>
        <time>{week}</time> 측정 주
      </small>
    </span>
  ) : null;
}
export function Arms() {
  const { arm, setArm } = useContext(Context);
  return (
    <div className="arms" role="group" aria-label="아이 안은 팔">
      <span>아이 안은 팔</span>
      <div>
        {["left", "right"].map((a, i) => (
          <button key={a} aria-pressed={arm === a} onClick={() => setArm(a)}>
            {a === arm && <Icon name="check" size={17} />}
            {i ? "오른팔" : "왼팔"}
          </button>
        ))}
      </div>
    </div>
  );
}
export function MiniDoor({ kind }: { kind: Kind }) {
  return (
    <svg
      className="mini"
      width="36"
      height="48"
      viewBox="0 0 36 48"
      aria-hidden="true"
    >
      <path d="M2 46V3h32v43" fill="#e4efe8" stroke="#15534f" strokeWidth="3" />
      <path d="M3 4L13 8V42L3 45Z" fill="#268c83" stroke="#15534f" />
      <circle cx="10" cy="26" r="1.8" fill="#ffcf54" />
      <rect
        x="16"
        y="16"
        width="13"
        height="12"
        rx="2"
        fill="#fffcf5"
        stroke="#142f47"
        strokeDasharray={kind === "men" ? "none" : "2 2"}
      />
      {kind === "men" ? (
        <path d="M15 26h15v4H15z" fill="#00665f" />
      ) : (
        <text x="22.5" y="25" textAnchor="middle" fontSize="14" fill="#142f47">
          {kind === "women" ? "여" : kind === "unknown" ? "?" : "–"}
        </text>
      )}
    </svg>
  );
}
export function FindPlace() {
  const { show } = useContext(Context);
  return (
    <button className="link" onClick={() => show("search")}>
      장소 찾기
    </button>
  );
}

export function TownPicker() {
  const { town, show } = useContext(Context);
  return (
    <div className="townPicker">
      {town && (
        <a className="link" href={townPath(town)}>
          {town}
        </a>
      )}
      <button className="next" onClick={() => show("towns")}>
        <Icon name="pin" size={20} />
        {town ? "다른 동네 찾기" : "우리 동네 두드려 보기"}
      </button>
    </div>
  );
}
