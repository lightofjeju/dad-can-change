"use client";
import { useState } from "react";
import { Icon } from "./icons";
import { Proof } from "./Doors";
import type { Citation } from "@/lib/measurement";
export type AnswerStats = { total: number; men: number; refs: Citation[] };
export function Ask({
  name,
  stats,
  place = false,
}: {
  name: string;
  stats?: AnswerStats;
  place?: boolean;
}) {
  const [state, set] = useState<"ready" | "done" | "manual">("ready");
  const prompt = `${name}${place ? " 근처에서" : "에서"} 남자화장실에도 기저귀 교환대가 있는 곳만 골라 주고, 확인한 출처를 함께 알려 줘.`;
  async function copy() {
    try {
      await navigator.clipboard.writeText(prompt);
      set("done");
    } catch {
      set("manual");
    }
  }
  return (
    <section className="ask">
      {stats && (
        <p>
          AI 답 {stats.total}편 중 남자화장실을 언급한 답은 {stats.men}
          편이에요.{" "}
        </p>
      )}
      {stats && <Proof rows={stats.refs} overall />}
      <div className="between">
        <h3>AI에게 다시 물을 때</h3>
        <button className="link" aria-label="AI 질문 복사" onClick={copy}>
          <Icon name="copy" size={18} />
          {state === "done" ? "복사했어요" : "복사"}
        </button>
      </div>
      <p>{prompt}</p>
      {state === "manual" && <small>위 문장을 길게 눌러 복사해 주세요.</small>}
    </section>
  );
}
