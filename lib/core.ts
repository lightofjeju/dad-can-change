import { weekendClosed } from "./hours";

export type Kind = "men" | "women" | "none" | "unknown";
export type Room = {
  id: string;
  ids?: string[];
  dates?: Partial<Record<string, string>>;
  placeName?: string;
  name: string;
  address: string;
  date: string;
  kind: Kind;
  phone: string;
  agency: string;
  road: string;
  dong: string;
  location: string;
  h?: string;
  d?: string;
};
export type Place = {
  name: string;
  aliases: string[];
  region: string;
  rooms: Room[];
};
export type Raw = Record<string, string>;
export type Result = {
  question: { slug: string; text: string };
  week_start: string;
  responses: {
    status?: string;
    measured_at?: string;
    model_id?: string;
    response_text: string;
    entities?: { name: string }[];
  }[];
  entities?: { name: string }[];
};
export type Question = ReturnType<typeof summarize>;
export const labels = {
  men: "남자화장실에 기록이 있어요",
  women: "여자화장실에만 기록이 있어요",
  none: "교환대 기록이 없어요",
  unknown: "교환대가 있다는 기록은 있지만 어느 화장실인지 적혀 있지 않아요",
};
export const wall = labels;
export const compact = {
  men: "남자화장실",
  women: "여자화장실만",
  none: "기록 없음",
  unknown: "위치 미기재",
};
export function phone(t: string) {
  if (t?.includes("(") !== t?.includes(")")) return "";
  const m = t
    ?.trim()
    .match(
      /^\(?(02|03[1-3]|04[1-4]|05[1-5]|06[1-4]|070)\)?[ .-]?([1-9]\d{2,3})[ .-]?(\d{4})$/,
    );
  if (!m) return "";
  const [, area, prefix] = m;
  if (area === "070" && prefix.length !== 4) return "";
  if (prefix.length === 4 && !["02", "031", "070"].includes(area)) return "";
  return m.slice(1).join("-");
}
export function room(t: Raw): Room {
  const yes = t.DIAP_EXCHCON_EN === "Y";
  const location = yes ? t.DIAP_EXCHCON_PLC || "" : "";
  const address = (t.LCTN_ROAD_NM_ADDR || t.LCTN_LOTNO_ADDR || "")
    .trim()
    .replace(/\s+/g, " ");
  return {
    id: t.MNG_NO,
    name: t.RSTRM_NM?.trim(),
    address,
    date: t.DAT_CRTR_YMD,
    ...(t.OPN_HR?.trim() && { h: t.OPN_HR }),
    ...(t.OPN_HR_DTL?.trim() && { d: t.OPN_HR_DTL }),
    kind: location.includes("남자화장실")
      ? "men"
      : location === "여자화장실"
        ? "women"
        : yes
          ? "unknown"
          : "none",
    phone: t.MNG_INST_NM ? phone(t.TELNO) : "",
    agency: t.MNG_INST_NM || "",
    location,
    road:
      address.match(
        /(?:^|\s)([가-힣A-Za-z0-9·.]+(?:로|길))(?=[\d\s,(]|$)/,
      )?.[1] || "",
    dong:
      [t.LCTN_LOTNO_ADDR, address]
        .join(" ")
        .match(
          /(?:^|[\s(,])([가-힣][가-힣0-9.·]*(?:동|리|읍|면)(?:\d+가)?)(?=[\s),\d]|$)/,
        )?.[1] || "",
  };
}
// 엄마는 여자화장실에, 아빠는 남자화장실에 교환대 기록이 있어야 쓸 수 있다.
export const forMom = (r: Pick<Room, "location">) =>
  r.location.includes("여자화장실");
// 화면용 한 건과 다시 조회할 원본 등록들을 함께 보관한다.
export function mergeRooms(rooms: Room[]): Room[] {
  const groups = new Map<string, Room>();
  for (const r of rooms) {
    const key = JSON.stringify([
      compactName(r.name),
      compactName(r.address),
      r.kind,
    ]);
    const prev = groups.get(key);
    if (!prev) {
      groups.set(key, r);
      continue;
    }
    const dates = {
      ...(prev.dates ?? { [prev.id]: prev.date }),
      ...(r.dates ?? { [r.id]: r.date }),
    };
    groups.set(key, {
      ...(r.date > prev.date ? r : prev),
      ids: Object.keys(dates),
      dates,
    });
  }
  return [...groups.values()];
}
export function classify(rooms: { kind: Kind }[]): Kind {
  return (
    (["men", "women", "unknown", "none"] as const).find((k) =>
      rooms.some((r) => r.kind === k),
    ) || "unknown"
  );
}
type Area = Pick<Room, "road" | "dong">;
export function priority(roots: Area[], b: Area) {
  if (b.road && roots.some((r) => r.road === b.road)) return 0;
  if (b.dong && roots.some((r) => r.dong === b.dong)) return 1;
  return 2;
}
export type Referral = {
  slug: string;
  week: string;
  text: string;
  total: number;
  mentioned: number;
  men?: number;
  model: string;
  quote: string;
};
type Answer = {
  names: string[];
  model: string;
  time: number;
  mentioned: boolean;
  hasMen?: boolean;
  lines: Partial<Record<string, string>>;
};
const models: Record<string, string> = {
  "anthropic/claude-haiku-5.5": "Claude Haiku 5.5",
  "google/gemini-3.5-flash-lite": "Gemini 3.5 Flash Lite",
  "openai/gpt-6-luna": "GPT-6 Luna",
  "serpapi/google-ai-overview": "Google AI 개요",
  "serpapi/naver-ai-mode": "네이버 AI 모드",
  "serpapi/naver-ai-overview": "네이버 AI 브리핑",
};
// 마크다운 표시는 걷어내고 문장에 나온 말은 그대로 보존한다.
function plain(line: string) {
  return line
    .replace(/\[([^\]]*)\]\(https?:\/\/[^)]*\)/g, "$1")
    .replace(
      /\[\^?\d+(?:\s*[-,–]\s*\d+)*\]|【[^】]*\d[^】]*】|[⁰¹²³⁴⁵⁶⁷⁸⁹]+/g,
      "",
    )
    .replace(/^\s*(?:[#>]+\s*|[-+•*]\s+|\d+[.)]\s+)+/, "")
    .replace(/\\([~.!()-])/g, "$1")
    .replace(/~~|__|[*\x60]/g, "")
    .replace(/_([^_\n]+)_/g, "$1")
    .trim();
}
function compactName(v: string) {
  return v.replace(/\s/g, "").toLowerCase();
}

// 별칭으로 새 장소를 추가하지 않는다. 이미 연결된 이름이 본문에도 나오는지
// 확인할 때만 지역명 생략과 저장본에서 대조한 표기를 인정한다.
export const forms: Record<string, string[]> = {
  "강릉 옥계해변": ["옥계해변"],
  "춘천 소양강스카이워크": ["소양강스카이워크"],
  "단양 만천하스카이워크": ["만천하스카이워크"],
  "태안 신두리해수욕장": ["신두리해수욕장"],
  HDC아이파크몰: ["아이파크몰 용산점"],
  경기도어린이박물관: ["경기어린이박물관"],
  경포해변: ["경포해수욕장"],
  상주은모래비치: ["상주해수욕장"],
  송정해수욕장: ["송정해변"],
  금능해수욕장: ["금능해변"],
};
function variants(names: string[]) {
  return names
    .flatMap((n) => (Object.hasOwn(forms, n) ? [n, ...forms[n]] : [n]))
    .map(compactName);
}
function inBody(body: string, names: string[]) {
  if (variants(names).some((k) => k && body.includes(k))) return true;
  // 답에서 여러 지점의 도시명을 한꺼번에 적은 경우
  return (
    names.includes("아르떼뮤지엄 부산") &&
    /아르떼뮤지엄(?:[가-힣]{2,4}\/)+부산/.test(body)
  );
}

export function sentence(text: string, names: string[]) {
  const keys = variants(names).sort((a, b) => b.length - a.length);
  for (const line of text.split(/\r?\n/)) {
    if (
      !line.trim() ||
      /^\s*(?:#|\[\d+\])/.test(line) ||
      /…|\.{2}/.test(plain(line))
    )
      continue;
    for (const part of plain(line).split(/\||(?<=[.!?。])\s+/)) {
      const t = part.trim();
      if (
        !t ||
        Array.from(t).length > 90 ||
        /https?:|[<>【】\[\]\\]|순위|언급률|GenRank|높은 점수|\d+위|핵심\s*포인트|자세한|이용\s*안내/i.test(
          t,
        ) ||
        /요금|가격|입장료|관람료|주차비|무료|유료|할인|원권|\d\s*(?:만\s*)?원/.test(
          t,
        ) ||
        /운영\s*(?:시|안내)|영업|개관|폐관|개장|마감|휴무|휴관|예약|오전|오후|\d+\s*시|\d+:\d+|\d+\s*[년일]|행사|축제|지난|열렸|종료|마쳤/.test(
          t,
        ) ||
        /불가|없|않|아니|아닌|아닙|별로|비추천|(?:^|\s)안(?:\s|합|해|하)|못\s*(?:하|해)|어렵|힘들|금지|주의|다면|혼잡|차량이/.test(
          t,
        )
      )
        continue;
      if (
        !/(?:니다|세요|해요|예요|에요|어요|아요|지요|죠|돼요|여요|좋다|있다)[.!?。]?$/.test(
          t,
        )
      )
        continue;
      // 표의 다른 열, 앞 문장의 주어, 앞선 제목으로 보충하지 않는다.
      const subject = compactName(
        t.replace(
          /^(?:서울|부산|인천|경주|제주|강릉|남해|전남|대전|경기|충남|경남|강원|전북|경북|충북)\s+/,
          "",
        ),
      );
      const key =
        keys.find((n) => subject.startsWith(n)) ??
        keys.find((n) => compactName(t).startsWith(n));
      if (!key) continue;
      const rest = (subject.startsWith(key) ? subject : compactName(t)).slice(
        key.length,
      );
      if (
        !/^(?:\([가-힣]{2,8}\))?(?:에서는?|에는|은|는|이(?!나|랑|라는)|가|[：:—–-])/.test(
          rest,
        )
      )
        continue;
      if (
        /[·,\/+](?:[가-힣]{2,10}[·,\/+]){1,}|대표적입니다|등입니다/.test(rest)
      )
        continue;
      // 장소명이 소제목으로 붙어도 뒤에 다른 시설이 주어로 오거나
      // 이름만 열거한 문장이라면 장소 자체에 대한 설명으로 쓰지 않는다.
      if (
        /[：:—–-].{1,15}(?:호텔|리조트|박물관|쇼핑몰|백화점|수족관)(?:은|는|이|가)/.test(
          rest,
        ) ||
        /[：:—–-](?:대표\S{1,6}[은는])?[가-힣]{2,9}[·,\/+와과][가-힣]{2,9}(?:입니다|예요|이에요)[.!?。]?$/.test(
          rest,
        )
      )
        continue;
      return t;
    }
  }
  return "";
}
export function summarize(x: Result, catalog?: Map<string, string[]>) {
  const answers: Answer[] = [];
  const names = new Set<string>();
  const quotes: string[] = [];
  let men = 0,
    tables = 0,
    total = 0;
  for (const r of x.responses) {
    if ((r.status && r.status !== "ok") || !r.response_text?.trim()) continue;
    total++;
    const hasMen = /(?:남(?:자|성용?)|(?<![가-힣])남)\s*화장실/.test(
      r.response_text,
    );
    if (hasMen) men++;
    const match = r.response_text.match(
      /[^\n]{0,70}기저귀\s*(?:교환|교체|갈이)\s*대[^\n]{0,70}/,
    );
    if (match) {
      tables++;
      quotes.push(match[0].replace(/\*\*/g, "").replace(/^- /, ""));
    }
    // 지도 카드나 출처 목록에만 등장하는 이름을 근거로 삼지 않는다.
    const body = r.response_text
      .split(/\r?\n/)
      .filter(
        (line) =>
          !/^\s*(?:\[\^?\d+\]|(?:[-*+]\s*)?\[[^\]]+\]\(https?:\/\/\S+\)\s*$)/.test(
            line,
          ),
      )
      .map((line) => compactName(plain(line).replace(/https?:\/\/\S+/g, "")))
      .join("\n");
    const listed = [
      ...new Set(
        (r.entities?.length ? r.entities : (x.entities ?? []))
          .map((e) => e?.name)
          .filter((n) => n && inBody(body, catalog?.get(n) ?? [n])),
      ),
    ];
    for (const name of listed) names.add(name);
    const id = r.model_id?.trim() || "";
    answers.push({
      names: listed,
      model: Object.hasOwn(models, id) ? models[id] : id,
      time: Date.parse(r.measured_at || "") || 0,
      hasMen,
      mentioned: hasMen || !!match || /교환대/.test(r.response_text),
      lines: Object.fromEntries(
        listed
          .filter((n) => !catalog || catalog.has(n))
          .map((n) => [n, sentence(r.response_text, catalog?.get(n) ?? [n])])
          .filter(([, t]) => t),
      ),
    });
  }
  return {
    slug: x.question.slug,
    text: x.question.text,
    week: x.week_start,
    total,
    men,
    tables,
    answers,
    names: [...names],
    quotes,
  };
}
export function aggregate(rows: Question[]) {
  const sum = (k: "total" | "men" | "tables") =>
    rows.reduce((a, r) => a + r[k], 0);
  return {
    total: sum("total"),
    men: sum("men"),
    tables: sum("tables"),
    weeks: [...new Set(rows.map((r) => r.week))].sort(),
    examples: rows.flatMap((q) => q.quotes.map((quote) => ({ quote, q }))),
  };
}
export const source = (slug: string) =>
  "https://www.genrank.com/ko-kr/q/" + slug;
export const mapUrl = (name: string) =>
  "https://map.naver.com/p/search/" + encodeURIComponent(name);
export const pathFor = (name: string) => "/p/" + encodeURIComponent(name);
export const townPath = (name: string) => "/t/" + encodeURIComponent(name);
export const regionPath = (name: string) => "/r/" + encodeURIComponent(name);
export function primary(rooms: Room[], name = "", saturday?: string) {
  const kind = classify(rooms);
  const place = compactName(name);
  const score = (r: Room) => {
    const label = compactName(r.name);
    if (!place) return 0;
    if (label === place) return 3;
    if (label.includes(place)) return 2;
    return label.includes(compactName(name.split(" ").at(-1)!)) ? 1 : 0;
  };
  const candidates = rooms
    .filter((r) => r.kind === kind)
    .sort((a, b) => score(b) - score(a) || b.date.localeCompare(a.date));
  if (kind === "men" && candidates.length > 1)
    return candidates.find((r) => !weekendClosed(r, saturday)) ?? candidates[0];
  return candidates[0];
}
