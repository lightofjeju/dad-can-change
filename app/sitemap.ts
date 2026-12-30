import { places, regions, saved } from "@/lib/catalog";
import { pathFor, regionPath } from "@/lib/core";
import { origin } from "@/lib/server";
export default function sitemap() {
  return [
    "/",
    ...places.map((p) => pathFor(p.name)),
    ...regions.map(regionPath),
    ...new Set(saved.map((q) => "/q/" + q.slug)),
  ].map((path) => ({ url: origin() + path }));
}
