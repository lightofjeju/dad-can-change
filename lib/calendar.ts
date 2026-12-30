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
export function nextSaturday(now = new Date()) {
  const d = new Date(+now + 9 * 3600000);
  d.setUTCDate(d.getUTCDate() + (6 - d.getUTCDay() || 7));
  return d.toISOString().slice(0, 10);
}
export function calendar(name: string, r: Room, now = new Date()) {
  const date = nextSaturday(now).replaceAll("-", "");
  const stamp = now.toISOString().replace(/[-:]/g, "").split(".")[0] + "Z";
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
    "DTSTAMP:" + stamp,
    "DTSTART:" + date + "T010000Z",
    "DTEND:" + date + "T030000Z",
    "SUMMARY:" + escape(name + " 나들이"),
    "LOCATION:" + escape(r.address),
    "DESCRIPTION:" + escape(info.join("\n")),
    "END:VEVENT",
    "END:VCALENDAR",
    "",
  ]
    .map(fold)
    .join("\r\n");
}
