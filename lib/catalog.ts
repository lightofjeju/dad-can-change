import data from "../data/places.json";
import questions from "../data/questions.json";
import areas from "../data/areas.json";
import totals from "../data/national.json";
import { priority, type Place, type Room, type Question } from "./core";
export const places = data as Place[];
export const saved: Question[] = questions;
export const national = totals;
export const regions = [...new Set(places.map((p) => p.region))].sort((a, b) =>
  a.localeCompare(b, "ko"),
);
export const lookup = new Map(
  places.flatMap((p) => [p.name, ...p.aliases].map((n) => [n, p] as const)),
);
export function references(p: Place, rows: Question[]) {
  return rows
    .filter((q) => q.names.some((n) => lookup.get(n) === p))
    .sort((a, b) => b.week.localeCompare(a.week));
}
export function alternatives(p: Place) {
  const local = places
    .filter((a) => a.region === p.region && a !== p)
    .flatMap((a) => a.rooms.filter((r) => r.kind === "men"));
  return [...local, ...(areas as Record<string, Room[]>)[p.region]].sort(
    (a, b) => priority(p.rooms, a) - priority(p.rooms, b),
  );
}
