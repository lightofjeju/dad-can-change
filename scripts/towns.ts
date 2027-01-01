import { room, type Raw } from "../lib/core";
import type { Town } from "../lib/towns";

// 자료를 받은 달의 마지막 주말을 집계와 시설 색인에 공통으로 쓴다.
export const weekend = ["2026-12-26", "2026-12-27"] as const;

// 주소 끝 글자만 검사하면 '출입구' 같은 말도 통과한다. 행정구역이
// 바뀌면 새 명칭을 먼저 확인한 뒤 이 목록을 갱신한다.
const districts: Record<string, string> = {
  강원특별자치도:
    "강릉시 고성군 동해시 삼척시 속초시 양구군 양양군 영월군 원주시 인제군 정선군 철원군 춘천시 태백시 평창군 홍천군 화천군 횡성군",
  경기도:
    "가평군 고양시 과천시 광명시 광주시 구리시 군포시 김포시 남양주시 동두천시 부천시 성남시 수원시 시흥시 안산시 안성시 안양시 양주시 양평군 여주시 연천군 오산시 용인시 의왕시 의정부시 이천시 파주시 평택시 포천시 하남시 화성시",
  경상남도:
    "거제시 거창군 고성군 김해시 남해군 밀양시 사천시 양산시 의령군 진주시 창녕군 창원시 통영시 하동군 함안군 함양군 합천군",
  경상북도:
    "경산시 경주시 고령군 구미시 김천시 문경시 봉화군 상주시 성주군 안동시 영덕군 영양군 영주시 영천시 예천군 울릉군 울진군 의성군 청도군 청송군 칠곡군 포항시",
  대구광역시: "군위군 남구 달서구 달성군 동구 북구 서구 수성구 중구",
  대전광역시: "대덕구 동구 서구 유성구 중구",
  부산광역시:
    "강서구 금정구 기장군 남구 동구 동래구 부산진구 북구 사상구 사하구 서구 수영구 연제구 영도구 중구 해운대구",
  서울특별시:
    "강남구 강동구 강북구 강서구 관악구 광진구 구로구 금천구 노원구 도봉구 동대문구 동작구 마포구 서대문구 서초구 성동구 성북구 송파구 양천구 영등포구 용산구 은평구 종로구 중구 중랑구",
  울산광역시: "남구 동구 북구 울주군 중구",
  인천광역시:
    "강화군 검단구 계양구 남동구 미추홀구 부평구 서해구 연수구 영종구 옹진군 제물포구",
  전남광주통합특별시:
    "강진군 고흥군 곡성군 광산구 광양시 구례군 나주시 남구 담양군 동구 목포시 무안군 보성군 북구 서구 순천시 신안군 여수시 영광군 영암군 완도군 장성군 장흥군 진도군 함평군 해남군 화순군",
  전북특별자치도:
    "고창군 군산시 김제시 남원시 무주군 부안군 순창군 완주군 익산시 임실군 장수군 전주시 정읍시 진안군",
  제주특별자치도: "서귀포시 제주시",
  충청남도:
    "계룡시 공주시 금산군 논산시 당진시 보령시 부여군 서산시 서천군 아산시 예산군 천안시 청양군 태안군 홍성군",
  충청북도:
    "괴산군 단양군 보은군 영동군 옥천군 음성군 제천시 증평군 진천군 청주시 충주시",
};

function townName(code: string, group: Raw[]) {
  const votes = new Map<string, number>();
  for (const t of group) {
    const address = t.LCTN_ROAD_NM_ADDR || t.LCTN_LOTNO_ADDR || "";
    const pair = address.trim().split(/\s+/, 2).join(" ");
    votes.set(pair, (votes.get(pair) ?? 0) + 1);
  }
  const [first, second] = [...votes].sort((a, b) => b[1] - a[1]);
  if (first[1] === second?.[1]) throw Error("시군구 최빈값 동률 " + code);
  const [province, district] = first[0].split(" ");
  // 세종에는 하위 시군구가 없고 함평군은 다수 주소에서 시도명이 생략됐다.
  if (province === "세종특별자치시") return province;
  if (province === "함평군" && code === "5885000")
    return "전남광주통합특별시 함평군";
  const full = province === "울산" ? "울산광역시" : province;
  if (
    !Object.hasOwn(districts, full) ||
    !districts[full].split(" ").includes(district)
  )
    throw Error("시군구 확인 필요 " + code + " " + first[0]);
  return full + " " + district;
}

// 지번의 읍면동을 먼저 보고, 빠졌으면 도로명 주소의 괄호 안도 확인한다.
// 도로명이나 리만 있는 주소에서는 동네를 추측하지 않는다.
function neighborhood(t: Raw, prefix: RegExp) {
  for (const address of [t.LCTN_LOTNO_ADDR, t.LCTN_ROAD_NM_ADDR]) {
    const local = address
      ?.trim()
      .replace(prefix, "")
      .replace(/^(?:마산합포|마산회원|진해|의창|성산)구/, "");
    // 도로명 뒤 건물명(관리동 등)보다 괄호의 법정동을 우선한다.
    const legalDong = local?.match(
      /\(\s*([가-힣][가-힣0-9]{0,3}동(?:\d+가)?)\s*[,)]/,
    );
    if (legalDong) return legalDong[1];
    const found = local?.match(
      /(?:^|[\s(,])([가-힣][가-힣0-9]{0,3}(?:동(?:\d+가)?|읍|면))(?=[\s),]|산?\d+(?:[\s(,)-]|번지|$)|[가-힣]+리|$)/,
    );
    if (found && found[1] !== "관리동") return found[1];
  }
  return "";
}

export function buildTowns(rows: Raw[]) {
  const names = new Set<string>();
  const towns: Town[] = [];
  for (const [code, group] of Map.groupBy(rows, (t) => t.OPN_ATMY_GRP_CD)) {
    if (!code) throw Error("관할코드 누락");
    const name = townName(code, group);
    if (names.has(name)) throw Error("시군구 중복 " + name);
    names.add(name);
    const prefix = new RegExp("^" + name.replace(" ", "\\s*"));
    const dates = new Map<string, number>();
    const town: Town = {
      code,
      name,
      total: group.length,
      yes: 0,
      men: 0,
      women: 0,
      unknown: 0,
      dates: [],
      earliest: group[0].DAT_CRTR_YMD,
      latest: group[0].DAT_CRTR_YMD,
      rooms: [],
    };
    for (const t of group) {
      const date = t.DAT_CRTR_YMD;
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date))
        throw Error("기준일 확인 필요 " + code);
      dates.set(date, (dates.get(date) ?? 0) + 1);
      if (date < town.earliest) town.earliest = date;
      if (date > town.latest) town.latest = date;
      if (t.DIAP_EXCHCON_EN !== "Y") continue;
      const r = room(t);
      if (r.kind === "none") continue;
      town.yes++;
      town[r.kind]++;
      if (r.kind === "men") {
        const { name, address, agency, phone, h, d } = r;
        town.rooms.push({
          name,
          address,
          agency,
          phone,
          date,
          dong: neighborhood(t, prefix),
          ...(h && { h }),
          ...(d && { d }),
        });
      }
    }
    town.dates = Array.from(dates, ([date, count]) => ({ date, count }));
    town.rooms.sort((a, b) => a.name.localeCompare(b.name, "ko"));
    towns.push(town);
  }
  return towns.sort((a, b) => a.name.localeCompare(b.name, "ko"));
}
