import "server-only";
import data from "../data/towns.json";
import type { Room } from "./core";

export type TownRoom = Pick<
  Room,
  "name" | "address" | "agency" | "phone" | "date" | "dong" | "h" | "d"
>;
export type Town = {
  code: string;
  name: string;
  total: number;
  yes: number;
  men: number;
  women: number;
  unknown: number;
  dates: { date: string; count: number }[];
  earliest: string;
  latest: string;
  rooms: TownRoom[];
};

export const towns: Town[] = data;
export const quietTowns = towns
  .filter((t) => t.yes >= 10 && !t.men)
  .sort((a, b) => b.yes - a.yes);

const byName = new Map(towns.map((t) => [t.name, t]));

// 기존 장소 주소에는 전주시 완산구처럼 일반구까지 포함된 경우가 있다.
export function townForRegion(region: string) {
  return (
    byName.get(region) ??
    byName.get(region.replace(/^(\S+ \S+시) \S+구$/, "$1"))
  );
}
