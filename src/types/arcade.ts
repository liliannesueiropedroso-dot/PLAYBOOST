export type GameCategory =
  | 'Arcade'
  | 'Acción'
  | 'Aventura'
  | 'Plataformas'
  | 'Disparos'
  | 'Carreras'
  | 'Deportes'
  | 'Puzzle'
  | 'Estrategia'
  | 'Tycoon'
  | 'Simulación'
  | '3D / Voxel'
  | '2 Jugadores'
  | 'Terror'
  | 'Ritmo'
  | 'Cartas y Mesa'
  | 'Casual'
  | '.io';

export const GAME_CATEGORIES: GameCategory[] = [
  'Arcade',
  'Acción',
  'Aventura',
  'Plataformas',
  'Disparos',
  'Carreras',
  'Deportes',
  'Puzzle',
  'Estrategia',
  'Tycoon',
  'Simulación',
  '3D / Voxel',
  '2 Jugadores',
  'Terror',
  'Ritmo',
  'Cartas y Mesa',
  'Casual',
  '.io',
];

export type GameStatus = 'draft' | 'pending_review' | 'published' | 'rejected';
export type GameBadge = 'none' | 'Nuevo' | 'Trending' | 'Top';
export type ReactionType = 'like' | 'love' | 'wow' | 'fire' | 'laugh';
export type UserRole = 'player' | 'developer' | 'admin';
export type GameOrientation = 'landscape' | 'portrait' | 'any';
export type GameAgeRating = 'all' | '7+' | '12+' | '16+';
export type BentoSize = '1x1' | '1x2' | '2x2' | '3x2';

export interface ReactionsMap {
  like: number;
  love: number;
  wow: number;
  fire: number;
  laugh: number;
}

export interface GameRecord {
  id: string;
  slug: string;
  title: string;
  shortDescription?: string;
  description: string;
  category: GameCategory;
  tags: string[];
  controls?: string;
  orientation?: GameOrientation;
  ageRating?: GameAgeRating;
  languages?: string[];
  engineVersion?: string;
  sdkVersion?: string;
  thumbnailUrl: string;
  screenshots?: string[];
  trailerUrl?: string;
  runtimeKey: string;
  developerId: string;
  developerName: string;
  status: GameStatus;
  rejectionReason?: string;
  badge: GameBadge;
  bentoSize?: BentoSize;
  madeWithNexus?: boolean;
  fpsVerified?: boolean;
  zipManifest?: string[];
  scanFindings?: string[];
  version: string;
  scanStatus: 'passed' | 'flagged';
  playsCount: number;
  likesCount: number;
  ratingSum: number;
  ratingCount: number;
  commentsCount: number;
  avgFps: number;
  avgLoadMs: number;
  avgDurationSec: number;
  createdAtMs: number;
  updatedAtMs: number;
  publishedAtMs?: number;
}

export interface GameVersionRecord {
  id: string;
  gameId: string;
  developerId: string;
  version: string;
  hash: string;
  sizeBytes: number;
  scanStatus: 'passed' | 'flagged';
  reviewStatus: 'pending' | 'approved' | 'rejected';
  changelog?: string;
  createdAtMs: number;
}

export interface CommentRecord {
  id: string;
  gameId: string;
  authorId: string;
  authorName: string;
  authorAvatar?: string;
  authorBadges: string[];
  text: string;
  parentId?: string;
  isFeatured: boolean;
  reactions: ReactionsMap;
  status: 'active' | 'hidden';
  createdAtMs: number;
  updatedAtMs: number;
}

export interface DeveloperProfile {
  uid: string;
  username: string;
  avatarUrl?: string;
  bio: string;
  accountType: 'player' | 'developer';
  isVerifiedDev: boolean;
  badges: string[];
  followersCount: number;
  totalPlays: number;
}

export interface UserAccount {
  uid: string;
  email: string;
  username: string;
  avatarUrl?: string;
  role: UserRole;
  isAdmin: boolean;
  badges: string[];
  consentAds: boolean;
}

export interface ReportRecord {
  id: string;
  targetType: 'game' | 'comment';
  targetId: string;
  gameId: string;
  reporterId: string;
  reason: string;
  details?: string;
  status: 'open' | 'resolved' | 'dismissed';
  createdAtMs: number;
}

export interface AuditLogRecord {
  id: string;
  actorId: string;
  actorEmail: string;
  action: string;
  targetType: 'game' | 'report' | 'user';
  targetId: string;
  details?: string;
  createdAtMs: number;
}

export interface SdkEventLog {
  id: string;
  timestamp: string;
  type: string;
  payload: string;
}

export interface StaticScanResult {
  passed: boolean;
  findings: string[];
  scanStatus: 'passed' | 'flagged';
}

export type AppRoute =
  | { page: 'home' }
  | { page: 'explore'; category?: GameCategory | 'Todos'; query?: string }
  | { page: 'leaderboards' }
  | { page: 'game'; gameId: string }
  | { page: 'developer'; developerId: string }
  | { page: 'studio' }
  | { page: 'dev-console'; editGameId?: string; tab?: 'dashboard' | 'new' | 'edit' | 'analytics' | 'earnings' }
  | { page: 'admin'; tab?: 'review' | 'games' | 'users' | 'reports' | 'audit' }
  | { page: 'legal'; section?: 'terms' | 'privacy' | 'dmca' };
