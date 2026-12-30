import { ImageResponse } from "next/og";
import { readFile } from "node:fs/promises";
import { classify, labels, wall, type Place } from "@/lib/core";

export async function shareImage(title: string, place?: Place) {
  const data = await readFile(
    process.cwd() +
      "/node_modules/pretendard/dist/web/static/woff/Pretendard-Bold.woff",
  );
  const kind = place ? classify(place.rooms) : "unknown";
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
            fontSize: title.length > 15 ? 54 : title.length > 8 ? 60 : 76,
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
          {place
            ? (place.name === title ? place.region : place.name) +
              " · 행정안전부 기록"
            : "공중화장실 기록 대조 전"}
        </div>
        <div
          style={{
            display: "flex",
            fontSize: 36,
            marginTop: 15,
            whiteSpace: "nowrap",
            borderBottom: "10px solid #ffcf54",
            alignSelf: "flex-start",
          }}
        >
          {labels[kind]}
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
          <span style={{ whiteSpace: "nowrap" }}>
            {kind === "women"
              ? "여자화장실에만"
              : men
                ? "남자화장실에"
                : wall[kind]}
          </span>
          {(men || kind === "women") && <span>있어요</span>}
        </div>
      </div>
    </div>,
    {
      width: 1200,
      height: 630,
      fonts: [{ name: "Pretendard", data, weight: 700 }],
    },
  );
}
