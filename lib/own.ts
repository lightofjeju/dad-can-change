import { forms } from "./core";

export type Known = { name: string; aliases: string[]; region: string };

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
// 답마다 띄어쓰기가 달라 글자 사이의 빈칸을 허용한다.
const loose = (name: string) =>
  [...name.replace(/\s/g, "")].map(escape).join("[ \\t]*");

// '전북특별자치도 전주시 완산구'에서 답에 흔히 붙는 '전북', '전주'를 얻는다.
function areaWords(region: string) {
  return region
    .replace("전남광주통합특별시", "전남 광주")
    .split(" ")
    .slice(0, 3)
    .map((w) =>
      w.replace(/(?:특별자치도|특별자치시|특별시|광역시|도|시|군|구)$/, ""),
    )
    .filter((w) => w.length > 1);
}

/** 붙여 넣은 답에서 대조해 둔 장소를 찾는다. 글은 브라우저 밖으로 나가지 않는다. */
export function findPlaces(
  text: string,
  known: Known[],
  unchecked: string[] = [],
) {
  const everyArea = new Set(known.flatMap((p) => areaWords(p.region)));
  const names = [
    ...known.flatMap((p) =>
      [p.name, ...p.aliases, ...(forms[p.name] ?? [])].map((label) => ({
        label,
        place: p as Known | undefined,
        areas: areaWords(p.region),
      })),
    ),
    // '제주'나 '강릉'처럼 짧은 지명은 장소로 세지 않는다.
    ...unchecked
      .filter((label) => label.replace(/\s/g, "").length >= 4)
      .map((label) => ({ label, place: undefined, areas: [] as string[] })),
  ].sort(
    (a, b) =>
      b.label.replace(/\s/g, "").length - a.label.replace(/\s/g, "").length ||
      Number(!a.place) - Number(!b.place),
  );
  const found = new Map<string, number>();
  const missing = new Map<string, number>();
  let rest = text;
  for (const { label, place, areas } of names) {
    const own = areas.length
      ? "(?:(?:" + areas.map(escape).join("|") + ")[시군구]?[ \\t]*)?"
      : "";
    const pattern = new RegExp(
      "(?<![가-힣A-Za-z0-9])" +
        own +
        loose(label) +
        // 해운대구, 표선면, 서울숲역은 그 장소가 아니다.
        "(?!(?:구|면|읍|동|역|시)(?![가-힣]))",
      "g",
    );
    rest = rest.replace(pattern, (hit, at: number) => {
      if (place) {
        // '부산 어린이대공원'을 서울어린이대공원으로 읽지 않는다.
        const before = rest
          .slice(Math.max(0, at - 12), at)
          .match(
            /([가-힣]{2,4}?)(?:특별시|광역시|특별자치도|시|군|구)?[ \t]+$/,
          )?.[1];
        if (before && everyArea.has(before) && !areas.includes(before))
          return hit;
        found.set(place.name, Math.min(found.get(place.name) ?? at, at));
      } else {
        missing.set(label, at);
        // '서울숲 사슴방사장'이라고 적었으면 서울숲도 찾을 수 있게 남긴다.
        const compact = label.replace(/\s/g, "");
        if (known.some((p) => compact.startsWith(p.name.replace(/\s/g, ""))))
          return hit;
      }
      return "\0".repeat(hit.length);
    });
  }
  const order = (m: Map<string, number>) =>
    [...m].sort((a, b) => a[1] - b[1]).map(([name]) => name);
  return { found: order(found), missing: order(missing) };
}
