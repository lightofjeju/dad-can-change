"use client";
import {
  createContext,
  useContext,
  useState,
  useEffect,
  useRef,
  type ReactNode,
} from "react";
import { Icon, Logo } from "./icons";
import {
  compact,
  mapUrl,
  pathFor,
  source,
  regionPath,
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
type Panel = "search" | "saved" | "questions" | "regions";
type Settings = {
  region: string;
  ready: boolean;
  arm: string;
  setArm: (a: string) => void;
  show: (p: Panel) => void;
  list: string[];
  save: (s: string) => void;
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
  regions: "지역",
  questions: "질문",
  saved: "이번 주말",
};
export function Shell({
  entries,
  unchecked = [],
  questions,
  regions,
  children,
}: {
  entries: Entry[];
  unchecked?: { name: string; slug: string; week: string }[];
  questions: { text: string; slug: string; week: string }[];
  regions: string[];
  children: ReactNode;
}) {
  const [region, remember] = useState(""),
    [ready, loaded] = useState(false);
  const [arm, set] = useState("left"),
    [list, change] = useState<string[]>([]),
    [panel, pick] = useState<Panel>("search"),
    [query, filter] = useState(""),
    [temporary, warn] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    try {
      remember(localStorage.getItem("region") || "");
      if (localStorage.getItem("arm") === "right") set("right");
      const data = JSON.parse(localStorage.getItem("weekend") || "[]");
      if (Array.isArray(data))
        change(data.filter((n) => entries.some((e) => e.name === n)));
    } catch {
      warn(true);
    }
    loaded(true);
  }, [entries]);
  function show(p: Panel) {
    pick(p);
    filter("");
    dialog.current?.showModal();
    dialog.current?.scrollTo(0, 0);
  }
  function setArm(a: string) {
    set(a);
    if (!write("arm", a)) warn(true);
  }
  function save(n: string) {
    const next = list.includes(n) ? list.filter((s) => s !== n) : [...list, n];
    change(next);
    if (!write("weekend", JSON.stringify(next))) warn(true);
  }
  const match = (s: string) =>
    s
      .toLowerCase()
      .replaceAll(" ", "")
      .includes(query.trim().toLowerCase().replaceAll(" ", ""));
  const hits = entries.filter((e) =>
    panel === "saved"
      ? list.includes(e.name)
      : [e.name, e.region, ...e.aliases].some(match),
  );
  const preferred = (a: string, b: string) =>
    Number(b === region) - Number(a === region);
  hits.sort((a, b) => preferred(a.region, b.region));
  const more =
    panel === "search" && query.trim()
      ? unchecked.filter((e) => match(e.name))
      : [];
  return (
    <Context.Provider value={{ region, ready, arm, setArm, list, save, show }}>
      <div data-arm={arm}>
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
                이번 주말 <b>{list.length}</b>
              </button>
            </nav>
          </div>
        </header>
        {temporary && (
          <p role="status" className="wrap">
            기기에 저장할 수 없어 이 화면에서만 선택이 유지돼요.
          </p>
        )}
        {children}
        <footer>
          <div className="wrap">
            <strong>아빠가 갈 곳</strong>
            <span>자료 제공 · GenRank, 행정안전부 공중화장실 정보</span>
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
                  placeholder={tabs[panel] + " 검색"}
                  value={query}
                  onChange={(e) => filter(e.target.value)}
                />
              )}
            </div>
            {panel === "regions" ? (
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
            ) : (
              <>
                {panel === "saved" && (
                  <p>
                    {list.length
                      ? "이 기기에 담아 둔 장소예요."
                      : "아직 담은 장소가 없어요. 문을 열고 ‘이번 주말에 담기’를 눌러 보세요."}
                  </p>
                )}
                {hits.map((e) => (
                  <div className="hit" key={e.name}>
                    <a href={pathFor(e.name)}>
                      <MiniDoor kind={e.kind} />
                      <span>
                        <strong>{e.name}</strong>
                        <small>
                          {e.region} · {compact[e.kind]}
                        </small>
                      </span>
                    </a>
                    <div>
                      <Source {...e} />
                      {panel === "saved" && (
                        <button onClick={() => save(e.name)}>빼기</button>
                      )}
                    </div>
                  </div>
                ))}
                {panel === "search" && (!hits.length || more.length > 0) && (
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
    <a className="source" href={source(slug)} target="_blank" rel="noreferrer">
      GenRank · {week} 측정 주
    </a>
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
        <text x="22.5" y="25" textAnchor="middle" fontSize="10" fill="#142f47">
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
