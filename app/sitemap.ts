import { towns } from "@/lib/towns";
import { places, regions, saved } from "@/lib/catalog";
import { pathFor, regionPath, townPath } from "@/lib/core";
import { origin } from "@/lib/server";
export default function sitemap() {
  return [
    "/",
    "/my",
    ...places.map((p) => pathFor(p.name)),
    ...regions.map(regionPath),
    ...towns.map((t) => townPath(t.name)),
    ...new Set(saved.map((q) => "/q/" + q.slug)),
  ].map((path) => ({ url: origin() + path }));
}
