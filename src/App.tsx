import React, { useMemo, useState, useEffect } from 'react';
import {
  Play,
  Bookmark,
  Search,
  Tv,
  Calendar,
} from 'lucide-react';
import { MATCHES, STANDINGS } from './data/matches';
import { FootballMatch, LeagueId } from './types/football';
import { Header } from './components/Header';
import { HdBroadcastPlayer } from './components/HdBroadcastPlayer';
import { MatchCenterPanel } from './components/MatchCenterPanel';
import { MultiViewModal } from './components/MultiViewModal';
import { ClubCrest } from './components/ClubCrest';

const LEAGUE_TABS: { id: LeagueId; label: string }[] = [
  { id: 'all', label: 'All Leagues' },
  { id: 'ucl', label: 'Champions League' },
  { id: 'epl', label: 'Premier League' },
  { id: 'laliga', label: 'La Liga' },
  { id: 'seriea', label: 'Serie A' },
];

const STANDING_LEAGUES: { id: Exclude<LeagueId, 'all'>; label: string }[] = [
  { id: 'ucl', label: 'Champions League' },
  { id: 'epl', label: 'Premier League' },
  { id: 'laliga', label: 'La Liga' },
  { id: 'seriea', label: 'Serie A' },
];

interface HighlightReel {
  id: string;
  matchId: string;
  title: string;
  subtitle: string;
  duration: string;
  resolution: string;
  image: string;
  alt: string;
}

const HIGHLIGHTS: HighlightReel[] = [
  {
    id: 'hl-1',
    matchId: 'ucl-rma-mci',
    title: 'Six-Goal Thriller Under the Bernabéu Roof',
    subtitle: 'Real Madrid 3 - 3 Man City · Extended Cut',
    duration: '14:20',
    resolution: '4K UHD',
    image: '/src/assets/images/match_ucl_night_1797585951395.jpg',
    alt: 'Goalkeeper making a diving save under stadium floodlights in heavy evening rain',
  },
  {
    id: 'hl-2',
    matchId: 'ucl-ars-bay',
    title: 'North London Quarter-Final Intensity',
    subtitle: 'Arsenal 2 - 2 Bayern Munich · All Angles',
    duration: '11:45',
    resolution: '4K UHD',
    image: '/src/assets/images/hero_stadium_night_1797585950279.jpg',
    alt: 'Wide broadcast view of a packed European football stadium illuminated at night',
  },
  {
    id: 'hl-3',
    matchId: 'epl-liv-che',
    title: 'Anfield Floodlight Comeback & Clinical Finishes',
    subtitle: 'Liverpool 2 - 1 Chelsea · Tactical Cam',
    duration: '09:50',
    resolution: '1080p60 HDR',
    image: '/src/assets/images/match_derby_climax_1797585950333.jpg',
    alt: 'Striker striking a powerful volley on a floodlit pitch in front of roaring fans',
  },
  {
    id: 'hl-4',
    matchId: 'ucl-psg-bvb',
    title: 'Parc des Princes Full 90-Minute Replay',
    subtitle: 'Paris SG 2 - 1 Dortmund · Full Broadcast',
    duration: '90:00',
    resolution: '4K UHD',
    image: '/src/assets/images/match_tactical_view_1797585951162.jpg',
    alt: 'Elevated spidercam broadcast perspective of a floodlit football pitch',
  },
];

export default function App() {
  const [selectedMatchId, setSelectedMatchId] = useState<string>(MATCHES[0].id);
  const [leagueFilter, setLeagueFilter] = useState<LeagueId>('all');
  const [standingsLeague, setStandingsLeague] = useState<Exclude<LeagueId, 'all'>>('ucl');
  const [searchQuery, setSearchQuery] = useState('');
  const [showSavedOnly, setShowSavedOnly] = useState(false);
  const [isMultiViewOpen, setIsMultiViewOpen] = useState(false);
  const [brokenImages, setBrokenImages] = useState<Record<string, boolean>>({});

  const [savedIds, setSavedIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem('matchday_saved_ids');
      return raw ? (JSON.parse(raw) as string[]) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem('matchday_saved_ids', JSON.stringify(savedIds));
    } catch {
      // ignore storage errors
    }
  }, [savedIds]);

  const activeMatch: FootballMatch = useMemo(
    () => MATCHES.find((m) => m.id === selectedMatchId) || MATCHES[0],
    [selectedMatchId]
  );

  const liveMatches = useMemo(
    () => MATCHES.filter((m) => m.status === 'live'),
    []
  );

  const filteredMatches = useMemo(() => {
    return MATCHES.filter((m) => {
      if (leagueFilter !== 'all' && m.league !== leagueFilter) return false;
      if (showSavedOnly && !savedIds.includes(m.id)) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const hay = `${m.home.name} ${m.away.name} ${m.leagueName} ${m.stadium}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [leagueFilter, searchQuery, showSavedOnly, savedIds]);

  const filteredStandings = useMemo(
    () => STANDINGS.filter((row) => row.league === standingsLeague),
    [standingsLeague]
  );

  const toggleSaved = (id: string) => {
    setSavedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const watchMatch = (id: string) => {
    setSelectedMatchId(id);
    const el = document.getElementById('theater');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  return (
    <div className="min-h-screen bg-[#07090D] text-slate-100 flex flex-col">
      <Header onOpenMultiView={() => setIsMultiViewOpen(true)} />

      <main className="flex-1">
        {/* Section 1: Live Broadcast Theater */}
        <section id="theater" className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-10">
          {/* Active Match Title Bar */}
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-4">
            <div>
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400 mb-1.5">
                {activeMatch.status === 'live' && (
                  <>
                    <span className="inline-flex items-center gap-1.5 font-semibold text-rose-400">
                      <span className="w-1.5 h-1.5 rounded-full bg-rose-500 animate-pulse" />
                      LIVE
                    </span>
                    <span aria-hidden="true">·</span>
                  </>
                )}
                <span>{activeMatch.leagueName}</span>
                <span aria-hidden="true">·</span>
                <span>{activeMatch.stage}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono-tabular text-emerald-400">
                  {activeMatch.resolutionLabel}
                </span>
              </div>
              <h1 className="font-display text-3xl sm:text-4xl lg:text-[42px] font-bold tracking-tight text-white leading-none">
                {activeMatch.home.name} vs {activeMatch.away.name}
              </h1>
            </div>

            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => toggleSaved(activeMatch.id)}
                className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
                  savedIds.includes(activeMatch.id)
                    ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                    : 'bg-[#0D1118] border-slate-800 text-slate-200 hover:border-slate-700'
                }`}
              >
                <Bookmark className="w-3.5 h-3.5" />
                <span>{savedIds.includes(activeMatch.id) ? 'Saved to Watchlist' : 'Save Match'}</span>
              </button>
            </div>
          </div>

          {/* 12-Col Broadcast Viewport + Match Center */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
            <div className="lg:col-span-8 flex flex-col gap-4">
              <HdBroadcastPlayer
                match={activeMatch}
                onOpenMultiView={() => setIsMultiViewOpen(true)}
              />

              {/* Broadcast Feed Metadata & Quick Live Channel Switcher */}
              <div className="bg-[#0D1118] border border-slate-800/80 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1 min-w-0">
                  <div className="flex items-center gap-2 text-xs text-slate-400">
                    <Tv className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                    <span className="truncate">{activeMatch.commentaryFeed}</span>
                  </div>
                  <p className="text-xs text-slate-500 truncate">
                    {activeMatch.stadium} · Attendance {activeMatch.attendance}
                  </p>
                </div>

                {/* Live Feed Channel Switcher */}
                <div className="flex items-center gap-2 overflow-x-auto pb-1 sm:pb-0">
                  {liveMatches.map((lm) => {
                    const isActive = lm.id === activeMatch.id;
                    return (
                      <button
                        key={lm.id}
                        type="button"
                        onClick={() => setSelectedMatchId(lm.id)}
                        className={`px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors whitespace-nowrap shrink-0 flex items-center gap-2 ${
                          isActive
                            ? 'bg-emerald-500/15 border-emerald-500/60 text-white'
                            : 'bg-[#07090D] border-slate-800 text-slate-400 hover:text-white hover:border-slate-700'
                        }`}
                      >
                        <span className="font-display font-bold tracking-wide">
                          {lm.home.shortName} {lm.homeScore}-{lm.awayScore} {lm.away.shortName}
                        </span>
                        <span className="font-mono-tabular text-[11px] text-emerald-400">
                          {lm.minute}&apos;
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="lg:col-span-4">
              <MatchCenterPanel match={activeMatch} />
            </div>
          </div>
        </section>

        {/* Section 2: Live Streams & Upcoming Broadcasts */}
        <section
          id="matches"
          className="border-t border-slate-800/70 py-12 max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8"
        >
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 mb-6">
            <div>
              <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-white">
                Live Streams &amp; Matchday Schedule
              </h2>
              <p className="text-sm text-slate-400 mt-1">
                Select any fixture to launch its multi-angle HD broadcast feed.
              </p>
            </div>

            {/* Filter & Search Bar */}
            <div className="flex flex-wrap items-center gap-3">
              <div className="relative">
                <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search club or stadium..."
                  aria-label="Search matches"
                  className="pl-9 pr-3 py-2 text-xs bg-[#0D1118] border border-slate-800 rounded-lg text-white placeholder:text-slate-500 focus:outline-none focus:border-emerald-500 w-52"
                />
              </div>

              <button
                type="button"
                onClick={() => setShowSavedOnly((s) => !s)}
                className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
                  showSavedOnly
                    ? 'bg-emerald-500 text-slate-950 border-emerald-500'
                    : 'bg-[#0D1118] border-slate-800 text-slate-300 hover:border-slate-700'
                }`}
              >
                <Bookmark className="w-3.5 h-3.5" />
                <span>Saved ({savedIds.length})</span>
              </button>
            </div>
          </div>

          {/* Interactive League Filter Tabs */}
          <div className="flex items-center gap-1.5 p-1 bg-[#0D1118] border border-slate-800/80 rounded-lg overflow-x-auto mb-6 w-fit max-w-full">
            {LEAGUE_TABS.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setLeagueFilter(tab.id)}
                className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  leagueFilter === tab.id
                    ? 'bg-emerald-500 text-slate-950 font-semibold'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Matches Grid */}
          {filteredMatches.length === 0 ? (
            <div className="bg-[#0D1118] border border-slate-800/80 rounded-xl p-10 text-center">
              <Calendar className="w-8 h-8 text-slate-500 mx-auto mb-3" />
              <p className="text-sm font-medium text-white">No fixtures match your current filter</p>
              <p className="text-xs text-slate-400 mt-1 mb-4">
                Clear the search or switch back to all leagues to view today&apos;s broadcasts.
              </p>
              <button
                type="button"
                onClick={() => {
                  setLeagueFilter('all');
                  setSearchQuery('');
                  setShowSavedOnly(false);
                }}
                className="px-4 py-2 text-xs font-semibold bg-emerald-500 text-slate-950 rounded-lg hover:bg-emerald-400 transition-colors"
              >
                Reset Filters
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {filteredMatches.map((m) => {
                const isSelected = m.id === activeMatch.id;
                const isSaved = savedIds.includes(m.id);
                const imgBroken = brokenImages[m.id];

                return (
                  <article
                    key={m.id}
                    className={`bg-[#0D1118] border rounded-xl overflow-hidden transition-colors flex flex-col ${
                      isSelected ? 'border-emerald-500/70' : 'border-slate-800/80 hover:border-slate-700'
                    }`}
                  >
                    {/* Thumbnail with measured scrim */}
                    <div
                      onClick={() => watchMatch(m.id)}
                      className="relative aspect-video bg-slate-900 overflow-hidden cursor-pointer group"
                    >
                      {!imgBroken ? (
                        <img
                          src={m.thumbnail}
                          alt={`${m.home.name} vs ${m.away.name} stadium broadcast`}
                          referrerPolicy="no-referrer"
                          onError={() =>
                            setBrokenImages((prev) => ({ ...prev, [m.id]: true }))
                          }
                          className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                        />
                      ) : (
                        <div className="w-full h-full bg-gradient-to-br from-emerald-950 via-slate-900 to-slate-950 flex items-center justify-center">
                          <Tv className="w-8 h-8 text-emerald-500/60" />
                        </div>
                      )}
                      <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/25 to-transparent" />

                      <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between gap-2">
                        <span className="text-xs font-medium text-slate-200 truncate">
                          {m.status === 'live' ? (
                            <span className="text-rose-400 font-semibold">
                              LIVE · {m.minute}&apos;
                            </span>
                          ) : (
                            m.kickoffLabel
                          )}
                        </span>
                        <span className="font-mono-tabular text-[11px] text-emerald-400 whitespace-nowrap">
                          {m.resolutionLabel}
                        </span>
                      </div>
                    </div>

                    {/* Card Body */}
                    <div className="p-4 flex-1 flex flex-col justify-between gap-4">
                      <div>
                        <p className="text-xs text-slate-400 mb-3 truncate">
                          {m.leagueName} · {m.stage}
                        </p>

                        <div className="space-y-2.5">
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2.5 min-w-0">
                              <ClubCrest
                                shortName={m.home.shortName}
                                primaryColor={m.home.primaryColor}
                                secondaryColor={m.home.secondaryColor}
                                size="sm"
                              />
                              <span className="text-sm font-semibold text-white truncate">
                                {m.home.name}
                              </span>
                            </div>
                            <span className="font-mono-tabular text-base font-bold text-white">
                              {m.status === 'upcoming' ? '-' : m.homeScore}
                            </span>
                          </div>

                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2.5 min-w-0">
                              <ClubCrest
                                shortName={m.away.shortName}
                                primaryColor={m.away.primaryColor}
                                secondaryColor={m.away.secondaryColor}
                                size="sm"
                              />
                              <span className="text-sm font-semibold text-white truncate">
                                {m.away.name}
                              </span>
                            </div>
                            <span className="font-mono-tabular text-base font-bold text-white">
                              {m.status === 'upcoming' ? '-' : m.awayScore}
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="pt-3 border-t border-slate-800/70 flex items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => watchMatch(m.id)}
                          className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                            isSelected
                              ? 'bg-emerald-500/20 text-emerald-300'
                              : 'bg-emerald-500 text-slate-950 hover:bg-emerald-400'
                          }`}
                        >
                          <Play className="w-3.5 h-3.5" />
                          <span>
                            {isSelected
                              ? 'Watching Now'
                              : m.status === 'upcoming'
                              ? 'Open Studio'
                              : m.status === 'replay'
                              ? 'Watch Replay'
                              : 'Watch Live'}
                          </span>
                        </button>

                        <button
                          type="button"
                          onClick={() => toggleSaved(m.id)}
                          aria-label={isSaved ? 'Remove from watchlist' : 'Save to watchlist'}
                          className={`p-2 rounded-lg border transition-colors ${
                            isSaved
                              ? 'border-emerald-500/50 text-emerald-400 bg-emerald-500/10'
                              : 'border-slate-800 text-slate-400 hover:text-white hover:border-slate-700'
                          }`}
                        >
                          <Bookmark className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>

        {/* Section 3: HD Highlights & Full Replays */}
        <section
          id="highlights"
          className="border-t border-slate-800/70 py-12 max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8"
        >
          <div className="mb-6">
            <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-white">
              HD Highlights &amp; Full Match Replays
            </h2>
            <p className="text-sm text-slate-400 mt-1">
              On-demand matchday packages with tactical overhead and goal-line replay angles.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
            {HIGHLIGHTS.map((hl) => {
              const imgBroken = brokenImages[hl.id];
              return (
                <button
                  key={hl.id}
                  type="button"
                  onClick={() => watchMatch(hl.matchId)}
                  className="text-left group bg-[#0D1118] border border-slate-800/80 hover:border-slate-700 rounded-xl overflow-hidden transition-colors flex flex-col"
                >
                  <div className="relative aspect-video w-full bg-slate-900 overflow-hidden">
                    {!imgBroken ? (
                      <img
                        src={hl.image}
                        alt={hl.alt}
                        referrerPolicy="no-referrer"
                        onError={() =>
                          setBrokenImages((prev) => ({ ...prev, [hl.id]: true }))
                        }
                        className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                      />
                    ) : (
                      <div className="w-full h-full bg-gradient-to-br from-slate-800 to-slate-950 flex items-center justify-center">
                        <Play className="w-7 h-7 text-emerald-400" />
                      </div>
                    )}
                    <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/20 to-transparent" />
                    <div className="absolute bottom-2.5 left-3 right-3 flex items-center justify-between text-xs text-slate-200">
                      <span className="font-mono-tabular">{hl.duration}</span>
                      <span className="font-mono-tabular text-emerald-400">{hl.resolution}</span>
                    </div>
                  </div>
                  <div className="p-4">
                    <h3 className="text-sm font-semibold text-white group-hover:text-emerald-400 transition-colors line-clamp-2">
                      {hl.title}
                    </h3>
                    <p className="text-xs text-slate-400 mt-1.5">{hl.subtitle}</p>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Section 4: League Standings */}
        <section
          id="standings"
          className="border-t border-slate-800/70 py-12 max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
            <div>
              <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-white">
                Competition Standings
              </h2>
              <p className="text-sm text-slate-400 mt-1">
                Live table positions and recent five-match form.
              </p>
            </div>

            <div className="flex items-center gap-1 p-1 bg-[#0D1118] border border-slate-800/80 rounded-lg overflow-x-auto w-fit max-w-full">
              {STANDING_LEAGUES.map((lg) => (
                <button
                  key={lg.id}
                  type="button"
                  onClick={() => setStandingsLeague(lg.id)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    standingsLeague === lg.id
                      ? 'bg-emerald-500 text-slate-950 font-semibold'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {lg.label}
                </button>
              ))}
            </div>
          </div>

          <div className="bg-[#0D1118] border border-slate-800/80 rounded-xl overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-800 text-xs text-slate-400">
                  <th className="py-3 px-4 font-medium w-12">#</th>
                  <th className="py-3 px-4 font-medium">Club</th>
                  <th className="py-3 px-3 font-medium text-right">MP</th>
                  <th className="py-3 px-3 font-medium text-right">W</th>
                  <th className="py-3 px-3 font-medium text-right">D</th>
                  <th className="py-3 px-3 font-medium text-right">L</th>
                  <th className="py-3 px-3 font-medium text-right">GD</th>
                  <th className="py-3 px-4 font-medium text-right">PTS</th>
                  <th className="py-3 px-4 font-medium text-right hidden sm:table-cell">Form</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60 text-sm">
                {filteredStandings.map((row) => (
                  <tr
                    key={`${row.league}-${row.clubId}`}
                    className="hover:bg-white/[0.02] transition-colors"
                  >
                    <td className="py-3 px-4 font-mono-tabular text-slate-400">
                      {row.rank}
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-2.5">
                        <ClubCrest
                          shortName={row.shortName}
                          primaryColor={row.primaryColor}
                          secondaryColor={row.secondaryColor}
                          size="sm"
                        />
                        <span className="font-medium text-white whitespace-nowrap">
                          {row.clubName}
                        </span>
                      </div>
                    </td>
                    <td className="py-3 px-3 text-right font-mono-tabular text-slate-300">
                      {row.played}
                    </td>
                    <td className="py-3 px-3 text-right font-mono-tabular text-slate-300">
                      {row.won}
                    </td>
                    <td className="py-3 px-3 text-right font-mono-tabular text-slate-300">
                      {row.drawn}
                    </td>
                    <td className="py-3 px-3 text-right font-mono-tabular text-slate-300">
                      {row.lost}
                    </td>
                    <td className="py-3 px-3 text-right font-mono-tabular text-slate-300">
                      {row.gd > 0 ? `+${row.gd}` : row.gd}
                    </td>
                    <td className="py-3 px-4 text-right font-mono-tabular font-bold text-white">
                      {row.points}
                    </td>
                    <td className="py-3 px-4 text-right hidden sm:table-cell">
                      <span className="inline-flex items-center gap-1 font-mono-tabular text-xs">
                        {row.form.map((res, idx) => (
                          <span
                            key={idx}
                            className={`w-5 h-5 inline-flex items-center justify-center rounded ${
                              res === 'W'
                                ? 'text-emerald-400 bg-emerald-500/10'
                                : res === 'D'
                                ? 'text-slate-300 bg-slate-800'
                                : 'text-rose-400 bg-rose-500/10'
                            }`}
                          >
                            {res}
                          </span>
                        ))}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-800/80 py-6 px-4 sm:px-6 lg:px-8">
        <div className="max-w-[1440px] mx-auto flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500">
          <p>Matchday HD · Multi-Angle Live Football Broadcasts</p>
          <div className="flex items-center gap-5">
            <a href="#theater" className="hover:text-slate-300 transition-colors">
              Live Theater
            </a>
            <a href="#matches" className="hover:text-slate-300 transition-colors">
              Schedule
            </a>
            <a href="#standings" className="hover:text-slate-300 transition-colors">
              Standings
            </a>
          </div>
        </div>
      </footer>

      <MultiViewModal
        matches={MATCHES}
        isOpen={isMultiViewOpen}
        onClose={() => setIsMultiViewOpen(false)}
        onPromoteMatch={(matchId) => setSelectedMatchId(matchId)}
      />
    </div>
  );
}
