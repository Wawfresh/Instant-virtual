import { useEffect, useState } from "react";

const SPLIT_RE = /\s+(?:vs\.?|v\.?|-|–|—|@|x)\s+/i;

const TEAM_ALIASES: Record<string, string> = {
  fcb: "Barcelona",
  bar: "Barcelona",
  barca: "Barcelona",
  rma: "Real Madrid",
  rmd: "Real Madrid",
  mad: "Real Madrid",
  atm: "Atletico Madrid",
  atl: "Atletico Madrid",
  sev: "Sevilla",
  val: "Valencia",
  vil: "Villarreal",
  bet: "Real Betis",
  ath: "Athletic Bilbao",
  tot: "Tottenham",
  thf: "Tottenham",
  spu: "Tottenham",
  ars: "Arsenal",
  che: "Chelsea",
  liv: "Liverpool",
  mci: "Manchester City",
  mcy: "Manchester City",
  mun: "Manchester United",
  manu: "Manchester United",
  mnu: "Manchester United",
  new: "Newcastle",
  nfo: "Nottingham Forest",
  whu: "West Ham",
  wol: "Wolves",
  eve: "Everton",
  avl: "Aston Villa",
  bha: "Brighton",
  bre: "Brentford",
  ful: "Fulham",
  cry: "Crystal Palace",
  bou: "Bournemouth",
  lei: "Leicester",
  sou: "Southampton",
  ips: "Ipswich",
  lee: "Leeds United",
  fcbay: "Bayern Munich",
  bay: "Bayern Munich",
  fcb_de: "Bayern Munich",
  bvb: "Borussia Dortmund",
  dor: "Borussia Dortmund",
  rbl: "RB Leipzig",
  b04: "Bayer Leverkusen",
  lev: "Bayer Leverkusen",
  sge: "Eintracht Frankfurt",
  vfb: "VfB Stuttgart",
  wob: "Wolfsburg",
  juv: "Juventus",
  int: "Inter Milan",
  inter: "Inter Milan",
  mil: "AC Milan",
  acm: "AC Milan",
  nap: "Napoli",
  rom: "AS Roma",
  laz: "Lazio",
  ata: "Atalanta",
  fio: "Fiorentina",
  psg: "Paris Saint-Germain",
  par: "Paris Saint-Germain",
  om: "Marseille",
  mar: "Marseille",
  ols: "Lyon",
  lyo: "Lyon",
  mon: "Monaco",
  lil: "Lille",
  nic: "Nice",
  ren: "Rennes",
  aja: "Ajax",
  psv: "PSV Eindhoven",
  fey: "Feyenoord",
  por: "FC Porto",
  ben: "Benfica",
  spo: "Sporting CP",
  cel: "Celtic",
  ran: "Rangers",
  gal: "Galatasaray",
  fen: "Fenerbahce",
  bes: "Besiktas",
};

const crestCache = new Map<string, string | null>();
const crestPending = new Map<string, Promise<string | null>>();

export function splitFixtureTeams(fixture?: string): [string, string] | null {
  if (!fixture) return null;
  const parts = fixture
    .split(SPLIT_RE)
    .map((p) => p.trim())
    .filter(Boolean);
  if (parts.length < 2) return null;
  return [parts[0], parts[1]];
}

function resolveClubName(raw: string): string {
  const key = raw.toLowerCase().replace(/[^a-z0-9_]/g, "");
  return TEAM_ALIASES[key] ?? TEAM_ALIASES[raw.toLowerCase().replace(/[^a-z]/g, "")] ?? raw;
}

function getAbbreviation(name: string): string {
  const cleaned = name.replace(/[^A-Za-z ]/g, "").trim();
  if (!cleaned) return "?";
  const words = cleaned.split(/\s+/);
  if (words.length === 1) return words[0].slice(0, 3).toUpperCase();
  return words
    .slice(0, 3)
    .map((w) => w[0].toUpperCase())
    .join("");
}

function isSafeHttpsImageUrl(url: unknown): url is string {
  if (typeof url !== "string") return false;
  try {
    const parsed = new URL(url);
    return parsed.protocol === "https:";
  } catch {
    return false;
  }
}

async function fetchTeamCrest(rawName: string): Promise<string | null> {
  const resolved = resolveClubName(rawName);
  const cacheKey = resolved.toLowerCase();
  if (crestCache.has(cacheKey)) {
    return crestCache.get(cacheKey) ?? null;
  }
  const existing = crestPending.get(cacheKey);
  if (existing) return existing;

  const promise = (async () => {
    try {
      const res = await fetch(
        `https://www.thesportsdb.com/api/v1/json/3/searchteams.php?t=${encodeURIComponent(
          resolved
        )}`
      );
      if (!res.ok) throw new Error("lookup failed");
      const data = (await res.json()) as {
        teams?: Array<{
          strSport?: string;
          strBadge?: string | null;
          strTeamBadge?: string | null;
        }> | null;
      };
      const match =
        data.teams?.find(
          (t) => t.strSport === "Soccer" && (t.strBadge || t.strTeamBadge)
        ) ?? data.teams?.[0];
      const rawBadge = match?.strBadge ?? match?.strTeamBadge ?? null;
      const badge = isSafeHttpsImageUrl(rawBadge) ? rawBadge : null;
      crestCache.set(cacheKey, badge);
      return badge;
    } catch {
      crestCache.set(cacheKey, null);
      return null;
    } finally {
      crestPending.delete(cacheKey);
    }
  })();

  crestPending.set(cacheKey, promise);
  return promise;
}

function TeamBadge({ name }: { name: string }) {
  const [badgeUrl, setBadgeUrl] = useState<string | null>(() => {
    const key = resolveClubName(name).toLowerCase();
    return crestCache.get(key) ?? null;
  });
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    let active = true;
    setImgFailed(false);
    void fetchTeamCrest(name).then((url) => {
      if (active) setBadgeUrl(url);
    });
    return () => {
      active = false;
    };
  }, [name]);

  if (badgeUrl && !imgFailed) {
    return (
      <img
        src={badgeUrl}
        alt={`${name} emblem`}
        loading="lazy"
        decoding="async"
        onError={() => setImgFailed(true)}
        className="h-7 w-7 shrink-0 rounded-full object-contain drop-shadow-[0_0_10px_color-mix(in_oklab,var(--gold)_35%,transparent)] sm:h-9 sm:w-9"
      />
    );
  }

  return (
    <span
      aria-hidden="true"
      className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-lux/40 bg-surface-2/80 text-[9px] font-black tracking-tight text-lux sm:h-9 sm:w-9 sm:text-[10px]"
    >
      {getAbbreviation(name)}
    </span>
  );
}

export function FixtureDisplay({
  home,
  away,
  className = "",
}: {
  home: string;
  away: string;
  className?: string;
}) {
  return (
    <div className={`flex flex-wrap items-center gap-x-2 gap-y-1 ${className}`}>
      <span className="flex min-w-0 items-center gap-1.5">
        <TeamBadge name={home} />
        <span className="truncate font-semibold text-gold">{home}</span>
      </span>
      <span className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
        vs
      </span>
      <span className="flex min-w-0 items-center gap-1.5">
        <TeamBadge name={away} />
        <span className="truncate font-semibold text-gold">{away}</span>
      </span>
    </div>
  );
}
