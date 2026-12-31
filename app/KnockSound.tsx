"use client";

import { useEffect, useState } from "react";

let enabled = false;
let audio: AudioContext | undefined;
// 한 화면에 소리 단추가 둘 있어도 같은 상태를 보인다.
const buttons = new Set<(on: boolean) => void>();

function wake() {
  try {
    audio ??= new AudioContext();
    return audio;
  } catch {
    // 소리를 지원하지 않는 환경에서도 문은 열린다.
  }
}

export function playKnock(reply = false) {
  if (!enabled) return;
  const context = wake();
  if (!context) return;
  const source = context.createBufferSource();
  const rate = context.sampleRate;
  const buffer = context.createBuffer(1, Math.ceil(rate * 0.32), rate);
  const samples = buffer.getChannelData(0);
  // 나무판의 짧은 충격음과 서로 다른 속도로 사라지는 공명. 안쪽 소리는 낮고 작게.
  for (const offset of [0, 0.15]) {
    const start = Math.round(rate * offset);
    for (let i = 0; i < rate * 0.15; i++) {
      const t = i / rate;
      const phase = 2 * Math.PI * t * (reply ? 0.81 : 1) * (offset ? 1.04 : 1);
      samples[start + i] =
        (reply ? 0.62 : 1) *
        (0.17 * Math.sin(245 * phase) * Math.exp(-37 * t) +
          0.12 * Math.sin(516 * phase) * Math.exp(-57 * t) +
          0.08 * Math.sin(907 * phase) * Math.exp(-84 * t) +
          0.16 * (Math.random() - 0.5) * Math.exp(-380 * t));
    }
  }
  source.buffer = buffer;
  source.connect(context.destination);
  if (context.state === "running") source.start();
  else {
    // 센서 입력에는 재생 권한이 없을 수 있다. 나중에 오래된 소리를 재생하지 않는다.
    const at = performance.now();
    void context
      .resume()
      .then(() => {
        if (enabled && performance.now() - at < 120) source.start();
      })
      .catch(() => {});
  }
  return () => {
    source.disconnect();
  };
}

export function KnockSound() {
  const [on, setOn] = useState(false);
  useEffect(() => {
    try {
      enabled = localStorage.getItem("knockSound") === "on";
    } catch {}
    setOn(enabled);
    buttons.add(setOn);
    return () => {
      buttons.delete(setOn);
    };
  }, []);
  function toggle() {
    enabled = !on;
    buttons.forEach((set) => set(enabled));
    if (enabled)
      void wake()
        ?.resume()
        .catch(() => {});
    else {
      void audio?.close().catch(() => {});
      audio = undefined;
    }
    try {
      localStorage.setItem("knockSound", enabled ? "on" : "off");
    } catch {}
  }
  return (
    <button
      type="button"
      className="knockSound"
      onClick={toggle}
      aria-label="노크 소리"
      title={on ? "노크 소리 끄기" : "노크 소리 켜기"}
      aria-pressed={on}
    >
      <svg
        aria-hidden="true"
        width="24"
        height="24"
        viewBox="0 0 24 24"
        stroke="currentColor"
        fill="none"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M3 9h4l5-4v14l-5-4H3Z" />
        <path d={on ? "M16 9q3 3 0 6M19 6q6 6 0 12" : "m16 10 5 5m0-5-5 5"} />
      </svg>
    </button>
  );
}
