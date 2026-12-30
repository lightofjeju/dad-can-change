import { notFound, permanentRedirect } from "next/navigation";
import { lookup, places, regions, saved } from "./catalog";
import { classify, labels, pathFor, regionPath } from "./core";
import { origin, inspect } from "./server";
import type { Metadata } from "next";
export type Params = { params: Promise<{ kind: string; slug: string }> };
export async function info(kind: string, id: string) {
  let slug: string;
  try {
    slug = decodeURIComponent(id);
  } catch {
    notFound();
  }
  if (kind === "home" && slug === "main")
    return {
      title: "아빠가 갈 곳",
      description:
        "AI가 추천한 나들이 장소에서 아빠도 기저귀를 갈 수 있는지 남자화장실 문을 열어 보세요.",
      path: "/",
    };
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
  const title =
    data.title +
    (kind === "home" ? " · 남자화장실 기저귀 교환대 찾기" : " | 아빠가 갈 곳");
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
