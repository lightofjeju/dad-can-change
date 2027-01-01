import "pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css";
import "./tokens.css";
import "./global.css";
import "./scene.css";
import "./town.css";
import "./knock.css";
import "./phone.css";
import "./answers.css";
import "./hours.css";
import { towns } from "@/lib/towns";
import { Shell } from "./Shell";
import { places, references, regions, lookup } from "@/lib/catalog";
import { classify } from "@/lib/core";
import { edition } from "@/lib/server";
export const dynamic = "force-dynamic";
export default async function Layout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { value: rows } = await edition();
  const entries = places.map((p) => {
    const q = references(p, rows)[0];
    return {
      name: p.name,
      aliases: p.aliases,
      region: p.region,
      kind: classify(p.rooms),
      slug: q?.slug || "",
      week: q?.week || "",
    };
  });
  const questions = [
    ...new Map(
      rows.map(({ slug, text, week }) => [slug, { slug, text, week }]),
    ).values(),
  ];
  const unchecked = [
    ...new Map(
      rows.flatMap(({ slug, week, names }) =>
        names
          .filter((n) => !lookup.has(n))
          .map((name) => [name, { name, slug, week }] as const),
      ),
    ).values(),
  ];
  return (
    <html lang="ko" suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `try{if(location.pathname==='/'&&localStorage.getItem('region'))document.documentElement.dataset.returning='true'}catch{}`,
          }}
        />
      </head>
      <body>
        <Shell
          entries={entries}
          unchecked={unchecked}
          questions={questions}
          regions={regions}
          towns={towns.map((t) => t.name)}
        >
          {children}
        </Shell>
      </body>
    </html>
  );
}
