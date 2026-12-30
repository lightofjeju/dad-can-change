import { quietTowns, towns, townForRegion } from "@/lib/towns";
import { notFound } from "next/navigation";
import { TownPage } from "./Town";
import { Ask } from "./Ask";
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
  townPath,
  type Place,
  type Question,
} from "@/lib/core";
import { edition, inspect } from "@/lib/server";
import { notices } from "@/lib/refresh";
import { cite, period, weekLabel, tally } from "@/lib/measurement";
import { Start, Citations, ShareFact, DatedText } from "./Visit";
import { Hall, Proof } from "./Doors";
import { Arms, Source, MiniDoor, TownPicker } from "./Shell";
import { SourceLine } from "./PlaceSource";

function stats(rows: Question[]) {
  const { total, men } = aggregate(rows);
  return { total, men, refs: rows.map(cite) };
}
function Findings({ rows }: { rows: Question[] }) {
  const s = aggregate(rows);
  const checked = places.filter((p) => references(p, rows).length);
  const kinds = tally(checked);
  const { latest, partial } = period(rows);
  return (
    <section className="findings">
      <div className="wrap">
        <div className="numbers">
          <div>
            <h2>AI 답변 {s.total}편에서 찾은 말</h2>
            <Proof rows={rows.map(cite)} />
            <p>
              {s.weeks.length}주간 측정 · <time>{latest}</time>까지{partial}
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
            <p>
              <time>{national.received}</time>에 받은 공중화장실 자료와 대조한
              장소만 세었어요.
            </p>
            <div className="stats">
              {(["men", "women", "none"] as const).map((k) => (
                <div key={k}>
                  {compact[k]} <strong>{kinds[k]}곳</strong>
                </div>
              ))}
            </div>
            <p>
              전국 교환대 등록 기록 {national.yes.toLocaleString("ko-KR")}건 중{" "}
              {national.women.toLocaleString("ko-KR")}건(
              {((national.women / national.yes) * 100).toFixed(1)}%)은
              여자화장실에만 기록이 있어요.
            </p>
            <small>
              행정안전부 공중화장실 자료를 받은 날 ·{" "}
              <time>{national.received}</time>
            </small>
            <ShareFact />
          </div>
        </div>
        <details>
          <summary>어떤 질문과 자료를 살펴봤나요?</summary>
          <p>
            AI 답변 하나에 같은 말이 여러 번 나와도 한 편으로 세었어요. 장소별로
            남자화장실에 교환대가 한 곳이라도 기록돼 있으면 남자화장실로
            분류했어요. 장소와 전국 집계는 <time>{national.received}</time>에
            받은 행정안전부 자료 기준이라 개별 조회와 다를 수 있어요.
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
      other:
        classify(current) === "men"
          ? []
          : alternatives({ ...p, rooms: current }).slice(0, 3),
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
          : `${national.received}에 받은 자료예요. 장소 상세 화면에서 다시 확인해요.`),
    };
  }
  const initial = data(place);
  const { weeks, latest, partial } = period(rows);
  if (!home)
    return (
      <main>
        <Start initial={initial} stats={stats(rows)} weeks={weeks.length} />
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
  const consecutive =
    latest &&
    weeks.length >= 4 &&
    Date.parse(latest) - Date.parse(weeks.at(-4)!) === 21 * 86400000;
  return (
    <main>
      <Start
        initial={initial}
        choices={choices}
        lead={`AI가 추천한 나들이 장소 가운데 공중화장실 자료로 확인한 ${checked.length}곳, 그중 ${checked.length - men}곳은 남자화장실에 교환대 기록이 없어요. 문을 두드려 보세요.`}
        weeks={weeks.length}
        stats={stats(rows)}
        proof={rows.map(cite)}
      >
        <section className="wrap neighborhood">
          <TownPicker />
          <h2>
            두드려도 대답이 없는 동네 <span>{quietTowns.length}곳</span>
          </h2>
          <p>교환대 기록이 10곳 이상이지만 남자화장실 기록은 0곳인 동네예요.</p>
          <div className="townList">
            {quietTowns.map((t) => (
              <a href={townPath(t.name)} key={t.code}>
                <MiniDoor kind={t.unknown ? "unknown" : "women"} />
                <span>
                  {t.name}
                  <small>교환대 기록 {t.yes}곳</small>
                </span>
              </a>
            ))}
          </div>
          <small>
            행정안전부 자료를 받은 날 <time>{national.received}</time> · 방문 전
            전화로 확인해 주세요.
          </small>
        </section>
        {latest && consecutive && (
          <section className="wrap fresh">
            <h2>
              <span className="weekLabel">{weekLabel(latest)}</span> 새 문{" "}
              {fresh.length}개
            </h2>
            <small>
              <time>{latest}</time> 측정 주{partial} · 공중화장실은{" "}
              <time>{national.received}</time>에 받은 자료
            </small>
            <div>
              {fresh.map((p) => {
                const r = primary(p.rooms, p.name),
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
      </Start>
      <Findings rows={rows} />
    </main>
  );
}
function PlaceRows({
  items,
  rows,
  region,
}: {
  items: Place[];
  rows: Question[];
  region: boolean;
}) {
  return items.map((p) => {
    const r = primary(p.rooms, p.name),
      refs = references(p, rows);
    const links = (
      <SourceLine
        name={p.name}
        slug={refs[0]?.slug ?? ""}
        week={refs[0]?.week ?? ""}
      />
    );
    return (
      <article key={p.name}>
        <details>
          <summary>
            <span>{p.name}</span>
            <span>{compact[r.kind]}</span>
          </summary>
          <div>
            <a className="placeName" href={pathFor(p.name)}>
              {p.name} 문 열기
            </a>
            <p>{labels[r.kind]}</p>
            <small>
              {r.name} · 행정안전부 기준일 <time>{r.date}</time>
            </small>
            {!region && links}
          </div>
        </details>
        {region && links}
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
  if (kind === "t") {
    const town = towns.find((t) => t.name === slug);
    if (!town) notFound();
    return (
      <main>
        <TownPage town={town} rows={value}>
          <Ask name={town.name} stats={stats(value)} />
          <small>
            AI 추천 · <DatedText text={notices[status]} />
          </small>
        </TownPage>
      </main>
    );
  }
  const town = kind === "r" ? townForRegion(slug) : undefined;
  const region = kind === "r";
  const rows = region ? value : value.filter((q) => q.slug === slug);
  const items = places.filter((p) =>
    region ? p.region === slug : references(p, rows).length,
  );
  const { latest, partial } = period(value);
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
        {items.length}곳 · 공중화장실은 <time>{national.received}</time>에 받은
        자료
      </p>
      <small>
        {region ? (
          <>
            <time>{latest}</time> 측정 주{partial}
          </>
        ) : (
          <>
            이 질문의 최근 측정 주 · <time>{period(rows).latest}</time>
          </>
        )}
      </small>
      {town && (
        <a className="link townLink" href={townPath(town.name)}>
          {town.name} 교환대 {town.yes}곳 두드려 보기
        </a>
      )}
      <Arms />
      <Hall
        region={region ? slug : undefined}
        items={items.map((p) => {
          const r = primary(p.rooms, p.name);
          const info = evidence(p, rows);
          const { total, mentioned } = region ? info : evidence(p, value);
          return {
            name: p.name,
            kind: r.kind,
            date: r.date,
            room: r.name,
            refs: references(p, value).map(cite),
            weeks: period(value).weeks.length,
            info: { ...info, total, mentioned },
          };
        })}
      />
      {!region && (
        <details>
          <summary>질문과 측정 주 보기</summary>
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
        </details>
      )}
      <h2>장소별 교환대 기록</h2>
      <PlaceRows items={items} rows={rows} region={region} />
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
        <details id="unchecked">
          <summary>아직 확인하지 못한 곳 {unverified.length}곳</summary>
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
        </details>
      )}
      {region && <Ask name={slug} stats={stats(value)} />}
      <p className="notice">
        AI 추천 · <DatedText text={notices[status]} /> 공중화장실은 장소를 열면
        다시 확인해요.
      </p>
    </main>
  );
}
