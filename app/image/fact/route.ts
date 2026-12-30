import { edition } from "@/lib/server";
import { places, references } from "@/lib/catalog";
import { groupImage } from "../../ShareImage";
export const dynamic = "force-dynamic";
export async function GET() {
  const { value } = await edition();
  return groupImage(
    "AI가 추천한 나들이 장소",
    places.filter((p) => references(p, value).length),
    value,
    true,
  );
}
