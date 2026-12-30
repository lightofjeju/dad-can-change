import {
  alternatives,
  evidence,
  newcomers,
  nextPlace,
  regions,
  lookup,
  national,
  places,
  references,
} from "@/lib/catalog";
import {
  aggregate,
  classify,
  compact,
  labels,
  mapUrl,
  pathFor,
  primary,
  regionPath,
  type Place,
  type Question,
} from "@/lib/core";
import { edition, inspect } from "@/lib/server";
import { notices } from "@/lib/refresh";
import { Start, Citations } from "./Visit";
import { Hall } from "./Doors";
import { Arms, Source, MiniDoor } from "./Shell";

function Findings({ rows }: { rows: Question[] }) {
  const s = aggregate(rows);
  const checked = places.filter((p) => references(p, rows).length);
  const kinds = checked.map((p) => classify(p.rooms));
  return (
    <section className="findings">
      <div className="wrap">
        <div className="numbers">
          <div>
            <h2>AI 답변 {s.total}편에서 찾은 말</h2>
            <p>
              {s.weeks.length}주간 측정 ·{" "}
              {s.weeks
                .map((w, i) =>
                  !i || s.weeks[i - 1].slice(0, 4) !== w.slice(0, 4)
                    ? w
                    : w.slice(5),
                )
                .join(", ")}
            </p>
            <div className="stats">
              <div>
                남자화장실 <strong>{s.men}편</strong>
              </div>
              <div>
                기저귀 교환대 <strong>{s.tables}편</strong>
              </div>
            </div>
            {s.examples.map(({ quote, q }, i) => (
              <blockquote key={i}>
                “{quote}”<br />
                <Source slug={q.slug} week={q.week} />
                <a className="link" href={"/q/" + q.slug}>
                  질문 보기
                </a>
              </blockquote>
            ))}
          </div>
          <div>
            <h2>추천 장소 {checked.length}곳의 교환대</h2>
            <p>공중화장실과 대조한 장소만 세었어요.</p>
            <div className="stats">
              {(["men", "women", "none"] as const).map((k) => (
                <div key={k}>
                  {compact[k]}{" "}
                  <strong>{kinds.filter((a) => a === k).length}곳</strong>
                </div>
              ))}
            </div>
            <p>
              전국에서 교환대가 있다고 등록된 공중화장실{" "}
              {national.yes.toLocaleString("ko-KR")}곳 중{" "}
              <b>{((national.women / national.yes) * 100).toFixed(1)}%</b>(
              {national.women.toLocaleString("ko-KR")}곳)는 여자화장실에만
              기록돼 있어요.
            </p>
          </div>
        </div>
        <details>
          <summary>어떤 질문과 자료를 살펴봤나요?</summary>
          <p>
            AI 답변 하나에 같은 말이 여러 번 나와도 한 편으로 세었어요. 장소별로
            남자화장실에 교환대가 한 곳이라도 기록돼 있으면 남자화장실로
            분류했어요. 장소와 전국 집계는 행정안전부 저장본 기준이라 개별
            조회와 다를 수 있어요.
          </p>
          <Citations
            rows={rows.map(({ slug, text, week }) => ({ slug, text, week }))}
          />
        </details>
      </div>
    </section>
  );
}
export async function Destination({
  place,
  home = false,
}: {
  place: Place;
  home?: boolean;
}) {
  const [{ value: rows, status }, { rooms, statuses }] = await Promise.all([
    edition(),
    inspect(place.rooms),
  ]);
  function data(p: Place) {
    const current = p === place ? rooms : p.rooms;
    const referral = evidence(p, rows);
    const next = nextPlace(p, rows);
    return {
      place: { ...p, rooms: current },
      referral,
      other: classify(current) === "men" ? [] : alternatives(p).slice(0, 3),
      next: next
        ? pathFor(next.name)
        : referral.slug
          ? "/q/" + referral.slug + "#unchecked"
          : regionPath(p.region),
      refs: references(p, rows).map(({ slug, text, week }) => ({
        slug,
        text,
        week,
      })),
      notice:
        "AI 추천 · " +
        notices[status] +
        " 공중화장실 · " +
        (p === place
          ? statuses.map((s) => notices[s]).join(" ")
          : "저장본이에요. 장소 상세 화면에서 다시 확인해요."),
    };
  }
  const initial = data(place);
  if (!home)
    return (
      <main>
        <Start initial={initial} />
      </main>
    );
  const checked = places.filter((p) => references(p, rows).length);
  const men = checked.filter((p) => classify(p.rooms) === "men").length;
  const choices = regions
    .filter((r) => r !== place.region)
    .map((r) =>
      data(
        checked.find((p) => p.region === r) ??
          places.find((p) => p.region === r)!,
      ),
    );
  const fresh = newcomers(rows);
  return (
    <main>
      <Start
        initial={initial}
        choices={choices}
        lead={`AI가 아이와 가 보라고 한 ${checked.length}곳 중 남자화장실에도 교환대 기록이 있는 곳은 ${men}곳이에요. 문을 밀어 확인하세요.`}
      />
      {fresh.length > 0 && (
        <section className="wrap fresh">
          <h2>이번 주에 새로 추천된 곳</h2>
          <div>
            {fresh.map((p) => {
              const r = primary(p.rooms),
                q = references(p, rows)[0];
              return (
                <div key={p.name}>
                  <a href={pathFor(p.name)}>
                    <MiniDoor kind={r.kind} />
                    <span>
                      {p.name}
                      <small>{p.region}</small>
                    </span>
                  </a>
                  <Source slug={q.slug} week={q.week} />
                </div>
              );
            })}
          </div>
        </section>
      )}
      <Findings rows={rows} />
    </main>
  );
}
function Cards({ items, rows }: { items: Place[]; rows: Question[] }) {
  return items.map((p) => {
    const r = primary(p.rooms),
      refs = references(p, rows);
    return (
      <article key={p.name}>
        <div>
          <a className="placeName" href={pathFor(p.name)}>
            {p.name}
          </a>
          <p>{labels[r.kind]}</p>
          <small>
            {r.name} · 행정안전부 기준일 {r.date}
          </small>
        </div>
        <div>
          {refs[0] && <Source slug={refs[0].slug} week={refs[0].week} />}
        </div>
      </article>
    );
  });
}
export async function Directory({
  kind,
  slug,
}: {
  kind: string;
  slug: string;
}) {
  const { value, status } = await edition();
  const region = kind === "r";
  const rows = region ? value : value.filter((q) => q.slug === slug);
  const items = places.filter((p) =>
    region ? p.region === slug : references(p, rows).length,
  );
  const unverified = [...new Set(rows.flatMap((q) => q.names))].filter(
    (n) => !lookup.has(n),
  );
  return (
    <main className="wrap directory">
      <h1>{region ? slug : rows[0].text}</h1>
      <p>
        {region
          ? "이 지역에서 확인한 장소"
          : "AI 추천 중 공중화장실과 대조한 장소"}{" "}
        {items.length}곳
      </p>
      <Arms />
      <Hall
        region={region ? slug : undefined}
        items={items.map((p) => {
          const r = primary(p.rooms);
          const info = evidence(p, rows);
          const { total, mentioned } = region ? info : evidence(p, value);
          return {
            name: p.name,
            kind: r.kind,
            date: r.date,
            info: { ...info, total, mentioned },
          };
        })}
      />
      {!region && (
        <>
          <Citations
            rows={rows.map(({ slug, text, week }) => ({ slug, text, week }))}
          />
          {rows.map((q) =>
            q.quotes.map((t) => (
              <blockquote key={t}>
                {t}
                <br />
                <Source slug={q.slug} week={q.week} />
              </blockquote>
            )),
          )}
        </>
      )}
      <Cards items={items} rows={rows} />
      {region && (
        <details>
          <summary>이 지역의 추천 질문과 측정 주</summary>
          <Citations
            rows={rows
              .filter((q) => items.some((p) => references(p, [q]).length))
              .map(({ slug, text, week }) => ({ slug, text, week }))}
          />
        </details>
      )}
      {!region && unverified.length > 0 && (
        <>
          <h2 id="unchecked">아직 확인하지 못한 곳</h2>
          <p>이름을 누르면 네이버 지도에서 찾을 수 있어요.</p>
          {unverified.map((n) => (
            <div className="citation" key={n}>
              <a href={mapUrl(n)} target="_blank" rel="noreferrer">
                {n}
              </a>
              <Source
                slug={slug}
                week={rows
                  .filter((q) => q.names.includes(n))
                  .map((q) => q.week)
                  .sort()
                  .at(-1)!}
              />
            </div>
          ))}
        </>
      )}
      <p className="notice">
        AI 추천 · {notices[status]} 공중화장실은 장소를 열면 다시 확인해요.
      </p>
    </main>
  );
}
