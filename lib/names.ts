import map from "../data/place-map.json";
export const aliases = new Map(
  map.places.flatMap((p) => {
    const group = [p.name, ...p.aliases];
    return group.map((n) => [n, group] as const);
  }),
);
