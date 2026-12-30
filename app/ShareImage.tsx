import type { Town } from "@/lib/towns";
import national from "../data/national.json";
import { ImageResponse } from "next/og";
import { readFile } from "node:fs/promises";
import { tally, period, answerFact } from "@/lib/measurement";
import {
  aggregate,
  primary,
  labels,
  wall,
  type Place,
  type Question,
} from "@/lib/core";

async function imageOptions() {
  const data = await readFile(
    process.cwd() +
      "/node_modules/pretendard/dist/web/static/woff/Pretendard-Bold.woff",
  );
  return {
    width: 1200,
    height: 630,
    headers: { "Cache-Control": "private, no-store" },
    fonts: [{ name: "Pretendard", data, weight: 700 as const }],
  };
}
export async function shareImage(title: string, place: Place) {
  const room = primary(place.rooms, place.name);
  const kind = room.kind;
  const men = kind === "men";
  return new ImageResponse(
    <div
      style={{
        display: "flex",
        width: "100%",
        height: "100%",
        background: "#fffcf5",
        color: "#142f47",
        fontFamily: "Pretendard",
        fontWeight: 700,
      }}
    >
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          paddingLeft: 58,
          width: 650,
        }}
      >
        <div style={{ fontSize: 36, color: "#00665f" }}>아빠가 갈 곳</div>
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            fontSize: Math.min(
              70,
              Math.floor(
                555 / Math.max(...title.split(" ").map((w) => w.length)),
              ),
            ),
            letterSpacing: -2,
            margin: "34px 0",
            lineHeight: 1.22,
          }}
        >
          {title.split(" ").map((word, i) => (
            <span key={i} style={{ whiteSpace: "nowrap", marginRight: 14 }}>
              {word}
            </span>
          ))}
        </div>
        <div style={{ fontSize: 28, color: "#496275", whiteSpace: "nowrap" }}>
          {place.region + " · " + "기준일 " + room.date}
        </div>
        <div
          style={{
            display: "flex",
            fontSize: kind === "unknown" ? 28 : 36,
            marginTop: 15,
            borderBottom: "10px solid #ffcf54",
            alignSelf: "flex-start",
          }}
        >
          {labels[kind]}
        </div>
        <div
          style={{
            display: "flex",
            fontSize: room.name.length > 24 ? 23 : 29,
            marginTop: 22,
            color: "#496275",
          }}
        >
          {room.name}
        </div>
      </div>
      <div
        style={{
          display: "flex",
          width: 550,
          height: 630,
          background: "#eae8da",
        }}
      >
        <svg width="550" height="630" viewBox="0 0 550 630">
          {Array.from({ length: 10 }, (_, i) => (
            <path
              key={i}
              d={`M0 ${i * 66}h550 M${i * 66} 0v630`}
              stroke="#cfccbf"
              strokeWidth="2"
            />
          ))}
          <path d="M0 546H550V630H0Z" fill="#cccabc" />
          <path d="M0 546H550" stroke="#a09f91" strokeWidth="18" />
          <rect
            x="112"
            y="54"
            width="380"
            height="500"
            fill="#e4efe8"
            stroke="#15534f"
            strokeWidth="16"
          />
          {Array.from({ length: 8 }, (_, i) => (
            <path
              key={i}
              d={`M120 ${76 + i * 64}h364 M${126 + i * 50} 62v484`}
              stroke="#c2d4cb"
              strokeWidth="2"
            />
          ))}
          <path
            d="M120 62L223 101V505L120 547Z"
            fill="#268c83"
            stroke="#123b38"
            strokeWidth="5"
          />
          <path d="M127 73L218 106V165L127 221Z" fill="#4caaa0" />
          <rect x="144" y="151" width="60" height="78" rx="9" fill="#fffcf5" />
          <g transform="translate(144 157) scale(.57)" fill="#173d48">
            <circle cx="41" cy="15" r="12" />
            <path d="M21 60V43q0-13 14-13h13q8 0 12 7l-11 9-8-6-5 7 16 13 9-4v35a6 6 0 0 1-12 0V66h-6v25a6 6 0 0 1-12 0V46h-2v14a4 4 0 0 1-8 0" />
            <circle cx="75" cy="29" r="9" />
            <path d="m61 43 6-5 11 7-6 12q-4 6-9 1l-5-4 9-5Z" />
          </g>
          <rect x="190" y="282" width="20" height="55" rx="4" fill="#c6d2ce" />
          <path
            d="M162 299h40"
            stroke="#fff"
            strokeWidth="10"
            strokeLinecap="round"
          />
          {Array.from({ length: 6 }, (_, i) => (
            <path
              key={i}
              d={`M144 ${430 + i * 9}l58 -10`}
              stroke="#104d48"
              strokeWidth="5"
            />
          ))}
          <rect
            x="253"
            y="181"
            width="204"
            height="178"
            rx="19"
            fill={men ? "#fffcf5" : "none"}
            stroke={men ? "#fff" : "#496275"}
            strokeWidth="5"
            strokeDasharray={men ? "none" : "10 8"}
          />
          {men && (
            <g transform="translate(292 208) scale(1.25)" fill="#00665f">
              <circle cx="23" cy="25" r="11" />
              <path d="M10 51h80v7H10zm20-9 10-14h18l8-20 8 3-6 26q-2 7-10 7H30" />
              <path
                d="M47 34 37 14m25 20 21-11"
                stroke="#00665f"
                strokeWidth="9"
                strokeLinecap="round"
              />
            </g>
          )}
          <path
            d="M253 324H457L475 397H235Z"
            fill={men ? "#efe5ca" : "none"}
            stroke={men ? "white" : "#496275"}
            strokeWidth="6"
            strokeDasharray={men ? "none" : "10 8"}
          />
          {men && <path d="M355 324v71" stroke="#edaa21" strokeWidth="23" />}
          <path
            d="M84 480Q16 471 22 401Q77 409 84 480M84 480Q41 383 83 345Q125 393 84 480M83 480Q105 401 149 415Q149 464 83 480"
            fill="#427545"
          />
          <path d="M38 473H133L121 565Q88 580 52 565Z" fill="#b45332" />
          <rect x="33" y="473" width="104" height="19" rx="6" fill="#d57547" />
        </svg>
        <div
          style={{
            display: "flex",
            position: "absolute",
            left: 236,
            top: men ? 425 : 209,
            width: 238,
            background: "#fff5ce",
            padding: "13px 0",
            alignItems: "center",
            flexDirection: "column",
            fontSize: 25,
            lineHeight: 1.38,
          }}
        >
          <span style={{ fontSize: 22, color: "#00665f" }}>기저귀 교환대</span>
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              fontSize: kind === "unknown" ? 19 : 25,
            }}
          >
            {wall[kind].split(/ (?=기록이|있지만|어느|적혀)/).map((line) => (
              <span key={line}>{line}</span>
            ))}
          </div>
        </div>
      </div>
    </div>,
    await imageOptions(),
  );
}

export async function groupImage(
  title: string,
  items: Place[],
  rows: Question[],
  fact = false,
) {
  const stats = tally(items);
  const { total, men } = aggregate(rows);
  const { weeks, latest, partial } = period(rows);
  return new ImageResponse(
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        width: 1200,
        height: 630,
        background: "#fffcf5",
        color: "#142f47",
        fontFamily: "Pretendard",
        fontWeight: 700,
        alignItems: "center",
        justifyContent: "space-between",
        padding: "32px 0",
      }}
    >
      <div style={{ fontSize: 28, color: "#00665f" }}>
        {`아빠가 갈 곳 · 행정안전부 자료 ${national.received}에 받음 · 기준일은 장소마다 다름`}
      </div>
      <div
        style={{
          display: "flex",
          fontSize: Math.min(58, Math.floor(1080 / (title.length + 7))),
        }}
      >
        {title + " " + items.length + "곳"}
      </div>
      <div
        style={{
          display: "flex",
          width: "100%",
          background: "#eae8da",
          borderBottom: "16px solid #cccabc",
          justifyContent: "space-around",
          padding: "18px 0 0",
        }}
      >
        {(["men", "women", "none"] as const).map((kind) => (
          <div
            key={kind}
            style={{
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              width: 390,
            }}
          >
            <div style={{ fontSize: 29 }}>{labels[kind]}</div>
            <div
              style={{ fontSize: 49, color: "#00665f", margin: "5px 0 10px" }}
            >
              {stats[kind] + "곳"}
            </div>
            <svg width="176" height="180" viewBox="0 0 176 180">
              <path
                d="M6 180V6H170V180"
                fill="#e4efe8"
                stroke="#15534f"
                strokeWidth="10"
              />
              <path
                d="M11 11L70 30V160L11 180Z"
                fill="#268c83"
                stroke="#123b38"
                strokeWidth="3"
              />
              <path d="M14 14L68 32V52L14 77Z" fill="#4caaa0" />
              <path
                d="M44 96H62"
                stroke="#ffcf54"
                strokeWidth="7"
                strokeLinecap="round"
              />
              <rect
                x="85"
                y="50"
                width="66"
                height="55"
                rx="6"
                fill="#fffcf5"
                stroke="#496275"
                strokeWidth="3"
                strokeDasharray={kind === "men" ? "none" : "6 4"}
              />
              {kind === "men" ? (
                <g fill="#00665f">
                  <circle cx="103" cy="74" r="7" />
                  <path d="M91 85h54v6H91zm20-5 7-11h9l5-11 6 3-5 19Z" />
                </g>
              ) : (
                <path d="M106 78h24" stroke="#496275" strokeWidth="6" />
              )}
              <path
                d="M85 105H151L159 126H77Z"
                fill={kind === "men" ? "#efe5ca" : "none"}
                stroke="#496275"
                strokeWidth="3"
                strokeDasharray={kind === "men" ? "none" : "6 4"}
              />
            </svg>
          </div>
        ))}
      </div>
      <div
        style={{ fontSize: fact ? 24 : 37, borderBottom: "7px solid #ffcf54" }}
      >
        {fact
          ? answerFact({ refs: rows, total, men })
          : `남자화장실에 교환대 기록이 있는 장소 ${stats.men}곳`}
      </div>
      <div
        style={{ fontSize: 24, color: "#496275" }}
      >{`GenRank · ${weeks.join(", ")} 측정 주${partial ? ` · ${latest} 주${partial}` : ""}`}</div>
    </div>,
    await imageOptions(),
  );
}

// 한 칸이 교환대 기록 한 건이다. 같은 색 경로를 합쳐 큰 동네도 SVG 노드 수를 일정하게 둔다.
export async function townImage(town: Town) {
  const { name, yes, men, women, unknown, earliest, latest } = town;
  const columns = Math.max(1, Math.min(yes, Math.ceil(Math.sqrt(yes * 5))));
  const rows = Math.max(1, Math.ceil(yes / columns));
  const size = Math.floor(Math.min(88, 1080 / columns, 300 / (rows * 1.4)));
  const panels: string[] = [],
    edges: string[] = [],
    knobs: string[] = [],
    tables: string[] = [],
    shadows: string[] = [];
  for (let i = 0; i < yes; i++) {
    const x = Math.round((1120 - columns * size) / 2 + (i % columns) * size);
    const y = Math.round(
      (320 - rows * size * 1.4) / 2 + Math.floor(i / columns) * size * 1.4,
    );
    const w = Math.round(size * 0.82),
      h = Math.round(size * 1.28);
    const open =
      Math.floor(((i + 1) * men) / yes) > Math.floor((i * men) / yes);
    const panel = `M${x} ${y}h${w}v${h}h-${w}Z`;
    edges.push(panel);
    if (open) {
      shadows.push(panel);
      panels.push(
        `M${x} ${y}l${w * 0.27} ${h * 0.14}v${h * 0.72}L${x} ${y + h}Z`,
      );
      tables.push(
        `M${x + w * 0.39} ${y + h * 0.31}h${w * 0.48}v${h * 0.3}h-${w * 0.48}ZM${x + w * 0.32} ${y + h * 0.65}h${w * 0.62}v${h * 0.1}h-${w * 0.62}Z`,
      );
    } else panels.push(panel);
    knobs.push(
      `M${x + w * (open ? 0.1 : 0.66)} ${y + h * 0.55}h${w * 0.17}v${h * 0.08}h-${w * 0.17}Z`,
    );
  }
  return new ImageResponse(
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "space-around",
        background: "#fffcf5",
        color: "#142f47",
        fontFamily: "Pretendard",
        fontWeight: 700,
        width: 1200,
        height: 630,
      }}
    >
      <div style={{ fontSize: 48 }}>{name + " · 아빠가 갈 곳"}</div>
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "#eae8da",
          width: 1200,
          height: 320,
        }}
      >
        {yes ? (
          <svg width="1120" height="320" viewBox="0 0 1120 320">
            {men > 0 && <path fill="#142f47" d={shadows.join("")} />}
            <path fill="#268c83" d={panels.join("")} />
            <path
              fill="none"
              stroke="#15534f"
              strokeWidth={Math.max(1, size * 0.045)}
              d={edges.join("")}
            />
            <path fill="#ffcf54" d={knobs.join("")} />
            {men > 0 && <path fill="#fffcf5" d={tables.join("")} />}
          </svg>
        ) : (
          <span style={{ fontSize: 44 }}>교환대 설치 기록이 없어요</span>
        )}
      </div>
      <div
        style={{
          fontSize: 42,
          color: "#00665f",
          borderBottom: "7px solid #ffcf54",
        }}
      >{`교환대 기록 ${yes}곳 중 남자화장실은 ${men}곳`}</div>
      <div
        style={{ fontSize: 28 }}
      >{`여자화장실에만 ${women}곳 · 위치 미기재 ${unknown}곳`}</div>
      <div
        style={{ fontSize: 23, color: "#496275" }}
      >{`행정안전부 자료 ${national.received}에 받음 · 기준일은 장소마다 다름 (${earliest === latest ? latest : earliest + "~" + latest})`}</div>
    </div>,
    await imageOptions(),
  );
}
