import { quietTowns, towns, townForRegion } from "@/lib/towns";
import { notFound } from "next/navigation";
import { TownPage } from "./Town";
import { Ask } from "./Ask";
import {
  alternatives,
  spares,
  wallRecord,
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
  forMom,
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
import {
  measuredRows,
  yearRange,
  answerFact,
  cite,
  period,
  weekLabel,
  tally,
} from "@/lib/measurement";
import { Start, Citations, ShareFact, DatedText } from "./Visit";
import { Hall } from "./Doors";
import { Arms, Source, MiniDoor, TownPicker } from "./Shell";
import { QuestionSource, SourceLine } from "./PlaceSource";
import { AnswerWall } from "./AnswerWall";

function QuestionScene({
  rows,
  slug,
  home = false,
  fresh = "",
}: {
  rows: Question[];
  slug: string;
  home?: boolean;
  fresh?: string;
}) {
  const groups = [...new Set(rows.map((q) => q.slug))].map((key) => {
    const questions = rows
      .filter((q) => q.slug === key)
      .sort((a, b) => b.week.localeCompare(a.week));
    const matched = new Set(
      questions.flatMap((q) => q.names.map((n) => lookup.get(n))),
    );
    return {
      ...cite(questions[0]),
      questions,
      items: places.filter((p) => matched.has(p)),
    };
  });
  const current =
    groups.find((q) => q.slug === slug) ??
    groups.find((q) => q.items.length >= 5) ??
    groups[0];
  if (!current) return null;
  const doors = current.items.map((p) => {
    return {
      ...wallRecord(p),
      week: references(p, current.questions)[0].week,
    };
  });
  const dates = current.items
    .flatMap((p) => p.rooms.map((r) => r.date))
    .filter(Boolean)
    .sort();
  const weeks = period(current.questions).weeks;
  return (
    <section className={home ? "wrap answerScene" : "answerScene"}>
      {doors.length ? (
        <>
          <h1>
            AI가 추천한 {doors.length}곳,
            <br /> 아빠도 기저귀를 갈 수 있을까?
          </h1>
          <p className="answerQuestion">
            AI에게 물은 말 <q>{current.text}</q>
          </p>
        </>
      ) : (
        <h1>{current.text}</h1>
      )}
      <div className="answerOrigin">
        <QuestionSource slug={current.slug} text={current.text} short />
        <small>
          <time dateTime={weeks[0]}>{weeks[0]}</time>
          {weeks.length > 1 && (
            <>
              ~
              <time dateTime={current.week}>
                {current.week.startsWith(weeks[0].slice(0, 5))
                  ? current.week.slice(5)
                  : current.week}
              </time>
            </>
          )}{" "}
          측정
        </small>
        <details>
          <summary>질문 바꾸기</summary>
          {groups
            .filter((q) => q.items.length >= 5)
            .map((q) => (
              <div className="answerChoice" key={q.slug}>
                <a href={"/q/" + q.slug}>{q.text}</a>
                <Source slug={q.slug} week={q.week} />
              </div>
            ))}
        </details>
      </div>
      <AnswerWall key={current.slug} slug={current.slug} doors={doors}>
        <nav className="answerMoreWays" aria-label="다른 문">
          <a href="/my">내가 받은 AI 답 두드리기</a>
          {fresh && <a href="#fresh">{fresh}</a>}
        </nav>
        <small>
          행정안전부 공중화장실 등록 기록
          {dates.length > 0 && (
            <> · 기준일 {yearRange(dates[0], dates.at(-1)!)}</>
          )}{" "}
          · <time>{national.received}</time>에 받은 자료
        </small>
      </AnswerWall>
      {home && (
        <details>
          <summary>두드리지 않고 {doors.length}곳 기록 보기</summary>
          {doors.map((d) => (
            <div className="answerChoice answerRecord" key={d.name}>
              <a href={pathFor(d.name) + "#result"}>
                {d.name}
                <small>
                  {compact[d.kind]} · {d.date.slice(0, 4)}년 기록
                </small>
              </a>
              {d.kind === "men" ? (
                <a
                  className="answerMap"
                  aria-label={d.name + " " + d.room + " 길찾기"}
                  href={mapUrl(d.name + " " + d.room)}
                  target="_blank"
                  rel="noreferrer"
                >
                  길찾기
                </a>
              ) : (
                <a
                  className="answerMap"
                  aria-label={d.name + " 대신 갈 곳"}
                  href={pathFor(d.name) + "#result"}
                >
                  대신 갈 곳
                </a>
              )}
              <SourceLine name={d.name} slug={current.slug} week={d.week} />
            </div>
          ))}
        </details>
      )}
    </section>
  );
}

function stats(rows: Question[]) {
  const { total, men } = aggregate(rows);
  return { total, men, refs: rows.map(cite) };
}
function Findings({ rows }: { rows: Question[] }) {
  const s = aggregate(rows);
  const checked = places.filter((p) => references(p, rows).length);
  const kinds = tally(checked);
  const fact = answerFact(stats(rows));
  return (
    <>
      <div className="numbers">
        <div>
          <p>
            전체 답 {s.total}편 중 기저귀 교환대를 말한 답은 {s.tables}편이에요.
          </p>
          {s.examples.map(({ quote, q }, i) => (
            <blockquote key={i}>
              “{quote}”<br />
              <Source slug={q.slug} week={q.week} />
            </blockquote>
          ))}
        </div>
        <div>
          <h2>추천 장소 {checked.length}곳의 교환대</h2>
          <p>
            <time>{national.received}</time>에 받은 행정안전부 공중화장실 자료와
            대조한 장소만 세었어요.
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
          <ShareFact text={fact} />
        </div>
      </div>
      <details>
        <summary>어떻게 집계했나요?</summary>
        <p>
          AI 답변 하나에 같은 말이 여러 번 나와도 한 편으로 세었어요. 장소별로
          남자화장실에 교환대가 한 곳이라도 기록돼 있으면 남자화장실로
          분류했어요. 장소와 전국 집계는 <time>{national.received}</time>에 받은
          행정안전부 자료 기준이라 개별 조회와 다를 수 있어요.
        </p>
      </details>
    </>
  );
}
export async function Destination({
  place,
  home = false,
}: {
  place: Place;
  home?: boolean;
}) {
  const [{ value, status }, { rooms, statuses }] = await Promise.all([
    edition(),
    inspect(place.rooms),
  ]);
  const rows = measuredRows(value);
  function data(p: Place) {
    const current = p === place ? rooms : p.rooms;
    const referral = evidence(p, rows);
    const next = nextPlace(p, rows);
    return {
      place: { ...p, rooms: current },
      referral,
      other:
        home && classify(current) === "men"
          ? []
          : home
            ? alternatives({ ...p, rooms: current }).slice(0, 3)
            : spares(alternatives({ ...p, rooms: current })),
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
      queried: p === place && statuses.every((s) => s === "latest"),
      notice:
        "AI 추천 · " +
        notices[status] +
        (p === place
          ? statuses
              .filter((s) => s !== "latest")
              .map((s) => " 공중화장실 · " + notices[s])
              .join("")
          : ` 공중화장실은 ${national.received}에 받은 자료예요.`),
    };
  }
  const initial = data(place);
  const { weeks, latest, partial } = period(rows);
  if (!home)
    return (
      <main>
        <Start initial={initial} weeks={weeks.length} />
      </main>
    );
  const checked = places.filter((p) => references(p, rows).length);
  const men = checked.filter((p) => classify(p.rooms) === "men").length;
  const mom = checked.filter((p) => p.rooms.some(forMom)).length;
  // AI가 자주 추천했는데 여자화장실에만 교환대 기록이 있는 곳
  const momOnly = checked
    .filter((p) => classify(p.rooms) === "women")
    .map((p) => ({
      ...evidence(p, rows),
      name: p.name,
      room: primary(p.rooms, p.name),
    }))
    .sort((a, b) => b.total - a.total)
    .slice(0, 5);
  const choices = regions
    .filter((r) => r !== place.region)
    .map((r) =>
      data(
        checked.find((p) => p.region === r) ??
          places.find((p) => p.region === r)!,
      ),
    );
  const fresh = newcomers(rows);
  const spoken = aggregate(rows);
  const night = national.saturday;
  const dates = checked
    .flatMap((p) => p.rooms.map((r) => r.date))
    .filter(Boolean)
    .sort();
  const consecutive =
    latest &&
    weeks.length >= 4 &&
    Date.parse(latest) - Date.parse(weeks.at(-4)!) === 21 * 86400000;
  return (
    <main>
      <QuestionScene
        rows={rows}
        slug="attractions-families-ko"
        home
        fresh={
          latest && consecutive && fresh.length
            ? `${weekLabel(latest)} 새 추천 ${fresh.length}곳`
            : ""
        }
      />
      <section className="wrap answerTotal">
        <h2>
          AI 답 {spoken.total}편 중 <br />
          남자화장실을 말한 답은 <em>{spoken.men}편</em>
        </h2>
        <small>
          화장실을 따로 묻지 않은 나들이 질문{" "}
          {new Set(rows.map((q) => q.slug)).size}개의 답 ·{" "}
          <span className="weekLabel">
            <time>{weeks[0]}</time>~
            <time dateTime={latest}>
              {latest?.startsWith(weeks[0].slice(0, 5))
                ? latest.slice(5)
                : latest}
            </time>
          </span>{" "}
          측정
        </small>
        <p>
          AI가 추천한 나들이 장소 가운데 공중화장실 자료와 대조한{" "}
          {checked.length}곳 중 {checked.length - men}곳은 남자화장실에 교환대
          기록이 없어요
        </p>
        <div className="pairBars">
          {(
            [
              ["엄마", "여자화장실", mom],
              ["아빠", "남자화장실", men],
            ] as const
          ).map(([person, room, n]) => (
            <div key={person}>
              <span>
                <b>{person}</b> {room} <strong>{n}곳</strong>
              </span>
              <i
                aria-hidden="true"
                style={{ width: (n / checked.length) * 100 + "%" }}
              />
            </div>
          ))}
        </div>
        <h3>자주 추천했지만 여자화장실에만 기록된 곳</h3>
        <ul className="momOnly">
          {momOnly.map(({ name, room, total, slug, week }) => (
            <li key={name}>
              <a href={pathFor(name)}>{name}</a>
              <strong>추천한 답 {total}편</strong>
              <small>
                {room.name} · 행정안전부 기준일 <time>{room.date}</time>
              </small>
              <SourceLine name={name} slug={slug} week={week} />
            </li>
          ))}
        </ul>
        <details>
          <summary>밤에는 몇 곳이나 열려 있을까요?</summary>
          <figure>
            <figcaption>
              교환대가 있어도 밤에는 닫는 곳이 많아요. 전국에서 교환대 기록이
              있는 남자화장실 {night.total.toLocaleString("ko-KR")}곳 중 토요일
              오후 3시에 연다고 적힌 곳은{" "}
              {night.open[30].toLocaleString("ko-KR")}곳, 밤 10시에는{" "}
              {night.open[44].toLocaleString("ko-KR")}곳이에요.
            </figcaption>
            <div className="nightBars" aria-hidden="true">
              {night.open.map((n, i) => (
                <i
                  key={i}
                  data-mark={
                    i === 30 ? "오후 3시" : i === 44 ? "밤 10시" : undefined
                  }
                  style={{ height: (n / night.total) * 100 + "%" }}
                />
              ))}
            </div>
            <div className="nightScale" aria-hidden="true">
              <span>0시</span>
              <span>6시</span>
              <span>12시</span>
              <span>18시</span>
              <span>24시</span>
            </div>
          </figure>
        </details>
        <small>
          행정안전부 등록 기록 · <time>{national.received}</time>에 받은 자료
          {dates.length > 0 && (
            <> · 기준일 {yearRange(dates[0], dates.at(-1)!)}</>
          )}
        </small>
        <details>
          <summary>
            집계한 질문 {new Set(rows.map((q) => q.slug)).size}개
          </summary>
          <Citations rows={rows.map(cite)} />
        </details>
      </section>
      <Start
        below
        initial={initial}
        choices={choices}
        weeks={weeks.length}
        findings={<Findings rows={rows} />}
        survey={stats(rows)}
      >
        <section className="wrap neighborhood" id="neighborhood">
          <TownPicker />
          <small>행정안전부 공중화장실 등록 기록 기준이에요.</small>
          <div
            className="comparison"
            aria-label="남자화장실에 교환대 기록이 있는 곳 비교"
          >
            {["제주특별자치도 서귀포시", "서울특별시 마포구"].map((name) => {
              const t = townForRegion(name)!;
              return (
                <a key={name} href={townPath(name)}>
                  <strong>{name.split(" ")[1]}</strong>
                  <span>
                    {t.men
                      ? `${t.yes}칸 중 ${t.men}칸 열림`
                      : `${t.yes}칸 모두 닫힘`}
                  </span>
                  <small>{yearRange(t.earliest, t.latest)} 기준</small>
                  <span className="strip" aria-hidden="true">
                    {Array.from({ length: t.yes }, (_, i) => (
                      <i
                        key={i}
                        className={
                          Math.floor(((i + 1) * t.men) / t.yes) >
                          Math.floor((i * t.men) / t.yes)
                            ? "answered"
                            : undefined
                        }
                      />
                    ))}
                  </span>
                </a>
              );
            })}
          </div>
        </section>
        {latest && consecutive && (
          <section className="wrap fresh" id="fresh">
            <h2>
              <span className="weekLabel">{weekLabel(latest)}</span> AI가 새로
              추천한 곳 {fresh.length}곳
            </h2>
            <small>
              <time>{latest}</time> 측정 주{partial} · 행정안전부 공중화장실은{" "}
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
                    <small>
                      행정안전부 기준일 <time>{r.date}</time>
                    </small>
                    <SourceLine name={p.name} slug={q.slug} week={q.week} />
                  </div>
                );
              })}
            </div>
          </section>
        )}
        <section className="wrap neighborhood">
          <h2>
            남자화장실 교환대 기록이 0곳인 동네{" "}
            <span>{quietTowns.length}곳</span>
          </h2>
          <p>교환대 기록이 10곳 이상인 동네만 모았어요.</p>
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
      </Start>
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
  const { value: all, status } = await edition();
  const recent = measuredRows(all);
  const value = kind === "q" ? all : recent;
  const weekCount = period(recent).weeks.length;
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
      {region ? (
        <>
          <h1>{slug}</h1>
          <p>
            이 지역에서 확인한 장소 {items.length}곳 · 행정안전부 공중화장실은{" "}
            <time>{national.received}</time>에 받은 자료
          </p>
          <small>
            <time>{latest}</time> 측정 주{partial}
          </small>
        </>
      ) : (
        <>
          <QuestionScene rows={value} slug={slug} />
          {items.length > 0 && <h2>한 곳씩 열어 보기</h2>}
        </>
      )}
      {town && (
        <a className="link townLink" href={townPath(town.name)}>
          {town.name} 교환대 {town.yes}곳 두드려 보기
        </a>
      )}
      <Arms />
      <Hall
        hasSurvey={region}
        region={region ? slug : undefined}
        items={items.map((p) => {
          const r = primary(p.rooms, p.name);
          const info = evidence(p, rows);
          const { total, mentioned, men } = region ? info : evidence(p, recent);
          return {
            name: p.name,
            kind: r.kind,
            date: r.date,
            room: r.name,
            refs: references(p, value).map(cite),
            weeks: weekCount,
            info: { ...info, total, mentioned, men },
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
                <q>{t}</q>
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
