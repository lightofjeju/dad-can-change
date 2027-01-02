import { info, type Params } from "@/lib/meta";
import { firstPlace, places, references } from "@/lib/catalog";
import { edition, inspect } from "@/lib/server";
import { shareImage, groupImage, townImage } from "../../../ShareImage";

export const dynamic = "force-dynamic";
export async function GET(_: Request, { params }: Params) {
  const { kind, slug } = await params;
  const { title, place, town } = await info(kind, slug);
  const key = decodeURIComponent(slug);
  if (town) return townImage(town);
  if (place) return shareImage(title, place);
  if (kind === "home") {
    const p = firstPlace;
    const { rooms } = await inspect(p.rooms);
    return shareImage("아빠도 기저귀를 갈 수 있을까?", { ...p, rooms });
  }
  const { value } = await edition();
  const rows = kind === "q" ? value.filter((q) => q.slug === key) : value;
  const items = places.filter((p) =>
    kind === "r" ? p.region === key : references(p, rows).length,
  );
  return groupImage(title, items, rows);
}
