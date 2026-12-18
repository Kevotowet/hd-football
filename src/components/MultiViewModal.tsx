import React, { useState } from 'react';
import { X, Volume2, ArrowUpRight } from 'lucide-react';
import { FootballMatch } from '../types/football';
import { HdBroadcastPlayer } from './HdBroadcastPlayer';

interface MultiViewModalProps {
  matches: FootballMatch[];
  isOpen: boolean;
  onClose: () => void;
  onPromoteMatch: (matchId: string) => void;
}

export const MultiViewModal: React.FC<MultiViewModalProps> = ({
  matches,
  isOpen,
  onClose,
  onPromoteMatch,
}) => {
  const liveAndReplays = matches.filter((m) => m.status !== 'upcoming');
  const [slots, setSlots] = useState<string[]>(() =>
    liveAndReplays.slice(0, 4).map((m) => m.id)
  );
  const [focusedIndex, setFocusedIndex] = useState<number>(0);

  if (!isOpen) return null;

  const updateSlot = (idx: number, matchId: string) => {
    setSlots((prev) => prev.map((id, i) => (i === idx ? matchId : id)));
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#05070B]/95 backdrop-blur-md flex flex-col">
      {/* Top Bar */}
      <div className="px-4 sm:px-6 py-3.5 border-b border-slate-800/80 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <h2 className="font-display text-2xl font-bold text-white tracking-tight">
            Multi-View Arena
          </h2>
          <span className="hidden sm:inline text-xs text-slate-400">
            Click any feed to focus audio or expand into the main player
          </span>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-medium text-white transition-colors"
        >
          <X className="w-4 h-4" />
          <span>Close Multi-View</span>
        </button>
      </div>

      {/* 2x2 Grid */}
      <div className="flex-1 overflow-y-auto p-4 sm:p-6">
        <div className="max-w-[1440px] mx-auto grid grid-cols-1 md:grid-cols-2 gap-4">
          {slots.map((matchId, idx) => {
            const match = matches.find((m) => m.id === matchId) || liveAndReplays[0];
            if (!match) return null;
            const isFocused = focusedIndex === idx;

            return (
              <div
                key={`${idx}-${match.id}`}
                onClick={() => setFocusedIndex(idx)}
                className={`rounded-xl overflow-hidden bg-[#0D1118] border transition-colors cursor-pointer ${
                  isFocused ? 'border-emerald-500' : 'border-slate-800 hover:border-slate-700'
                }`}
              >
                <div className="px-3 py-2 flex items-center justify-between gap-2 border-b border-slate-800/70">
                  <div className="flex items-center gap-2 min-w-0">
                    {isFocused && (
                      <Volume2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                    )}
                    <select
                      value={match.id}
                      onClick={(e) => e.stopPropagation()}
                      onChange={(e) => updateSlot(idx, e.target.value)}
                      aria-label={`Select match for screen ${idx + 1}`}
                      className="bg-transparent text-xs font-medium text-white focus:outline-none truncate max-w-[220px]"
                    >
                      {liveAndReplays.map((opt) => (
                        <option key={opt.id} value={opt.id} className="bg-slate-900">
                          {opt.home.shortName} vs {opt.away.shortName} · {opt.leagueName}
                        </option>
                      ))}
                    </select>
                  </div>

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onPromoteMatch(match.id);
                      onClose();
                    }}
                    className="inline-flex items-center gap-1 text-xs font-medium text-emerald-400 hover:text-emerald-300 whitespace-nowrap shrink-0"
                  >
                    <span>Expand</span>
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </button>
                </div>

                <HdBroadcastPlayer
                  match={match}
                  onOpenMultiView={() => {}}
                  compact
                  externalMuted={!isFocused}
                />
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
