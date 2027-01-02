import { Icon } from "./icons";
import { wall, type Kind } from "@/lib/core";
function Plant() {
  return (
    <svg className="plant" viewBox="0 0 140 220" aria-hidden="true">
      <ellipse cx="77" cy="205" rx="61" ry="8" fill="#55351c" opacity=".24" />
      {[
        [-45, 94],
        [-29, 124],
        [-8, 146],
        [20, 125],
        [42, 92],
        [-65, 67],
        [64, 64],
        [7, 98],
      ].map(([angle, h]) => (
        <g
          key={angle}
          transform={`translate(66 148) rotate(${angle}) scale(${h / 110})`}
        >
          <path
            d="M0 0 Q-4-38 2-74"
            stroke="#36573a"
            strokeWidth="3"
            fill="none"
          />
          <path
            d="M1-28Q-31-56 4-109Q33-52 1-28"
            fill={angle < 0 ? "#527f45" : "#367049"}
          />
          <path
            d="M0-28Q-4-56 4-103"
            stroke="#dcea8b"
            opacity=".52"
            fill="none"
          />
        </g>
      ))}
      <path d="M25 140H107L97 198Q68 214 35 198Z" fill="#bf6037" />
      <rect x="21" y="133" width="90" height="16" rx="5" fill="#bf6037" />
      <path d="M27 149h78" stroke="#88391f" opacity=".5" strokeWidth="4" />
    </svg>
  );
}
function Sign({ room }: { room: string }) {
  return (
    <span className="sign">
      <svg viewBox="0 0 100 100" aria-hidden="true" fill="currentColor">
        <circle cx="41" cy="15" r="12" />
        <path d="M21 60V43q0-13 14-13h13q8 0 12 7l-11 9-8-6-5 7 16 13 9-4v35a6 6 0 0 1-12 0V66h-6v25a6 6 0 0 1-12 0V46h-2v14a4 4 0 0 1-8 0" />
        <circle cx="75" cy="29" r="9" />
        <path d="m61 43 6-5 11 7-6 12q-4 6-9 1l-5-4 9-5Z" />
        <path
          d="M40 40l13 11 16-8"
          fill="none"
          stroke="currentColor"
          strokeWidth="8"
          strokeLinecap="round"
        />
      </svg>
      {room}
    </span>
  );
}
export function Scene({
  open,
  kind,
  drag,
  year,
  room = "남자화장실",
}: {
  open: boolean;
  kind: Kind;
  drag: number;
  year: string;
  room?: string;
}) {
  return (
    <span className="set" aria-hidden="true">
      <span className="tiles" />
      <span className="base" />
      <span className="floor" />
      <span className="frame">
        <span className="inside">
          <span className="roomName">
            {kind === "men" ? "기저귀 교환대" : room}
            {year && <b>{year}년 기록</b>}
          </span>
          {kind === "men" ? (
            <span className="station">
              <span className="baby">
                <svg viewBox="0 0 100 64" fill="currentColor">
                  <circle cx="23" cy="25" r="11" />
                  <path d="M10 51h80v7H10zm20-9 10-14h18l8-20 8 3-6 26q-2 7-10 7H30" />
                  <path
                    d="M47 34 37 14m25 20 21-11"
                    stroke="currentColor"
                    strokeWidth="9"
                    strokeLinecap="round"
                  />
                </svg>
              </span>
              <span className="shelf">
                <i />
              </span>
            </span>
          ) : (
            <span className="outline">
              <span
                className={
                  kind === "unknown" ? "paper missingLocation" : "paper"
                }
              >
                {kind !== "unknown" && <b>기저귀 교환대</b>}
                {kind === "women" ? wall[kind].replace(" ", "\n") : wall[kind]}
              </span>
            </span>
          )}
        </span>
        <span
          className="door"
          style={
            drag
              ? {
                  transform: "rotateY(" + drag * 90 + "deg)",
                  transition: "none",
                }
              : undefined
          }
        >
          <Sign room={room} />
          <i className="hinge" />
          <i className="hinge second" />
          <span className="handle">
            <i />
          </span>
          <span className="vent" />
        </span>
      </span>
      <span className="shine" />
      <Plant />
      <span className="prompt">
        <Icon name={open ? "again" : "hand"} size={24} />
        <span className="promptText">
          {open ? "문 닫기" : "두드리거나 밀기"}
        </span>
        {!open && (
          <span className="ticks">
            <Icon name="swipe" size={20} />
          </span>
        )}
      </span>
    </span>
  );
}
