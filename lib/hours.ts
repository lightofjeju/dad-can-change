export type Opening = { h?: string; d?: string };
type Interval = [number, number];
// null은 판단 불가, 빈 배열은 닫음. 종료 시각은 포함하지 않는다.
type Hours = Interval[] | null;
const weekdays = "일월화수목금토";

export function koreaNow(now: Date) {
  const local = new Date(+now + 9 * 3600000);
  return {
    date: local.toISOString().slice(0, 10),
    day: local.getUTCDay(),
    minute: local.getUTCHours() * 60 + local.getUTCMinutes(),
  };
}
export function shift(date: string, days: number) {
  return new Date(Date.parse(date) + days * 86400000)
    .toISOString()
    .slice(0, 10);
}
export function nextSaturday(now = new Date()) {
  const { date, day } = koreaNow(now);
  return shift(date, 6 - (day || 7));
}

function inRange(value: number, from: number, to: number) {
  return from <= to
    ? from <= value && value <= to
    : value >= from || value <= to;
}
const months = /(\d{1,2})월?~(\d{1,2})월/g;
function inSeason(label: string, month: number) {
  const seasons = [...label.matchAll(months)];
  if (seasons.length) return seasons.some(([, a, b]) => inRange(month, +a, +b));
  // 월을 따로 적지 않은 계절은 자료에서 함께 표기한 3~10월을 따른다.
  if (/하절기|동절기|평월|평시/.test(label))
    return (month >= 3 && month <= 10) !== label.includes("동절기");
  return true;
}
function applies(label: string, day: number) {
  const days = label
    .replace(months, "")
    .replace(/평월|연중무휴|매일/g, "")
    .replace(/요일/g, "")
    .replace(/평일(?=[월화수목금]~)/g, "");
  const tokens = days.match(
    /평일|주말|공휴일|휴일|[일월화수목금토](?:~[일월화수목금토])?/g,
  );
  return (
    !tokens ||
    tokens.some((token) => {
      if (token === "평일") return day > 0 && day < 6;
      if (token === "주말") return day === 0 || day === 6;
      if (token.endsWith("휴일")) return false;
      return inRange(
        day,
        weekdays.indexOf(token[0]),
        weekdays.indexOf(token.at(-1)!),
      );
    })
  );
}

const range =
  /(?<![\d:])(\d{1,2})(?::(\d{2})|시(?:(\d{1,2})분)?)?~(익일)?(\d{1,2})(?::(\d{2})|시(?:(\d{1,2})분)?)?(?![\d:월층])/g;
function interval(m: RegExpMatchArray): Interval | null {
  const startMinute = Number(m[2] ?? m[3] ?? 0),
    endMinute = Number(m[6] ?? m[7] ?? 0);
  if (startMinute >= 60 || endMinute >= 60 || +m[1] >= 24 || +m[5] > 25)
    return null;
  const start = +m[1] * 60 + startMinute;
  let end = +m[5] * 60 + endMinute;
  if (m[4] || end < start) {
    // 익일 표기가 없는 역순은 새벽에 끝나는 구간만 인정한다.
    if (!m[4] && end > 360) return null;
    end += 1440;
  }
  return end > start ? [start, end] : null;
}

function starting({ h = "", d = "" }: Opening, date: string): Hours {
  h = h.trim();
  if ((h + d).includes("불규칙")) return null;
  const day = new Date(date).getUTCDay(),
    month = Number(date.slice(5, 7));
  let text = (/^(상시|정시|미개방)$/.test(h) ? d : h + " " + d)
    .replace(/\s/g, "")
    .replace(/[∼～–—−-]/g, "~")
    .replace(/[;：]/g, ":")
    .replace(/\.~/g, "~")
    .replace(/^(\d\d)(\d\d)~(\d\d)(\d\d)$/, "$1:$2~$3:$4")
    .replace(/~2400\b/g, "~24:00")
    .replace(/정시/g, "")
    .replace(/(?<!\d):(?=\d{1,2}(?:시|:|~))/g, "");
  if (/외부.*내부|층.*층|근무요일|점심시간제외|운영시에만|이후개관/.test(text))
    return null;
  if (/동절기변동/.test(text) && (month < 3 || month > 10)) return null;
  const exception = text.match(
    /(?:매월|매주)?(?:[\d,]+(?:주차?|번[째쨰])|[첫둘셋넷째,]+주)([월화수목금토일])(?:요일)?/,
  );
  if (exception) {
    if (exception[1] === weekdays[day]) return null;
    text = text.replace(exception[0], "");
  }
  if (/주말,매주[\d,]+주휴무/.test(text) && (day === 0 || day === 6))
    return null;
  if (
    /주말(?:및|,)?(?:공휴일)?\)?미개방/.test(text) &&
    (day === 0 || day === 6)
  )
    return [];
  // 공휴일·휴관일의 마지막 글자를 일요일로 읽지 않는다.
  const closed = text.match(
    /(?:매주|휴관일\)?)([월화수목금토일])(?:요일)?|(?<![휴관원경평])([월화수목금토일])(?:요일)?(?:[,및](?:공휴일|휴일))?(?:도서관)?(?:휴관|휴무|미개방)/,
  );
  if (closed) {
    if ((closed[1] ?? closed[2]) === weekdays[day]) return [];
    text = text.replace(closed[0], "");
  }
  const spans = [...text.matchAll(range)];
  if (!spans.length) {
    if (
      /^(?:상시(?:개방)?(?:\(24시\))?|24시간(?:개방)?|연중무휴)$/.test(text) ||
      (h === "상시" && !/[\d가-힣]/.test(text))
    )
      return [[0, 1440]];
    if (h === "미개방" || text === "미개방") return [];
    if (/(평일|월~금)/.test(text) && !applies(text, day)) return [];
    return null;
  }
  // 일부 기관은 시각 뒤에 해당 요일을 적는다.
  const suffix = text.slice(spans.at(-1)!.index! + spans.at(-1)![0].length);
  const after =
    /^\(?(?:평일|주말|[월화수목금토일](?:요일)?)\)?$/.test(suffix) ||
    text.includes(":평일") ||
    /^\(주말,매주/.test(suffix);
  // 미개방이라면서 요일 하나만 덧붙이면 여는 날인지 쉬는 날인지 알 수 없다.
  if (h === "미개방" && /^\([월화수목금토일]요일\)$/.test(suffix)) return null;
  const result: Interval[] = [];
  let cursor = 0;
  let seasonFound = false;
  for (const [i, m] of spans.entries()) {
    const end = m.index! + m[0].length;
    const label = after
      ? text.slice(end, spans[i + 1]?.index)
      : text.slice(cursor, m.index);
    cursor = end;
    if (!inSeason(label, month)) continue;
    seasonFound = true;
    if (!applies(label, day)) continue;
    const span = interval(m);
    if (!span) return null;
    if (i === 1 && suffix.startsWith("제외") && result.length === 1) {
      const [a, b] = result[0];
      return a < span[0] && span[1] < b
        ? [
            [a, span[0]],
            [span[1], b],
          ]
        : null;
    }
    const until = suffix.match(/([월화수목금토일])요일(\d{1,2})시까지/);
    if (until && until[1] === weekdays[day]) span[1] = +until[2] * 60;
    if (
      i &&
      /^[,+(]*(토|일)(?:요일)?\)/.test(label) &&
      !text.slice(0, spans[0].index).match(/[가-힣]/)
    )
      result.length = 0;
    result.push(span);
  }
  return seasonFound ? result : null;
}

// 한국 날짜의 자정부터 다음 자정까지 잘라 전날에서 넘어온 구간을 합친다.
export function hours(record: Opening, date: string): Hours {
  const today = starting(record, date);
  if (!today) return null;
  const parts: Interval[] = today.map(([a, b]) => [a, Math.min(b, 1440)]);
  if (today.length === 1 && today[0][0] === 0 && today[0][1] >= 1440)
    return parts;
  for (const [, end] of starting(record, shift(date, -1)) ?? [])
    if (end > 1440) parts.push([0, end - 1440]);
  const merged: Interval[] = [];
  for (const part of parts.sort((a, b) => a[0] - b[0])) {
    const prev = merged.at(-1);
    if (prev && prev[1] >= part[0]) prev[1] = Math.max(prev[1], part[1]);
    else merged.push(part);
  }
  return merged;
}
export function isOpen(spans: Hours, minute: number) {
  return spans?.some(([a, b]) => a <= minute && minute < b) ?? false;
}
export function weekendClosed(record: Opening, saturday = nextSaturday()) {
  return (
    hours(record, saturday)?.length === 0 &&
    hours(record, shift(saturday, 1))?.length === 0
  );
}
const pad = (n: number) => String(n).padStart(2, "0");
const clock = (n: number) => pad(Math.floor(n / 60)) + ":" + pad(n % 60);
export function intervalText(spans: Hours) {
  if (!spans) return "시간 모름";
  if (!spans.length) return "닫음";
  if (spans.length === 1 && spans[0][0] === 0 && spans[0][1] === 1440)
    return "하루 종일";
  return spans.map(([a, b]) => clock(a) + "~" + clock(b)).join(", ");
}
export function weekendText(record: Opening, saturday = nextSaturday()) {
  const sat = intervalText(hours(record, saturday)),
    sun = intervalText(hours(record, shift(saturday, 1)));
  if (sat !== sun) return "토 " + sat + " · 일 " + sun;
  if (sat === "닫음") return "토·일에 연다는 기록이 없어요";
  if (sat === "시간 모름") return "여는 시간을 알 수 없어요";
  return "토·일 " + sat;
}
// 첫 화면에서 고른 날짜와 시각을 장소 화면 주소 끝(#result-날짜-분)으로 넘긴다.
// mom은 엄마로 두드리다 왔을 때만 붙는다.
export type VisitAt = { date: string; minute: number; mom?: true };
export const visitHash = (at?: VisitAt) =>
  "#result" + (at ? `-${at.date}-${at.minute}${at.mom ? "-mom" : ""}` : "");
export function readVisit(hash: string): VisitAt | undefined {
  const m = hash.match(/^#result-(\d{4}-\d{2}-\d{2})-(\d{1,4})(-mom)?$/);
  if (!m || Number.isNaN(Date.parse(m[1])) || +m[2] >= 1440) return;
  return { date: m[1], minute: +m[2], ...(m[3] && { mom: true as const }) };
}
export const visitText = ({ date, minute }: VisitAt) =>
  weekdays[new Date(date).getUTCDay()] + "요일 " + timeText(minute);
export function timeText(minute: number) {
  const h = Math.floor(minute / 60),
    m = minute % 60;
  const label =
    h < 12
      ? "오전"
      : h === 12
        ? "낮"
        : h < 18
          ? "오후"
          : h < 21
            ? "저녁"
            : "밤";
  return label + " " + (h % 12 || 12) + "시" + (m ? " " + m + "분" : "");
}
