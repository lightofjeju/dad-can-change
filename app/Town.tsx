import type { ReactNode } from "react";
import { places, references } from "@/lib/catalog";
import { pathFor, type Question } from "@/lib/core";
import { townForRegion, type Town } from "@/lib/towns";
import { SourceLine } from "./PlaceSource";
import { TownRooms, TownWall } from "./TownControls";

export function TownPage({
  town,
  rows,
  children,
}: {
  town: Town;
  rows: Question[];
  children?: ReactNode;
}) {
  const { rooms, ...totals } = town;
  const nearby = places.flatMap((place) => {
    if (townForRegion(place.region)?.code !== town.code) return [];
    const question = references(place, rows)[0];
    return question ? [{ name: place.name, question }] : [];
  });
  return (
    <div className="wrap town" key={town.code}>
      <TownWall {...totals} />
      <TownRooms name={town.name} rooms={rooms} />
      {children}
      {nearby.length > 0 && (
        <section className="townNearby">
          <h2>이 동네에서 AI가 추천한 곳</h2>
          <p>장소를 누르면 화장실 기록을 볼 수 있어요.</p>
          {nearby.map(({ name, question }) => (
            <div key={name}>
              <a className="link" href={pathFor(name)}>
                {name}
              </a>
              <SourceLine
                name={name}
                slug={question.slug}
                week={question.week}
              />
            </div>
          ))}
        </section>
      )}
    </div>
  );
}
