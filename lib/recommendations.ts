// 구조가 있는 추천과 일반 문장을 구분한다. 설명 칸은 다시 검색하지 않는다.
type Candidate = {
  name: string;
  area: string;
  context: string;
};
const number = /^(?:\(?\d{1,2}[.)번]|[①-⑳]|[0-9]\ufe0f?\u20e3)\s*/u;
const bullet = /^(?:[-*+•·▪●○◆▶✓✔‣]\s+|[-•▪●○◆▶✓✔‣](?!-))/u;
const decoration = /^(?:\p{Extended_Pictographic}|\ufe0f|\u200d|\s)+/u;
const schedule =
  /^(?:(?:오전|오후|아침|점심|저녁|낮|밤|새벽|해 질 무렵)(?:\s|$|:)|\d{1,2}\s*(?:시|:\d{2}|일\s*차|개월|세|살|박)|\d+[\s~–-]+\d+\s*(?:세|개월|살|시))/;
const itinerary = /(?:일정|시간표|동선|코스|스케줄|일차|일 차)/;
const skipSection = (s: string) =>
  itinerary.test(s) ||
  /(?:먹거리|먹을거리|추천 음식|식사 메뉴|준비물|챙길\s*(?:것|물건)|준비할\s*것|(?:여행|나들이|방문|육아)\s*팁|주의\s*사항|운영 시간|상황별|고른다면)/.test(
    s,
  );
const category =
  /^(?:추천(?:\s*장소|\s*이유|\s*지역)?|지역|장소|특징|위치|순위|이름|먹거리|먹을거리|맛집|음식|식사|간식|메뉴|숙소|주차|수유실|예약|요금|비용|운영\s*시간|입장료|체크\s*포인트|꿀팁|팁|참고|주의(?:사항)?|실내|야외|실외|유모차|준비물|체험|산책|돌 전|귀가|이동|휴식|실내 체험 공간|가족 여행|아이와 함께|박물관|전시관|공원|동물원|수목원|아쿠아리움|키즈카페|카페|놀이공원|해수욕장|해변)$/;
const description =
  /(?:추천|가성비|예약|날씨|동반|유모차|주차\s*가능|이동\s*거리|체험\s*공간|좋아하|아이와|아기와|아기랑|아이랑|가족끼리|비\s*오는|무료\s*입장|운영\s*시간|방문\s*전|[?!。]|[가-힣]요$|습니다$|한다$|하기$|이라면|한다면|싶다면|고른다면|좋은\s*곳|갈\s*곳|가는\s*법|[가-힣]하기\s*좋|려면$|(?:전망|대형|근처)\s*카페$|(?:^|\s)(?:날|때|곳|가능|필수|위주|중심|시간|이상|이하|일대|주변|근처|포인트|코스|여행|체험하기|놀기|즐기기|산책하기|감상|구경|놀이|만점|최고|쉬기|장점|단점)$|\d+\s*(?:곳|선|분|시간|원|km|개월|세|살)$)/i;
const food =
  /(?:국수|냉면|비빔밥|갈비|순두부|강정|순대|한우|물회|해물탕|돈까스|피자|볶음밥|떡볶이|김밥|국밥|삼겹살|불고기|빵|라면|해장국|튀김)$/;
// 접속 조사로 쪼개기 전에 조언 문장 전체를 거른다.
const advice =
  /(?:챙기기|준비하기|확인하기|들르기|대비해|유무 확인|하면\s|중 한 곳|\s없이$|\s대신\s|롭게$|(?:은|는)\s+[^,]+(?:체험|시설)|(?:놀이|편의)시설$)/;
const activity =
  /(?:^|\s)(?:아침|점심|저녁|식사|낮잠|휴식|이동|체크인|체크아웃|귀가|근처|주변|숙소)(?:\s|$)/;
const facility =
  /(?:공원|랜드|센터|박물관|미술관|과학관|수목원|휴양림|동물원|해변|해수욕장|전시관|체험관|아쿠아리움|목장|정원|테마파크|가든|뮤지엄|전망대|놀이터|키즈카페|도서관|케이블카|유원지|식물원|마을|동굴|시장|수족관|리조트|워터파크|숲길|문화관|기념관|생태관|회관|호수|사찰|궁|타워|스튜디오|아이랜드|아일랜드|아트홀|파크|놀이동산)$/;
const clean = (s: string) =>
  s
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/\*\*|__|[\x60]/g, "")
    .replace(/\s+/g, " ")
    .trim();
const strip = (s: string) =>
  s.replace(number, "").replace(decoration, "").replace(number, "").trim();
const title = (s: string) =>
  s.split(/\s*(?:[—–:：|]|[-/]\s+|\s[-/]|[!！]|\s+[·•]\s+)\s*/)[0].trim();

export function recommendations(
  text: string,
  isArea: (s: string) => boolean,
  recognized: (s: string) => boolean,
  canonical: (s: string) => boolean,
) {
  const result: Candidate[] = [];
  let context = "",
    skip = false;
  let table: { name: number; area: number; timed: boolean } | undefined;
  function add(raw: string, area = "", plain = false) {
    const note = raw.match(/[(（]([^()（）]+)[)）]/)?.[1];
    let label = strip(clean(raw))
      .replace(/\s*[(（【\[].*$/, "")
      .trim();
    const located = label.match(/^([^:：]+)[:：]\s*(.+)$/);
    if (located && isArea(located[1].trim())) {
      area = located[1].trim();
      label = located[2];
    }
    if (
      schedule.test(label) ||
      /→|⇒|->|[?]|다면|라면|(?:고|는|할)\s*(?:곳|수 있)|(?:있고|없고|하고|편하고|싶고|이고)(?:\s|,|$)|(?:여행 시기|가족 인원|출발 지역|몇 박|몇 살|몇 개월|알려주)/.test(
        label,
      )
    )
      return;
    label = title(label.replace(/^(?:추천\s*장소|추천|장소)\s*[:：]\s*/, ""))
      .replace(
        /^(?:[^,.]{1,34}?(?:곳은|장소는|추천은|추천하는 곳은|추천해요[.!])\s+|(?:먼저|개인적으로는?)\s+)/,
        "",
      )
      .replace(
        /(?:에서\s+.*|(?:을|를)?\s*(?:가장\s+)?추천(?:해요|합니다|드려요|해|해드립니다)?[.!]?|(?:이에요|예요|입니다|이요|에요)[.]?|[.。])$/,
        "",
      )
      .trim();
    if (
      !label ||
      category.test(label) ||
      itinerary.test(label) ||
      advice.test(label)
    )
      return;
    // '동궁과 월지'처럼 접속 조사가 이름 자체에 들어가는 경우를 먼저 보호한다.
    const chunks = label
      .split(/\s*[,，、]\s*/)
      .flatMap((s) =>
        recognized(s)
          ? [s]
          : s.split(
              /(?:과|와|이나|(?<=원|관|장|숲|랜드|파크)나|그리고|및)\s+(?=\S)/,
            ),
      );
    for (let part of chunks) {
      // '울산은 울산대공원'은 지역과 장소를 나누고, '한복 대여 후 대릉원'은 갈 곳만 남긴다.
      const topic = part.trim().match(/^([가-힣]{2,7})(?:은|는)\s+(.+)$/);
      if (topic && isArea(topic[1])) {
        area = topic[1];
        part = topic[2];
      }
      part = part
        .replace(/^.*\s후\s+(?=\S)/, "")
        .trim()
        .replace(/^[「『“"'‘]+|[」』”"'’]+$/g, "")
        .trim();
      const stem = part.replace(/(?:에서|에는|에|도|을|를|이|가|은|는)$/, "");
      if (!recognized(part) && (recognized(stem) || facility.test(stem)))
        part = stem;
      if (
        part.length < 2 ||
        part.length > 42 ||
        part.split(/\s+/).length > 6 ||
        !/[가-힣A-Za-z]/.test(part)
      )
        continue;
      if (
        (!canonical(part) && part.split(/[·\s/]+/).every(isArea)) ||
        category.test(part) ||
        food.test(part) ||
        description.test(part) ||
        /(?:^|\s)(?:팁|요약|정보|안내|확인|무료|유료|휴관|이유|특징|주의|주의점|준비|코멘트|보기|참고|정리|가격|포함|가능해요|방문하기|이용하기|사진|주차|식사|이동|거리순|순위|나들이|숙박|문의|장단점)$/.test(
          part,
        ) ||
        schedule.test(part) ||
        /^(?:(?:실내|야외|실외)\s*(?:놀이터|활동|체험|공간|관광지)|주차장|교통|관람 시간|이용 안내|동물 체험|모래놀이|물놀이|사진 찍기)$|(?:많음|넓음|가능함|편리|있음|없음|좋음|편함|하기 좋다|준비하세요|먹이 주기)$/.test(
          part,
        )
      )
        continue;
      if (
        plain &&
        !recognized(part) &&
        !facility.test(part) &&
        !/(?:랜드|파크|월드|뮤지엄|플라넷|스튜디오)\s+\S+$/.test(part)
      )
        continue;
      result.push({ name: part, area: area || note || "", context });
    }
  }
  for (const raw of text.normalize("NFC").split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) {
      table = undefined;
      continue;
    }
    if (line.includes("|")) {
      const cells = line
        .replace(/^\||\|$/g, "")
        .split("|")
        .map(clean);
      if (cells.every((c) => /^:?-+:?$/.test(c))) continue;
      const col = cells.findIndex((c) =>
        /^(?:추천|실내|야외|추천하는)?(?:장소|관광지|명소|여행지|나들이(?:장소|명소)?|시설|공원|박물관|가볼(?:만한)?곳|갈만한곳|이름|스팟|공간|어디|방문지|체험장|추천지|놀거리)(?:명|이름)?$/.test(
          c.replace(/\s|\([^)]*\)/g, ""),
        ),
      );
      if (
        col >= 0 ||
        cells.some((c) =>
          /^(?:지역|추천 지역|시간|순위|시간대|일정|특징|추천 이유)$/.test(c),
        )
      ) {
        table = {
          name: col,
          timed: cells.some((c) => /^(시간대?|일정|시각)$/.test(c)),
          area: cells.findIndex((c) =>
            /^(?:지역|위치|시군구|시군|시구|도시|주소|동네|소재지|권역)$/.test(
              c.replace(/[·/\s]/g, ""),
            ),
          ),
        };
        continue;
      }
      if (table?.timed) {
        const place = cells[table.name];
        if (place && !activity.test(place)) add(place, cells[table.area]);
        continue;
      }
      if (skip) continue;
      const start = cells[0].replace(bullet, "").trim();
      if (!table && isArea(start) && cells[1]) {
        add(cells[1], start);
        continue;
      }
      const pos = table?.name ?? (/^\d+\.?$/.test(cells[0]) ? 1 : 0);
      if (pos >= 0 && cells[pos] && !schedule.test(cells[0]))
        add(cells[pos].replace(bullet, ""), cells[table?.area ?? -1]);
      continue;
    }
    table = undefined;
    const body = line
      .replace(/^#{1,6}\s*/, "")
      .replace(bullet, "")
      .replace(number, "")
      .replace(decoration, "");
    const heading = /^#/.test(line);
    const listed =
      bullet.test(line) ||
      number.test(line) ||
      number.test(line.replace(decoration, ""));
    const value = strip(clean(body));
    const first = title(value);
    const areaHeading =
      !canonical(first) && first.split(/[·/,\s]+/).every(isArea);
    if (
      heading ||
      (!listed && (areaHeading || skipSection(first)) && !value.includes(","))
    ) {
      skip = skipSection(first);
      if (skip) continue;
      if (
        areaHeading ||
        (!number.test(line.replace(/^#+\s*/, "")) &&
          !facility.test(first) &&
          !recognized(first))
      ) {
        if (areaHeading || first.split(/[^가-힣]+/).some(isArea))
          context = first;
        continue;
      }
    }
    // '13:00 속초해수욕장 모래놀이'는 확실한 시설 이름까지만 읽는다.
    const planned = listed && value.match(/^\d{1,2}:\d{2}\s+(.+)$/);
    if (planned && !activity.test(planned[1])) {
      const words = title(planned[1]).split(" ");
      for (let n = words.length; n; n--) {
        const place = words.slice(0, n).join(" ");
        const branch = n > 1 && isArea(words[n - 1]);
        if (!recognized(place) && !facility.test(place) && !branch) continue;
        add(place);
        break;
      }
      continue;
    }
    if (skip || schedule.test(value) || /→|⇒|->/.test(value)) continue;
    if (!listed && !heading && !result.length && !context)
      context =
        value.match(
          /^([가-힣 ]{2,20}?)(?:에서|으로|\s+(?:가족|아이|아기|나들이|여행|추천))/,
        )?.[1] ?? "";
    const bold = [...body.matchAll(/\*\*([^*]+)\*\*|__([^_]+)__/g)];
    if (bold.length) {
      if (
        listed &&
        bold[0].index &&
        title(clean(body.slice(0, bold[0].index)))
      ) {
        add(value);
        continue;
      }
      for (const b of bold) {
        const after = body.slice(b.index + b[0].length);
        if (
          /^\s*(?:역|주유소|가로수길|주차장|정류장|휴게소|입구|건너편|맞은편|옆)(?:\s|$|[은는이가에])/.test(
            after,
          )
        ) {
          if (listed) add(value);
          break;
        }
        const prose =
          !listed &&
          !heading &&
          !!(b.index || after.trim()) &&
          bold.length === 1;
        add(
          b[1] ?? b[2],
          after.match(/^\s*[(（]([^()（）]+)[)）]/)?.[1],
          prose,
        );
        if (listed && !/^\s*(?:,|·|와|과|이나|나|및|그리고|\/)/.test(after))
          break;
      }
    } else if (listed || heading) add(value);
    else {
      if (!/[?]/.test(value)) add(value, "", true);
    }
  }
  return result;
}
