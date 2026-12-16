import { useMemo, useState, type FormEvent } from "react";
import { ArrowDownRight, ArrowRight, BarChart3, CalendarDays, Check, ChevronDown, CircleDot, CircleHelp, Clock3, House, Plus, RotateCcw, Search, Shield, Sparkles, Trash2, Trophy, Users, X } from "lucide-react";
import { Link } from "wouter";
import { toast } from "sonner";
import { trpc } from "@/lib/trpc";
import { canonicalizeTeamName, computeArchiveTeamStats, computeDangerousTeams, teamNameIdentityKey, type ArchiveTeamStats, type DangerousTeamInsight, type LeagueProgression, type TournamentFormat } from "../../../shared/tournament";
import TeamBadge from "@/components/TeamBadge";
import { Download, Smartphone } from "lucide-react";

const ANDROID_APP_DOWNLOAD_URL = "https://github.com/ahnafhabib1818/fifa-tournament/releases/download/android-beta-latest/Kickoff-Android.apk";

const clubOptions = [
  "Real Madrid", "Barcelona", "Manchester City", "Liverpool", "Arsenal", "Chelsea",
  "Manchester United", "Tottenham Hotspur", "Bayern Munich", "Borussia Dortmund",
  "Inter Milan", "AC Milan", "Juventus", "Napoli",
  "Atletico Madrid", "Boca Juniors", "Al Hilal", "Brazil", "Argentina",
];

const formatName = (format: TournamentFormat): string => {
  if (format.type === "direct-knockout") return "সরাসরি নকআউট";
  if (format.type === "champions-league") return "চ্যাম্পিয়নস লিগ · হোম/অ্যাওয়ে + টপ ৪";
  if (format.type === "groups") return `${format.groupCount} গ্রুপ · প্রতি গ্রুপের সেরা ${format.qualifiersPerGroup}`;
  if (format.progression.type === "none") return "একক লিগ";
  if (format.progression.type === "top-2-final") return "লিগ + টপ ২ ফাইনাল";
  if (format.progression.type === "top-4-semifinal") return "লিগ + টপ ৪ সেমিফাইনাল";
  return `লিগ + টপ ${format.progression.qualifierCount} নকআউট`;
};

const friendlyDate = (value: Date | string) => new Intl.DateTimeFormat("bn-BD", {
  day: "numeric", month: "short", year: "numeric",
}).format(new Date(value));

export default function Home() {
  const [createOpen, setCreateOpen] = useState(false);
  const [archiveView, setArchiveView] = useState<"active" | "trash">("active");
  const [archiveSearch, setArchiveSearch] = useState("");
  const [archiveStatus, setArchiveStatus] = useState<"all" | "active" | "completed">("all");
  const utils = trpc.useUtils();
  const tournaments = trpc.tournament.list.useQuery();
  const trash = trpc.tournament.trash.useQuery(undefined, { enabled: archiveView === "trash" });
  const restore = trpc.tournament.restore.useMutation({
    onSuccess: async () => { await Promise.all([utils.tournament.list.invalidate(), utils.tournament.trash.invalidate()]); toast.success("টুর্নামেন্ট ফিরিয়ে আনা হয়েছে"); },
    onError: (error) => toast.error(error.message),
  });
  const activeCount = tournaments.data?.filter((item) => item.status !== "completed").length ?? 0;
  const teamTotal = useMemo(() => tournaments.data?.reduce((sum, item) => sum + item.state.teams.length, 0) ?? 0, [tournaments.data]);
  const archiveStats = useMemo(() => computeArchiveTeamStats((tournaments.data ?? []).map((item) => item.state)), [tournaments.data]);
  const dangerousTeams = useMemo(() => {
    const bestByTeam = new Map<string, DangerousTeamInsight>();
    for (const tournament of tournaments.data ?? []) {
      for (const insight of computeDangerousTeams(tournament.state, 5)) {
        const key = teamNameIdentityKey(insight.teamName);
        const previous = bestByTeam.get(key);
        if (!previous || insight.score > previous.score) bestByTeam.set(key, insight);
      }
    }
    return [...bestByTeam.values()].sort((a, b) => b.score - a.score || b.goalsFor - a.goalsFor).slice(0, 5);
  }, [tournaments.data]);
  const filteredTournaments = useMemo(() => (tournaments.data ?? []).filter((item) => {
    const needle = archiveSearch.trim().toLocaleLowerCase();
    const matchesSearch = !needle || item.name.toLocaleLowerCase().includes(needle) || item.state.teams.some((team) => team.name.toLocaleLowerCase().includes(needle));
    const matchesStatus = archiveStatus === "all" || (archiveStatus === "completed" ? item.status === "completed" : item.status !== "completed");
    return matchesSearch && matchesStatus;
  }), [tournaments.data, archiveSearch, archiveStatus]);

  return (
    <div className="app-shell">
      <aside className="side-rail">
          <Link href="/" className="brand-mark" aria-label="Kickoff home"><span className="ball-mark"><CircleDot size={22} /></span></Link>
          <nav className="rail-nav" aria-label="প্রধান নেভিগেশন">
          <a className="rail-item active" href="#home" aria-label="হোম"><House size={18} /></a>
          <a className="rail-item" href="#stats" aria-label="পরিসংখ্যান"><BarChart3 size={18} /></a>
          <a className="rail-item" href="#archive" aria-label="আর্কাইভ"><Trophy size={18} /></a>
        </nav>
        <div className="rail-bottom"><span className="avatar-mini">F</span></div>
      </aside>

      <main className="main-canvas" id="home">
        <header className="topbar">
          <div className="wordmark"><span className="wordmark-ball"><CircleDot size={19} /></span><span>KICKOFF<span className="wordmark-dot">.</span></span><span className="wordmark-tag">FRIENDS LEAGUE</span></div>
          <div className="topbar-right"><span className="live-dot" /> <span className="shared-label">শেয়ার্ড আর্কাইভ</span><button className="avatar-button" title="বন্ধুদের টুর্নামেন্ট">F</button></div>
        </header>

        <div className="page-content">
          <section className="hero-panel">
            <div className="hero-copy">
              <div className="eyebrow"><span className="eyebrow-line" /> MATCHDAY STARTS HERE</div>
              <h1>মাঠ প্রস্তুত?<br /><span>খেলা হোক।</span></h1>
              <p>বন্ধুদের FIFA রাতের ফিক্সচার, স্কোর আর গল্প—সব এক জায়গায়।</p>
              <button className="button button-lime hero-cta" onClick={() => setCreateOpen(true)}><Plus size={18} /> নতুন টুর্নামেন্ট <ArrowRight size={16} /></button>
            </div>
            <div className="hero-field" aria-hidden="true">
              <div className="field-half-line" /><div className="field-circle" /><div className="field-dot" />
              <div className="field-corner field-corner-one" /><div className="field-corner field-corner-two" />
              <div className="hero-stamp"><span>FIFA</span><strong>FRIENDS<br />CUP</strong><small>EST. EVERY MATCHDAY</small></div>
              <div className="hero-bottom-note"><span>THE NEXT LEGEND</span><ArrowDownRight size={14} /></div>
            </div>
            <div className="hero-meta"><span>01 / YOUR TOURNAMENT HUB</span><span>PLAY · TRACK · REMEMBER</span></div>
          </section>

          <section className="app-download-banner" aria-label="Android app ডাউনলোড">
            <div className="app-download-icon"><Smartphone size={24} aria-hidden="true" /></div>
            <div className="app-download-copy">
              <div className="app-download-kicker"><span className="app-download-pulse" /> ANDROID APP · BETA</div>
              <h2>Kickoff এখন তোমার ফোনে!</h2>
              <p>বন্ধুদের টুর্নামেন্ট, স্কোর আর আর্কাইভ—সব হাতের কাছে।</p>
            </div>
            <div className="app-download-actions">
              <a className="button button-green app-download-button" href={ANDROID_APP_DOWNLOAD_URL} aria-label="Kickoff Android Beta APK ডাউনলোড">
                <Download size={17} aria-hidden="true" />
                <span><strong>Android app ডাউনলোড</strong><small>APK ফাইল · সরাসরি ইনস্টল</small></span>
                <ArrowRight size={16} aria-hidden="true" />
              </a>
              <span className="app-download-note">Beta/Test build · Play Store-এ নেই</span>
            </div>
          </section>

          <section className="stats-row" aria-label="টুর্নামেন্ট সারাংশ">
            <div className="stat-card"><div className="stat-icon"><Trophy size={17} /></div><div><span className="stat-label">মোট টুর্নামেন্ট</span><strong>{tournaments.isLoading ? "—" : String(tournaments.data?.length ?? 0).padStart(2, "0")}</strong></div><span className="stat-foot">সব স্মৃতি একসাথে</span></div>
            <div className="stat-card"><div className="stat-icon stat-icon-live"><span className="live-dot" /></div><div><span className="stat-label">চলমান টুর্নামেন্ট</span><strong>{tournaments.isLoading ? "—" : String(activeCount).padStart(2, "0")}</strong></div><span className="stat-foot">ACTIVE TOURNAMENTS</span></div>
            <div className="stat-card"><div className="stat-icon"><Users size={17} /></div><div><span className="stat-label">দল খেলেছে</span><strong>{tournaments.isLoading ? "—" : String(teamTotal).padStart(2, "0")}</strong></div><span className="stat-foot">সব টুর্নামেন্ট মিলিয়ে</span></div>
          </section>

          <section className="home-danger-section" aria-labelledby="home-danger-title">
            <div className="section-heading"><div><div className="eyebrow dark-eyebrow"><span className="eyebrow-line" /> LIVE FORM DETECTOR</div><h2 id="home-danger-title"><Sparkles size={22} /> এখনকার সবচেয়ে ভয়ংকর দল</h2><p>সাম্প্রতিক tournament-এর score, জয়, গোল ও win streak দেখে ranking নিজে update হয়।</p></div><span className="danger-pulse"><span className="live-dot" /> AUTO</span></div>
            {tournaments.isLoading ? <div className="loading-panel"><span className="spinner" /> current form হিসাব করা হচ্ছে…</div> : dangerousTeams.length === 0 || !dangerousTeams.some((team) => team.matches > 0) ? <div className="empty-panel danger-empty-home"><Shield size={20} /><div><strong>এখনও form data নেই</strong><span>কোনো tournament-এর match score সেভ হলে Dangerous Team ranking এখানে দেখা যাবে।</span></div></div> : <div className="home-danger-grid">{dangerousTeams.map((team, index) => <HomeDangerRow key={team.teamId + team.teamName} team={team} rank={index + 1} />)}</div>}
          </section>

          <section className="archive-section statistics-section" id="stats">
            <div className="section-heading">
              <div><div className="eyebrow dark-eyebrow"><span className="eyebrow-line" /> ALL-TIME RECORDS</div><h2><BarChart3 size={22} /> পরিসংখ্যান</h2><p>আর্কাইভে থাকা পুরোনো ও নতুন ম্যাচ থেকেই হিসাব। পেনাল্টি শুটআউটের গোল বাদ।</p></div>
            </div>
            <ArchiveStatistics stats={archiveStats} loading={tournaments.isLoading} />
          </section>

          <section className="archive-section" id="archive">
            <div className="section-heading">
              <div><div className="eyebrow dark-eyebrow"><span className="eyebrow-line" /> THE ARCHIVE</div><h2>তোমাদের টুর্নামেন্ট</h2><p>প্রতিটি ম্যাচ, প্রতিটি স্মৃতি—এখানে থেকে যাবে।</p></div>
              <div className="archive-heading-actions"><button className={`button ${archiveView === "trash" ? "button-green" : "button-outline"}`} onClick={() => setArchiveView(archiveView === "trash" ? "active" : "trash")}><Trash2 size={16} /> {archiveView === "trash" ? "আর্কাইভে ফিরো" : "Trash"}</button><button className="button button-outline" onClick={() => setCreateOpen(true)}><Plus size={17} /> টুর্নামেন্ট বানাও</button></div>
            </div>

            {archiveView === "active" && <>
              <div className="archive-toolbar"><label className="archive-search"><Search size={17} /><input value={archiveSearch} onChange={(event) => setArchiveSearch(event.target.value)} placeholder="টুর্নামেন্ট বা দলের নাম খুঁজো" /></label><select className="archive-filter" value={archiveStatus} onChange={(event) => setArchiveStatus(event.target.value as typeof archiveStatus)} aria-label="টুর্নামেন্টের অবস্থা"><option value="all">সব টুর্নামেন্ট</option><option value="active">চলমান</option><option value="completed">শেষ হয়েছে</option></select></div>
              {tournaments.isLoading && <div className="loading-panel"><span className="spinner" /> আর্কাইভ খোলা হচ্ছে…</div>}
              {tournaments.isError && <div className="empty-panel error-panel"><CircleHelp size={22} /><div><strong>আর্কাইভ লোড হয়নি</strong><span>ইন্টারনেট সংযোগ দেখে আবার চেষ্টা করো।</span></div><button className="text-button" onClick={() => tournaments.refetch()}>আবার চেষ্টা</button></div>}
              {tournaments.isSuccess && tournaments.data.length === 0 && <div className="empty-panel"><div className="empty-ball"><CircleDot size={24} /></div><div><strong>প্রথম ম্যাচের গল্পটা শুরু করো</strong><span>একটা নতুন টুর্নামেন্ট তৈরি করলেই তোমাদের আর্কাইভ তৈরি হবে।</span></div><button className="button button-lime" onClick={() => setCreateOpen(true)}><Plus size={16} /> প্রথম টুর্নামেন্ট</button></div>}
              {tournaments.isSuccess && tournaments.data.length > 0 && filteredTournaments.length === 0 && <div className="empty-panel">এই search/filter-এ কোনো tournament পাওয়া যায়নি।</div>}
              {!!filteredTournaments.length && <div className="tournament-grid">
              {filteredTournaments.map((item, index) => <Link className="tournament-card" href={`/t/${item.id}`} key={item.id}>
                <div className={`card-top-stripe stripe-${index % 4}`} />
                <div className="card-kicker"><span className="card-index">CUP / {String(index + 1).padStart(2, "0")}</span><span className={`status-pill ${item.status === "completed" ? "status-complete" : ""}`}><i />{item.status === "completed" ? "শেষ হয়েছে" : "চলছে"}</span></div>
                <h3>{item.name}</h3>
                <div className="card-format"><CircleDot className="format-ball" size={15} />{formatName(item.state.format)}</div>
                <div className="team-chip-row">{item.state.teams.slice(0, 4).map((team) => <span className="team-chip" key={team.id}><TeamBadge teamName={team.name} size="xs" /><span>{team.name}</span></span>)}{item.state.teams.length > 4 && <span className="team-chip more-chip">+{item.state.teams.length - 4}</span>}</div>
                <div className="card-footer"><span><CalendarDays size={14} /> {friendlyDate(item.createdAt)}</span><span><Users size={14} /> {item.state.teams.length} দল</span><span className="card-arrow"><ArrowRight size={17} /></span></div>
              </Link>)}
              </div>}
            </>}

            {archiveView === "trash" && <div className="trash-list">
              {trash.isLoading && <div className="loading-panel"><span className="spinner" /> Trash খোলা হচ্ছে…</div>}
              {trash.isError && <div className="empty-panel error-panel"><CircleHelp size={22} /><div><strong>Trash লোড হয়নি</strong></div><button className="text-button" onClick={() => trash.refetch()}>আবার চেষ্টা</button></div>}
              {trash.isSuccess && trash.data.length === 0 && <div className="empty-panel"><Trash2 size={22} /><div><strong>Trash খালি</strong><span>মুছে রাখা tournament এখানে দেখা যাবে; Restore করলে আগের data-সহ ফিরবে।</span></div></div>}
              {trash.data?.map((item) => <div className="trash-item" key={item.id}><div><strong>{item.name}</strong><span>{item.state.teams.length} দল · {friendlyDate(item.createdAt)}</span></div><button className="button button-outline" disabled={restore.isPending} onClick={() => restore.mutate({ id: item.id })}><RotateCcw size={15} /> ফিরিয়ে আনো</button></div>)}
            </div>}
          </section>
          <footer className="page-footer"><span>MADE FOR FRIENDS. BUILT FOR MATCHDAY.</span><span><CircleDot className="footer-ball" size={13} /> KEEP THE SCORE, KEEP THE STORY.</span><span className="crest-credit">Club crests: <a href="https://football-logos.cc/" target="_blank" rel="noopener noreferrer">football-logos.cc</a> · unofficial fan project</span></footer>
        </div>
      </main>

      {createOpen && <CreateTournamentModal onClose={() => setCreateOpen(false)} onCreated={(id) => { setCreateOpen(false); window.location.href = `/t/${id}`; }} />}
    </div>
  );
}

function ArchiveStatistics({ stats, loading }: { stats: ArchiveTeamStats[]; loading: boolean }) {
  if (loading) return <div className="loading-panel"><span className="spinner" /> পুরোনো ম্যাচের হিসাব করা হচ্ছে…</div>;
  if (stats.length === 0) return <div className="empty-panel"><BarChart3 size={22} /><div><strong>এখনও কোনো match statistic নেই</strong><span>স্কোর সেভ হলেই champion ও গোলের হিসাব এখানে জমবে।</span></div></div>;

  const champions = [...stats].filter((team) => team.championships > 0).sort((a, b) => b.championships - a.championships || b.goalsFor - a.goalsFor).slice(0, 8);
  const scorers = [...stats].filter((team) => team.played > 0).sort((a, b) => b.goalsFor - a.goalsFor || b.wins - a.wins || a.teamName.localeCompare(b.teamName)).slice(0, 8);
  const average = (goals: number, played: number) => played ? (goals / played).toLocaleString("bn-BD", { maximumFractionDigits: 1 }) : "০";

  return <div className="stats-tables-grid">
    <section className="standings-card stats-table-card"><div className="standings-heading"><div><div className="eyebrow dark-eyebrow"><span className="eyebrow-line" /> MOST TITLES</div><h3>চ্যাম্পিয়ন leaderboard</h3></div><Trophy size={19} /></div>
      {champions.length === 0 ? <p className="stats-note">এখনো champion নির্ধারিত হয়নি।</p> : <div className="table-scroll"><table className="standings-table"><thead><tr><th>#</th><th>দল</th><th>Champion</th><th>খেলেছে</th><th>জয়</th></tr></thead><tbody>{champions.map((team, index) => <tr key={team.teamName}><td>{String(index + 1).padStart(2, "0")}</td><td className="table-team"><TeamBadge teamName={team.teamName} size="sm" /><strong>{team.teamName}</strong></td><td><strong>{team.championships}</strong></td><td>{team.appearances}</td><td>{team.wins}</td></tr>)}</tbody></table></div>}
    </section>
    <section className="standings-card stats-table-card"><div className="standings-heading"><div><div className="eyebrow dark-eyebrow"><span className="eyebrow-line" /> TOP SCORERS</div><h3>মোট গোল</h3></div><BarChart3 size={19} /></div>
      {scorers.length === 0 ? <p className="stats-note">স্কোর সেভ হলে দলগুলোর গোল এখানে দেখাবে।</p> : <div className="table-scroll"><table className="standings-table"><thead><tr><th>#</th><th>দল</th><th>গোল</th><th>হজম</th><th>ম্যাচ</th><th>গড়</th></tr></thead><tbody>{scorers.map((team, index) => <tr key={team.teamName}><td>{String(index + 1).padStart(2, "0")}</td><td className="table-team"><TeamBadge teamName={team.teamName} size="sm" /><strong>{team.teamName}</strong></td><td><strong>{team.goalsFor}</strong></td><td>{team.goalsAgainst}</td><td>{team.played}</td><td>{average(team.goalsFor, team.played)}</td></tr>)}</tbody></table></div>}
    </section>
  </div>;
}

function HomeDangerRow({ team, rank }: { team: DangerousTeamInsight; rank: number }) {
  const levelLabel = team.level === "very-dangerous" ? "VERY DANGEROUS" : team.level === "dangerous" ? "DANGEROUS" : team.level === "in-form" ? "IN FORM" : "BUILDING FORM";
  return <div className="home-danger-row"><span className="home-danger-rank">{String(rank).padStart(2, "0")}</span><span className="danger-crest">{team.teamName.slice(0, 1)}</span><div className="danger-team-copy"><div className="danger-team-title"><strong>{team.teamName}</strong><span className={`danger-level danger-${team.level}`}>{levelLabel}</span></div><span className="danger-reasons">{team.reasons.join(" · ")}</span><div className="danger-bar"><i style={{ width: `${team.score}%` }} /></div></div><div className="danger-score"><strong>{team.score}</strong><span>/ 100</span></div></div>;
}

function CreateTournamentModal({ onClose, onCreated }: { onClose: () => void; onCreated: (id: string) => void }) {
  const [name, setName] = useState(() => `FIFA Tournament · ${new Intl.DateTimeFormat("en-GB", { day: "2-digit", month: "short", year: "numeric" }).format(new Date())}`);
  const [teamCount, setTeamCount] = useState(4);
  const [names, setNames] = useState(["", "", "", ""]);
  const [formatType, setFormatType] = useState<TournamentFormat["type"] | null>(null);
  const [progressionType, setProgressionType] = useState<LeagueProgression["type"] | null>(null);
  const [qualifierCount, setQualifierCount] = useState(4);
  const [groupCount, setGroupCount] = useState(2);
  const [qualifiersPerGroup, setQualifiersPerGroup] = useState(2);
  const [formError, setFormError] = useState("");
  const create = trpc.tournament.create.useMutation({
    onSuccess: (record) => {
      if (!record) return;
      toast.success("টুর্নামেন্ট আর্কাইভে সেভ হয়েছে");
      onCreated(record.id);
    },
    onError: (error) => setFormError(error.message),
  });

  const changeCount = (value: number) => {
    const count = Math.min(32, Math.max(2, value || 2));
    setTeamCount(count);
    setNames((old) => Array.from({ length: count }, (_, index) => old[index] ?? ""));
  };
  const setTeamName = (index: number, value: string) => setNames((old) => old.map((item, i) => i === index ? value : item));
  const selectedFormat = (): TournamentFormat | null => {
    if (!formatType) return null;
    if (formatType === "direct-knockout") return { type: "direct-knockout" };
    if (formatType === "champions-league") return { type: "champions-league" };
    if (formatType === "groups") return { type: "groups", groupCount, qualifiersPerGroup };
    if (progressionType === null) return null;
    const progression: LeagueProgression = progressionType === "custom"
      ? { type: "custom", qualifierCount }
        : progressionType === "none" ? { type: "none" }
        : progressionType === "top-2-final" ? { type: "top-2-final" }
          : { type: "top-4-semifinal" };
    return { type: "league", progression };
  };
  const format = selectedFormat();
  const preview = format ? formatName(format) : "";

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError("");
    const cleanNames = names.slice(0, teamCount).map(canonicalizeTeamName);
    if (!name.trim()) return setFormError("টুর্নামেন্টের একটা নাম দাও।");
    if (cleanNames.some((teamName) => !teamName)) return setFormError("প্রতিটি দলের নাম বেছে নাও বা লিখে দাও।");
    if (new Set(cleanNames.map(teamNameIdentityKey)).size !== cleanNames.length) return setFormError("একই দল বা তার alias একাধিকবার আছে—প্রতিটি দল শুধু একবার নাও।");
    if (!formatType) return setFormError("টুর্নামেন্টের ফরম্যাট বেছে নাও।");
    if (formatType === "league" && progressionType === null) return setFormError("লিগের পরে কী হবে, সেটি বেছে নাও।");
    if (formatType === "league" && progressionType === "top-4-semifinal" && teamCount < 4) return setFormError("শীর্ষ ৪ সেমিফাইনালের জন্য অন্তত ৪টি দল লাগবে।");
    if (formatType === "league" && progressionType === "custom" && (qualifierCount < 2 || qualifierCount > teamCount)) return setFormError("কোয়ালিফাই করা দলের সংখ্যা ২ থেকে মোট দলের সংখ্যার মধ্যে রাখো।");
    if (formatType === "champions-league" && teamCount < 4) return setFormError("চ্যাম্পিয়নস লিগে সেমিফাইনালের জন্য অন্তত ৪টি দল লাগবে।");
    if (formatType === "groups" && groupCount > Math.floor(teamCount / 2)) return setFormError("গ্রুপ পর্বে প্রতিটি গ্রুপে কমপক্ষে ২টি দল দরকার। দলের সংখ্যা বাড়াও বা অন্য ফরম্যাট বেছে নাও।");
    if (formatType === "groups" && qualifiersPerGroup > Math.floor(teamCount / groupCount)) return setFormError("প্রতি গ্রুপে যতটি দল আছে, তার চেয়ে বেশি দল কোয়ালিফাই করতে পারবে না।");
    const formatToCreate = selectedFormat();
    if (!formatToCreate) return setFormError("ফরম্যাটের প্রয়োজনীয় নিয়মগুলো বেছে নাও।");
    create.mutate({
      name: name.trim(),
      teams: cleanNames.map((teamName, index) => ({ id: `team-${index + 1}`, name: teamName })),
      format: formatToCreate,
    });
  };

  return <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
    <section className="create-modal" role="dialog" aria-modal="true" aria-labelledby="create-title">
      <div className="modal-top"><div><div className="eyebrow dark-eyebrow"><span className="eyebrow-line" /> NEW MATCHDAY</div><h2 id="create-title">নতুন টুর্নামেন্ট</h2><p>তোমাদের নিয়মে সাজাও—ফরম্যাট তোমরাই ঠিক করবে।</p></div><button className="icon-button" onClick={onClose} aria-label="বন্ধ করো"><X size={20} /></button></div>
      <form onSubmit={submit} className="setup-form">
        <label className="field-label">টুর্নামেন্টের নাম<input className="text-input" value={name} onChange={(event) => setName(event.target.value)} maxLength={120} placeholder="যেমন: FIFA Tournament · 17 Dec 2026" autoFocus /><span className="field-hint">আজকের তারিখ দিয়ে নাম তৈরি হয়েছে—প্রয়োজনে বদলে নিতে পারো।</span></label>
        <div className="field-row align-end"><label className="field-label team-count-field">কয়টি টিম খেলবে?<div className="stepper"><button type="button" onClick={() => changeCount(teamCount - 1)} aria-label="দলের সংখ্যা কমাও">−</button><input type="number" value={teamCount} min={2} max={32} onChange={(event) => changeCount(Number(event.target.value))} /><button type="button" onClick={() => changeCount(teamCount + 1)} aria-label="দলের সংখ্যা বাড়াও">+</button></div></label><span className="helper-copy">২ থেকে ৩২টি দল</span></div>
        <div className="team-input-heading"><span className="field-label">টিম সিলেক্ট করো বা নাম লেখো</span><span>{teamCount} টি নাম লাগবে</span></div>
        <datalist id="club-suggestions">{clubOptions.map((club) => <option value={club} key={club} />)}</datalist>
        <div className="team-input-grid">{Array.from({ length: teamCount }, (_, index) => <label className="team-input-row" key={index}><span>{String(index + 1).padStart(2, "0")}</span><input list="club-suggestions" value={names[index] ?? ""} onChange={(event) => setTeamName(index, event.target.value)} placeholder={`টিম ${index + 1} বেছে নাও / লিখো`} aria-label={`টিম ${index + 1}`} /></label>)}</div>

        <div className="field-label format-label">টুর্নামেন্টের ফরম্যাট বেছে নাও</div>
        <div className="format-choice-grid">
          <button type="button" className={`format-choice ${formatType === "league" ? "selected" : ""}`} onClick={() => setFormatType("league")}><span className="choice-check">{formatType === "league" && <Check size={13} />}</span><span className="choice-icon">01</span><strong>একক লিগ</strong><small>সবাই সবার বিপক্ষে খেলবে</small></button>
          <button type="button" className={`format-choice ${formatType === "champions-league" ? "selected" : ""}`} onClick={() => setFormatType("champions-league")}><span className="choice-check">{formatType === "champions-league" && <Check size={13} />}</span><span className="choice-icon">02</span><strong>চ্যাম্পিয়নস লিগ</strong><small>হোম/অ্যাওয়ে · টপ ৪ · সেমি ও ফাইনাল</small></button>
          <button type="button" className={`format-choice ${formatType === "groups" ? "selected" : ""}`} onClick={() => setFormatType("groups")}><span className="choice-check">{formatType === "groups" && <Check size={13} />}</span><span className="choice-icon">03</span><strong>গ্রুপ + নকআউট</strong><small>{teamCount < 4 ? "গ্রুপে অন্তত ৪টি দল লাগবে" : "গ্রুপ পর্ব শেষে বাছাই"}</small></button>
          <button type="button" className={`format-choice ${formatType === "direct-knockout" ? "selected" : ""}`} onClick={() => setFormatType("direct-knockout")}><span className="choice-check">{formatType === "direct-knockout" && <Check size={13} />}</span><span className="choice-icon">04</span><strong>সরাসরি নকআউট</strong><small>হারলেই বিদায়</small></button>
        </div>

        {formatType === "league" && <div className="format-options"><label className="field-label">লিগের পরে কী হবে?<select className="select-input" value={progressionType ?? ""} onChange={(event) => setProgressionType(event.target.value ? event.target.value as LeagueProgression["type"] : null)}><option value="">পরের ধাপ বেছে নাও</option><option value="none">পয়েন্ট টেবিলের ১ম দল champion — Premier League style</option><option value="top-2-final">শীর্ষ ২ দল ফাইনাল</option><option value="top-4-semifinal">শীর্ষ ৪ দল সেমিফাইনাল</option><option value="custom">নিজে ঠিক করব — শীর্ষ N দল</option></select></label>{progressionType === "custom" && <label className="field-label compact-label">কয় দল নকআউটে উঠবে?<input className="text-input small-number" type="number" value={qualifierCount} min={2} max={teamCount} onChange={(event) => setQualifierCount(Number(event.target.value))} /></label>}</div>}
        {formatType === "groups" && <div className="format-options two-options"><label className="field-label">কয়টি গ্রুপ?<input className="text-input small-number" type="number" value={groupCount} min={2} max={Math.min(16, Math.floor(teamCount / 2))} onChange={(event) => setGroupCount(Number(event.target.value))} /></label><label className="field-label">প্রতি গ্রুপ থেকে কয় দল উঠবে?<input className="text-input small-number" type="number" value={qualifiersPerGroup} min={1} max={Math.floor(teamCount / groupCount)} onChange={(event) => setQualifiersPerGroup(Number(event.target.value))} /></label></div>}
        {format && formatType !== "direct-knockout" && <div className="format-preview"><Sparkles size={15} /><span>তোমাদের বেছে নেওয়া সেটিং:</span><strong>{preview}</strong></div>}
        {formError && <div className="form-error">{formError}</div>}
        <div className="modal-actions"><span><Clock3 size={15} /> তৈরি হলেই আর্কাইভে সেভ হবে</span><button className="button button-green" type="submit" disabled={create.isPending}>{create.isPending ? <><span className="spinner light-spinner" /> সেভ হচ্ছে…</> : <>ফিক্সচার তৈরি করো <ArrowRight size={16} /></>}</button></div>
      </form>
    </section>
  </div>;
}
