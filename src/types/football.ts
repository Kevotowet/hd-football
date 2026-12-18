export type LeagueId = 'all' | 'ucl' | 'epl' | 'laliga' | 'seriea';

export type CameraAngle = 'broadcast' | 'tactical' | 'spidercam' | 'goalline';

export type StreamQuality = '2160p' | '1080p60' | '720p' | 'auto';

export type MatchStatus = 'live' | 'upcoming' | 'replay';

export interface ClubInfo {
  id: string;
  name: string;
  shortName: string;
  primaryColor: string;
  secondaryColor: string;
  textColor: string;
  formation: string;
  lineup: { number: number; name: string; pos: string }[];
}

export interface MatchEvent {
  id: string;
  minute: number;
  type: 'goal' | 'save' | 'chance' | 'card' | 'kickoff';
  team: 'home' | 'away';
  player: string;
  assist?: string;
  description: string;
}

export interface MatchStats {
  possessionHome: number;
  shotsHome: number;
  shotsAway: number;
  onTargetHome: number;
  onTargetAway: number;
  xgHome: number;
  xgAway: number;
  cornersHome: number;
  cornersAway: number;
  passesHome: number;
  passesAway: number;
}

export interface FootballMatch {
  id: string;
  league: Exclude<LeagueId, 'all'>;
  leagueName: string;
  stage: string;
  status: MatchStatus;
  minute: number;
  kickoffLabel: string;
  stadium: string;
  attendance: string;
  home: ClubInfo;
  away: ClubInfo;
  homeScore: number;
  awayScore: number;
  thumbnail: string;
  resolutionLabel: string;
  commentaryFeed: string;
  events: MatchEvent[];
  stats: MatchStats;
}

export interface StandingRow {
  rank: number;
  clubId: string;
  clubName: string;
  shortName: string;
  primaryColor: string;
  secondaryColor: string;
  league: Exclude<LeagueId, 'all'>;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  gd: number;
  points: number;
  form: ('W' | 'D' | 'L')[];
}
