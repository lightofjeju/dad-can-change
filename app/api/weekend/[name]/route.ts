import { lookup } from "@/lib/catalog";
import { classify, primary } from "@/lib/core";
import { inspect } from "@/lib/server";

// 날짜와 담을 당시의 기록은 기기에만 두고 현재 상태만 돌려준다.
export async function GET(
  _: Request,
  { params }: { params: Promise<{ name: string }> },
) {
  const { name } = await params;
  let place;
  try {
    place = lookup.get(decodeURIComponent(name));
  } catch {
    return new Response(null, { status: 400 });
  }
  if (!place) return new Response(null, { status: 404 });
  const { rooms, statuses } = await inspect(place.rooms);
  return Response.json(
    {
      kind: classify(rooms),
      date: primary(rooms, place.name).date,
      saved: statuses.some((s) => s !== "latest"),
    },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}
