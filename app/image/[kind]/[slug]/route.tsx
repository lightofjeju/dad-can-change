import { info, type Params } from "@/lib/meta";
import { lookup, places, references } from "@/lib/catalog";
import { edition } from "@/lib/server";
import { shareImage } from "../../../ShareImage";

export async function GET(_: Request, { params }: Params) {
  const { kind, slug } = await params;
  const { title } = info(kind, slug);
  const key = decodeURIComponent(slug);
  const rows =
    kind === "q" ? (await edition()).value.filter((q) => q.slug === key) : [];
  const place =
    kind === "home"
      ? lookup.get("서울숲")
      : kind === "p"
        ? lookup.get(key)
        : places.find((p) =>
            kind === "r" ? p.region === key : references(p, rows).length,
          );
  return shareImage(
    kind === "home" ? "아빠도 기저귀를 갈 수 있을까?" : title,
    place,
  );
}
