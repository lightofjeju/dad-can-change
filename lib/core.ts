export type Kind = "men" | "women" | "none" | "unknown";
export type Room = {
  id: string;
  name: string;
  address: string;
  date: string;
  kind: Kind;
  phone: string;
  agency: string;
  road: string;
  dong: string;
  location: string;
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
    response_text: string;
    entities?: { name: string }[];
  }[];
  entities?: { name: string }[];
};
export type Question = ReturnType<typeof summarize>;
export const labels = {
  men: "남자화장실에 교환대가 있어요",
  women: "여자화장실에만 기록돼 있어요",
  none: "교환대 설치 기록이 없어요",
  unknown: "아직 확인하지 못한 곳",
};
export const compact = {
  men: "남자화장실",
  women: "여자화장실만",
  none: "설치 기록 없음",
  unknown: "확인 중",
};
export function phone(t: string) {
  const n = t?.trim().replace(/[() .-]/g, "") || "";
  const m = n.match(
    /^(02|03[1-3]|04[1-4]|05[1-5]|06[1-4]|070)(\d{3,4})(\d{4})$/,
  );
  if (m && !/^0+$/.test(m[2])) return m.slice(1).join("-");
  return n.match(/^1[568]\d{6}$/) ? n.slice(0, 4) + "-" + n.slice(4) : "";
}
export function room(t: Raw): Room {
  const yes = t.DIAP_EXCHCON_EN === "Y";
  const location = yes ? t.DIAP_EXCHCON_PLC || "" : "";
  const address = (t.LCTN_ROAD_NM_ADDR || t.LCTN_LOTNO_ADDR || "")
    .trim()
    .replace(/\s+/g, " ");
  return {
    id: t.MNG_NO,
    name: t.RSTRM_NM,
    address,
    date: t.DAT_CRTR_YMD,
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
    road: address.match(/(?:^|\s)(\S+(?:대로|로|길))(?=\s|$)/)?.[1] || "",
    dong:
      (t.LCTN_LOTNO_ADDR || address).match(
        /(?:^|\s)(\S+(?:동|리|읍|면))(?=\s|$)/,
      )?.[1] || "",
  };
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
export function summarize(x: Result) {
  const names = new Set<string>();
  const quotes: string[] = [];
  let men = 0,
    tables = 0,
    total = 0;
  for (const r of x.responses) {
    if ((r.status && r.status !== "ok") || !r.response_text?.trim()) continue;
    total++;
    if (/남(?:자|성|성용)?\s*화장실/.test(r.response_text)) men++;
    const match = r.response_text.match(
      /[^\n]{0,70}기저귀\s*(?:교환|교체|갈이)\s*대[^\n]{0,70}/,
    );
    if (match) {
      tables++;
      quotes.push(match[0].replace(/\*\*/g, "").replace(/^- /, ""));
    }
    for (const e of r.entities || []) if (e?.name) names.add(e.name);
  }
  if (!names.size)
    for (const e of x.entities || []) if (e?.name) names.add(e.name);
  return {
    slug: x.question.slug,
    text: x.question.text,
    week: x.week_start,
    total,
    men,
    tables,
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
export const regionPath = (name: string) => "/r/" + encodeURIComponent(name);
export function primary(rooms: Room[]) {
  return rooms.find((r) => r.kind === classify(rooms))!;
}
