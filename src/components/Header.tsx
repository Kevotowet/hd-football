import React from 'react';

interface HeaderProps {
  onOpenMultiView: () => void;
}

export const Header: React.FC<HeaderProps> = ({ onOpenMultiView }) => {
  return (
    <header className="sticky top-0 z-30 bg-[#07090D]/90 backdrop-blur-md border-b border-slate-800/80">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single text element wordmark */}
        <a
          href="#theater"
          className="font-display text-2xl font-bold tracking-tight text-white whitespace-nowrap shrink-0"
        >
          Matchday HD
        </a>

        {/* Zone 2: 4 concise single-line nav links */}
        <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-400">
          <a
            href="#theater"
            className="hover:text-white transition-colors whitespace-nowrap shrink-0"
          >
            Live Broadcast
          </a>
          <a
            href="#matches"
            className="hover:text-white transition-colors whitespace-nowrap shrink-0"
          >
            Matches
          </a>
          <a
            href="#highlights"
            className="hover:text-white transition-colors whitespace-nowrap shrink-0"
          >
            Highlights
          </a>
          <a
            href="#standings"
            className="hover:text-white transition-colors whitespace-nowrap shrink-0"
          >
            Standings
          </a>
        </nav>

        {/* Zone 3: 1 primary CTA */}
        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={onOpenMultiView}
            className="px-4 py-2 text-xs font-semibold bg-emerald-500 text-slate-950 rounded-lg hover:bg-emerald-400 transition-colors whitespace-nowrap shrink-0"
          >
            Multi-View
          </button>
        </div>
      </div>
    </header>
  );
};
