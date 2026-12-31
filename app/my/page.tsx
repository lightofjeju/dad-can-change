import type { Metadata } from "next";
import { places, national, references, saved } from "@/lib/catalog";
import { primary } from "@/lib/core";
import { cite, measuredRows } from "@/lib/measurement";
import { edition, origin } from "@/lib/server";
import { OwnAnswer } from "../OwnAnswer";
import { Citations } from "../Visit";

const title = "내가 받은 AI 답으로 두드리기 | 아빠가 갈 곳";
const description =
  "AI가 추천한 나들이 장소 답을 붙여 넣으면 그 장소의 문이 서고, 남자화장실에 기저귀 교환대 기록이 있는 곳만 열려요.";
export function generateMetadata(): Metadata {
  const url = origin() + "/my";
  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: {
      title,
      description,
      url,
      locale: "ko_KR",
      images: [
        {
          url: origin() + "/image/home/main",
          width: 1200,
          height: 630,
          alt: title,
        },
      ],
    },
  };
}
export default async function Page() {
  const rows = measuredRows((await edition()).value);
  const doors = places.flatMap((p) => {
    const q = references(p, rows)[0] ?? references(p, saved)[0];
    if (!q) return [];
    const r = primary(p.rooms, p.name);
    return [
      {
        name: p.name,
        aliases: p.aliases,
        region: p.region,
        room: r.name,
        date: r.date,
        kind: r.kind,
        slug: q.slug,
        week: q.week,
      },
    ];
  });
  return (
    <main>
      <section className="wrap answerScene ownScene">
        <h1>
          내가 받은 AI 답,
          <br /> 아빠에게 몇 곳이 대답할까?
        </h1>
        <p>
          나들이 갈 곳을 추천받은 답을 그대로 붙여 넣으세요. 답에 나온 장소마다
          문이 서요.
        </p>
        <OwnAnswer doors={doors} />
        <details>
          <summary>장소와 화장실 기록은 어디서 왔나요?</summary>
          <p>
            GenRank.com의 나들이 질문에 AI가 추천한 {doors.length}곳은 미리
            대조해 뒀어요. 나머지는 행정안전부 공중화장실 자료에서 이름과 지역을
            확인해요. 화장실 자료는 <time>{national.received}</time>에 받았고,
            행정안전부 기준일은 장소마다 달라요.
          </p>
          <Citations rows={rows.map(cite)} />
        </details>
      </section>
    </main>
  );
}
