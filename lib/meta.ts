import { towns } from "./towns";
import { notFound, permanentRedirect } from "next/navigation";
import { lookup, places, regions, saved } from "./catalog";
import { classify, labels, townPath, pathFor, regionPath } from "./core";
import { answerFact, measuredRows } from "./measurement";
import { aggregate } from "./core";
import { origin, inspect, edition } from "./server";
import type { Metadata } from "next";
export type Params = { params: Promise<{ kind: string; slug: string }> };
export async function info(kind: string, id: string) {
  let slug: string;
  try {
    slug = decodeURIComponent(id);
  } catch {
    notFound();
  }
  if (kind === "home" && slug === "main") {
    const refs = measuredRows((await edition()).value);
    return {
      title: "아빠가 갈 곳",
      description:
        answerFact({ refs, ...aggregate(refs) }) +
        "이에요. 나들이 장소의 남자화장실 교환대 기록을 확인하세요.",
      path: "/",
    };
  }
  if (kind === "p") {
    const p = lookup.get(slug);
    if (p && p.name !== slug) permanentRedirect(pathFor(p.name));
    if (p) {
      const { rooms } = await inspect(p.rooms);
      return {
        title: p.name,
        place: { ...p, rooms },
        description:
          p.region +
          " · " +
          labels[classify(rooms)] +
          " · 화장실 " +
          rooms.length +
          "곳의 주소와 교환대 위치를 확인하세요.",
        path: pathFor(p.name),
      };
    }
  }
  if (kind === "q") {
    const q = saved.find((q) => q.slug === slug);
    if (q)
      return {
        title: q.text,
        description:
          q.text +
          " AI가 답한 장소의 남자화장실 교환대와 측정 주를 확인하세요.",
        path: "/q/" + slug,
      };
  }
  if (kind === "t") {
    const town = towns.find((t) => t.name === slug);
    if (!town) notFound();
    return {
      town,
      title: slug + " 기저귀 교환대",
      description: `${slug}에서 교환대가 기록된 공중화장실 ${town.yes}곳 중 남자화장실 기록은 ${town.men}곳이에요. 자료 기준일 ${town.earliest === town.latest ? town.latest : town.earliest + "~" + town.latest} · 방문 전 전화로 확인해 주세요.`,
      path: townPath(slug),
    };
  }
  if (kind === "r" && regions.includes(slug))
    return {
      title: slug,
      description:
        slug +
        " 나들이 장소 " +
        places.filter((p) => p.region === slug).length +
        "곳의 화장실과 기저귀 교환대를 확인하세요.",
      path: regionPath(slug),
    };
  notFound();
}
export async function metadata(kind: string, id: string): Promise<Metadata> {
  const data = await info(kind, id);
  // 검색 결과와 공유 카드에서 답이 먼저 보이게 한다. 숫자는 등록 기록 기준이다.
  const title =
    kind === "home"
      ? "아빠가 갈 곳 · 남자화장실 기저귀 교환대 찾기"
      : (data.town
          ? `${data.title} 기록 ${data.town.yes}곳 중 남자화장실 ${data.town.men}곳`
          : data.place
            ? `${data.title} 남자화장실에 기저귀 교환대가 있을까?`
            : kind === "r"
              ? `${data.title} 나들이 장소의 남자화장실 기저귀 교환대`
              : `${data.title} AI 추천 장소의 남자화장실 교환대`) +
        " | 아빠가 갈 곳";
  const url = origin() + data.path;
  return {
    title,
    description: data.description,
    alternates: { canonical: url },
    openGraph: {
      title,
      description: data.description,
      url,
      locale: "ko_KR",
      images: [
        {
          url:
            origin() +
            "/image/" +
            kind +
            "/" +
            encodeURIComponent(decodeURIComponent(id)),
          width: 1200,
          height: 630,
          alt: title,
        },
      ],
    },
  };
}
