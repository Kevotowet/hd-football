import React, { useState } from 'react';
import { FootballMatch } from '../types/football';
import { ClubCrest } from './ClubCrest';

interface MatchCenterPanelProps {
  match: FootballMatch;
}

type TabKey = 'commentary' | 'stats' | 'lineups';

export const MatchCenterPanel: React.FC<MatchCenterPanelProps> = ({ match }) => {
  const [activeTab, setActiveTab] = useState<TabKey>('commentary');
  const [lineupSide, setLineupSide] = useState<'home' | 'away'>('home');

  const activeClub = lineupSide === 'home' ? match.home : match.away;

  const statRows: { label: string; home: string | number; away: string | number; pctHome: number }[] = [
    {
      label: 'Possession',
      home: `${match.stats.possessionHome}%`,
      away: `${100 - match.stats.possessionHome}%`,
      pctHome: match.stats.possessionHome,
    },
    {
      label: 'Expected Goals (xG)',
      home: match.stats.xgHome.toFixed(2),
      away: match.stats.xgAway.toFixed(2),
      pctHome:
        match.stats.xgHome + match.stats.xgAway > 0
          ? (match.stats.xgHome / (match.stats.xgHome + match.stats.xgAway)) * 100
          : 50,
    },
    {
      label: 'Total Shots',
      home: match.stats.shotsHome,
      away: match.stats.shotsAway,
      pctHome:
        match.stats.shotsHome + match.stats.shotsAway > 0
          ? (match.stats.shotsHome / (match.stats.shotsHome + match.stats.shotsAway)) * 100
          : 50,
    },
    {
      label: 'Shots on Target',
      home: match.stats.onTargetHome,
      away: match.stats.onTargetAway,
      pctHome:
        match.stats.onTargetHome + match.stats.onTargetAway > 0
          ? (match.stats.onTargetHome / (match.stats.onTargetHome + match.stats.onTargetAway)) * 100
          : 50,
    },
    {
      label: 'Corners',
      home: match.stats.cornersHome,
      away: match.stats.cornersAway,
      pctHome:
        match.stats.cornersHome + match.stats.cornersAway > 0
          ? (match.stats.cornersHome / (match.stats.cornersHome + match.stats.cornersAway)) * 100
          : 50,
    },
    {
      label: 'Completed Passes',
      home: match.stats.passesHome,
      away: match.stats.passesAway,
      pctHome:
        match.stats.passesHome + match.stats.passesAway > 0
          ? (match.stats.passesHome / (match.stats.passesHome + match.stats.passesAway)) * 100
          : 50,
    },
  ];

  return (
    <aside className="bg-[#0D1118] border border-slate-800/80 rounded-xl flex flex-col h-full overflow-hidden">
      {/* Match Center Header */}
      <div className="px-4 py-3.5 border-b border-slate-800/80 flex items-center justify-between gap-2">
        <h2 className="font-display text-lg font-bold tracking-tight text-white">
          Match Center
        </h2>
        <span className="text-xs text-slate-400 truncate max-w-[180px]">
          {match.stadium}
        </span>
      </div>

      {/* Tab Switcher */}
      <div className="px-4 pt-3 pb-2 border-b border-slate-800/60">
        <div className="grid grid-cols-3 gap-1 p-1 bg-[#07090D] rounded-lg border border-slate-800/70">
          {(
            [
              { id: 'commentary', label: 'Timeline' },
              { id: 'stats', label: 'Stats' },
              { id: 'lineups', label: 'Lineups' },
            ] as { id: TabKey; label: string }[]
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`py-1.5 px-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                activeTab === tab.id
                  ? 'bg-slate-800 text-white'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Body */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4 max-h-[430px] lg:max-h-[480px]">
        {activeTab === 'commentary' && (
          <div className="divide-y divide-slate-800/70">
            {[...match.events].reverse().map((evt) => {
              const club = evt.team === 'home' ? match.home : match.away;
              const eventTag =
                evt.type === 'goal'
                  ? 'GOAL'
                  : evt.type === 'save'
                  ? 'SAVE'
                  : evt.type === 'card'
                  ? 'BOOKING'
                  : evt.type === 'chance'
                  ? 'CHANCE'
                  : 'KICKOFF';

              return (
                <div key={evt.id} className="py-3 first:pt-0 last:pb-0">
                  <div className="flex items-center gap-2 text-xs text-slate-400 mb-1">
                    <span className="font-mono-tabular font-semibold text-emerald-400">
                      {evt.minute}&apos;
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-medium text-slate-200">{eventTag}</span>
                    <span aria-hidden="true">·</span>
                    <span>{club.shortName}</span>
                  </div>
                  <p className="text-sm font-medium text-white">
                    {evt.player}
                    {evt.assist && (
                      <span className="text-xs font-normal text-slate-400 ml-1.5">
                        (Assist: {evt.assist})
                      </span>
                    )}
                  </p>
                  <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                    {evt.description}
                  </p>
                </div>
              );
            })}
          </div>
        )}

        {activeTab === 'stats' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-slate-800/70">
              <div className="flex items-center gap-2">
                <ClubCrest
                  shortName={match.home.shortName}
                  primaryColor={match.home.primaryColor}
                  secondaryColor={match.home.secondaryColor}
                  size="sm"
                />
                <span className="text-xs font-semibold text-white">{match.home.shortName}</span>
              </div>
              <span className="text-xs text-slate-500">Live Match Figures</span>
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold text-white">{match.away.shortName}</span>
                <ClubCrest
                  shortName={match.away.shortName}
                  primaryColor={match.away.primaryColor}
                  secondaryColor={match.away.secondaryColor}
                  size="sm"
                />
              </div>
            </div>

            {statRows.map((row) => (
              <div key={row.label} className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-mono-tabular font-semibold text-white">{row.home}</span>
                  <span className="text-slate-400">{row.label}</span>
                  <span className="font-mono-tabular font-semibold text-white">{row.away}</span>
                </div>
                <div className="h-1.5 w-full bg-slate-800 rounded-full overflow-hidden flex">
                  <div
                    className="h-full transition-all duration-300"
                    style={{
                      width: `${row.pctHome}%`,
                      backgroundColor: '#10B981',
                    }}
                  />
                  <div
                    className="h-full bg-slate-600 transition-all duration-300"
                    style={{ width: `${100 - row.pctHome}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        )}

        {activeTab === 'lineups' && (
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-1 p-1 bg-[#07090D] rounded-lg border border-slate-800/70">
              <button
                type="button"
                onClick={() => setLineupSide('home')}
                className={`py-1.5 px-2 text-xs font-medium rounded-md transition-colors truncate ${
                  lineupSide === 'home' ? 'bg-slate-800 text-white' : 'text-slate-400 hover:text-white'
                }`}
              >
                {match.home.name} ({match.home.formation})
              </button>
              <button
                type="button"
                onClick={() => setLineupSide('away')}
                className={`py-1.5 px-2 text-xs font-medium rounded-md transition-colors truncate ${
                  lineupSide === 'away' ? 'bg-slate-800 text-white' : 'text-slate-400 hover:text-white'
                }`}
              >
                {match.away.name} ({match.away.formation})
              </button>
            </div>

            <div className="divide-y divide-slate-800/60">
              {activeClub.lineup.map((player) => (
                <div
                  key={player.number}
                  className="py-2 flex items-center justify-between text-xs"
                >
                  <div className="flex items-center gap-3">
                    <span className="w-6 font-mono-tabular text-slate-400">
                      #{player.number}
                    </span>
                    <span className="font-medium text-slate-100">{player.name}</span>
                  </div>
                  <span className="font-mono-tabular text-slate-400">{player.pos}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </aside>
  );
};
