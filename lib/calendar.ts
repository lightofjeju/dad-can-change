import { labels, type Room } from "./core";
const escape = (s: string) =>
  s
    .replaceAll("\\", "\\\\")
    .replace(/\r?\n/g, "\\n")
    .replace(/[,;]/g, (m) => "\\" + m);
function fold(s: string) {
  let result = "",
    size = 0;
  const encoder = new TextEncoder();
  for (const ch of s) {
    const n = encoder.encode(ch).length;
    if (size + n > 75) {
      result += "\r\n ";
      size = 1;
    }
    result += ch;
    size += n;
  }
  return result;
}
const hour = 3600000;
const korea = (now: Date) => new Date(+now + 9 * hour);
// 저장 키는 월요일부터 일요일까지 같은 토요일로 유지한다.
export function nextSaturday(now = new Date()) {
  const d = korea(now);
  d.setUTCDate(d.getUTCDate() + 6 - (d.getUTCDay() || 7));
  return d.toISOString().slice(0, 10);
}
export function outing(now: Date) {
  const d = korea(now);
  const day = d.getUTCDay();
  const nextHour = Math.max(10, d.getUTCHours() + 1);
  if (day !== 6 && day !== 0) {
    d.setUTCDate(d.getUTCDate() + 6 - day);
    d.setUTCHours(10, 0, 0, 0);
  } else if (nextHour > 17) {
    d.setUTCDate(d.getUTCDate() + (day === 6 ? 1 : 6));
    d.setUTCHours(10, 0, 0, 0);
  } else {
    d.setUTCHours(nextHour, 0, 0, 0);
  }
  const label = `${d.getUTCMonth() + 1}월 ${d.getUTCDate()}일 ${d.getUTCDay() === 6 ? "토요일" : "일요일"} ${d.getUTCHours()}시`;
  return { start: new Date(+d - 9 * hour), label };
}
// 전날 저녁 8시. 이미 지났으면 알림을 넣지 않는다.
export function reminder(now: Date) {
  const d = korea(outing(now).start);
  d.setUTCDate(d.getUTCDate() - 1);
  d.setUTCHours(20, 0, 0, 0);
  const at = new Date(+d - 9 * hour);
  return at > now ? at : undefined;
}
const timestamp = (date: Date) =>
  date.toISOString().replace(/[-:]/g, "").split(".")[0] + "Z";
export function calendar(name: string, r: Room, now = new Date(), url = "") {
  const { start } = outing(now);
  const alarm = reminder(now);
  const date = timestamp(start).slice(0, 8);
  const info = [
    r.name,
    labels[r.kind],
    r.location,
    r.agency,
    r.phone,
    "행정안전부 기준일 " + r.date,
  ].filter(Boolean);
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Dad Can Change//KO",
    "BEGIN:VEVENT",
    "UID:" + r.id + "-" + date + "@dad-can-change",
    "DTSTAMP:" + timestamp(now),
    "DTSTART:" + timestamp(start),
    "DTEND:" + timestamp(new Date(+start + 2 * hour)),
    "SUMMARY:" + escape(name + " 나들이"),
    "LOCATION:" + escape(r.address),
    "DESCRIPTION:" + escape([...info, url].filter(Boolean).join("\n")),
    ...(url ? ["URL:" + url] : []),
    ...(alarm
      ? [
          "BEGIN:VALARM",
          "ACTION:DISPLAY",
          "TRIGGER;VALUE=DATE-TIME:" + timestamp(alarm),
          "DESCRIPTION:" +
            escape("내일 " + name + " · 기저귀 교환대를 전화로 확인해 보세요"),
          "END:VALARM",
        ]
      : []),
    "END:VEVENT",
    "END:VCALENDAR",
    "",
  ]
    .map(fold)
    .join("\r\n");
}
