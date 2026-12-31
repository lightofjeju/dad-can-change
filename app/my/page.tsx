import type { Metadata } from "next";
import { places, lookup, national, references } from "@/lib/catalog";
import { primary } from "@/lib/core";
import { cite, measuredRows, yearRange } from "@/lib/measurement";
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
    const q = references(p, rows)[0];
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
  const dates = doors
    .map((d) => d.date)
    .filter(Boolean)
    .sort();
  const unchecked = [
    ...new Map(
      rows.flatMap(({ slug, week, names }) =>
        names
          .filter((n) => !lookup.has(n))
          .map((name) => [name, { name, slug, week }] as const),
      ),
    ).values(),
  ];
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
        <OwnAnswer doors={doors} unchecked={unchecked} />
        <details>
          <summary>대조해 둔 장소 {doors.length}곳은 어디서 왔나요?</summary>
          <p>
            GenRank.com의 나들이 질문에 AI가 추천한 곳 중 행정안전부 공중화장실
            자료와 대조한 곳이에요. 화장실 자료는{" "}
            <time>{national.received}</time>에 받았고, 행정안전부 기준일은
            장소마다 달라요({yearRange(dates[0], dates.at(-1)!)}).
          </p>
          <Citations rows={rows.map(cite)} />
        </details>
      </section>
    </main>
  );
}
