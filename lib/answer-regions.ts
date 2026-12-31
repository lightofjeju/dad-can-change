// 같은 지명도 여러 시군구를 가리킬 수 있다. 지역 단서가 없으면 undefined,
// 단서가 서로 어긋나면 빈 집합이다.
type Area = Set<number> | undefined;
function intersect(a: Area, b: Area) {
  if (!a || !b) return a ?? b;
  return new Set([...a].filter((i) => b.has(i)));
}
const short: Record<string, string> = {
  충청남도: "충남",
  충청북도: "충북",
  경상남도: "경남",
  경상북도: "경북",
  전남광주통합특별시: "전남",
  전북특별자치도: "전북",
  강원특별자치도: "강원",
};
export function regions(
  towns: string[],
  locals: Record<string, number[]>,
  text: string,
) {
  const areas = new Map<string, Set<number>>();
  function register(word: string, i: number) {
    if (word.length < 2) return;
    if (!areas.has(word)) areas.set(word, new Set());
    areas.get(word)!.add(i);
  }
  towns.forEach((town, i) => {
    const [province, city] = town.split(" ");
    const word =
      short[province] ??
      province.replace(/(?:특별자치시|특별자치도|특별시|광역시|도)$/, "");
    register(province, i);
    register(word, i);
    if (/^(강원|전북|전남)$/.test(word)) register(word + "도", i);
    if (city) {
      register(city, i);
      if (city !== "제주시") register(city.slice(0, -1), i);
      if (word === "전남" && city.endsWith("구")) {
        register("광주", i);
        register("광주광역시", i);
      }
    }
  });
  const local = (w: string) => (Object.hasOwn(locals, w) ? locals[w] : []);
  function hint(s: string, useLocal = false) {
    let result: Area;
    // '서울 근교'에는 과천이나 광명도 들어가므로 서울로 좁히지 않는다.
    const wide = /[가-힣]+\s*(?:근교|근처|인근|주변)[가-힣]*/g;
    for (const token of s.replace(wide, " ").split(/[^가-힣]+/)) {
      const w = token.replace(
        /(?:에서(?:는)?|지역|쪽|근교|으로|에선|의|로|은|는|에)$/,
        "",
      );
      const list = areas.get(token) ?? areas.get(w);
      const near =
        useLocal || /[읍면]$/.test(w) ? local(w.replace(/[읍면]$/, "")) : [];
      if (!list && !near.length) continue;
      const next = new Set([...(list ?? []), ...near]);
      const common = intersect(result, next)!;
      result = common.size ? common : new Set([...(result ?? []), ...next]);
    }
    return result;
  }
  const provinces = [...new Set(towns.map((t) => t.split(" ")[0]))].filter(
    (p) => {
      const word = short[p] ?? p.slice(0, 2);
      return new RegExp(
        "(?:^|[^가-힣])" + word + "(?:도|시|특별자치도|광역시)?(?=[^가-힣]|$)",
      ).test(text);
    },
  );
  const global = provinces.length === 1 ? areas.get(provinces[0]) : undefined;
  const isArea = (s: string) =>
    areas.has(s) ||
    !!local(s).length ||
    (/(?:읍|면)$/.test(s) && !!local(s.slice(0, -1)).length);
  function resolve(
    name: string,
    area: string,
    context: string,
    indexed: (s: string) => boolean,
  ) {
    const parts = name.split(/\s+/);
    let prefix: Area;
    // 띄어쓰기가 빠져도 나머지 전체가 등록명일 때만 지역을 분리한다.
    if (!indexed(name)) {
      for (let len = Math.min(7, parts[0].length - 1); len >= 2; len--) {
        const start = parts[0].slice(0, len);
        if (
          areas.has(start) &&
          name.length - len >= 3 &&
          indexed(name.slice(len))
        ) {
          prefix = areas.get(start);
          parts[0] = parts[0].slice(len);
          break;
        }
      }
    }
    while (parts.length > 1 && areas.has(parts[0])) {
      prefix = intersect(prefix, areas.get(parts.shift()!));
    }
    // 지점명이 뒤에 붙은 경우에도 소제목의 도시를 물려받지 않는다.
    const suffix = parts.at(-1)!;
    const trailing = parts.length > 1 && areas.has(suffix);
    if (trailing) {
      prefix = intersect(prefix, areas.get(suffix));
      parts.pop();
    }
    const explicit = hint(area, true);
    const header = hint(context);
    let scope = intersect(explicit, prefix);
    const fallback = header ?? (explicit ? global : undefined);
    if (!scope) scope = fallback;
    else if (scope.size > 1 && fallback) {
      const narrower = intersect(scope, fallback)!;
      if (narrower.size) scope = narrower;
    }
    if (scope && scope.size > 1 && global) {
      const narrowed = intersect(scope, global)!;
      if (narrowed.size) scope = narrowed;
    }
    return {
      scope,
      bare: parts.join(""),
      ordered: trailing ? suffix + parts.join("") : name,
      region: scope?.size === 1 ? towns[[...scope][0]] : "",
    };
  }
  return { resolve, isArea };
}
