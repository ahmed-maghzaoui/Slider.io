export type GameTheme = 'classic' | 'cyber' | 'organic' | 'midnight' | 'holo' | 'rainbow' | 'galaxy' | 'gummy' | 'flag_de' | 'flag_us' | 'flag_br' | 'flag_fr' | 'flag_tr' | 'flag_gb' | 'flag_es' | 'flag_it' | 'flag_jp' | 'flag_ru' | 'flag_kr';

export interface Point {
  x: number;
  y: number;
}

export interface Snake {
  id: string;
  name: string;
  color: string;
  segments: Point[];
  score: number;
  angle: number;
  speed: number;
  isBoosting: boolean;
  isAlive: boolean;
  isBot: boolean;
  skin?: string; // Optional visual style
}

export interface Food {
  id: string;
  x: number;
  y: number;
  value: number; // How much it grows the snake
  color: string;
  size: number;
}

export interface Lobby {
  id: string;
  name: string;
  ownerId: string;
  ownerName: string;
  players: { id: string; name: string; isReady: boolean }[];
  isPrivate: boolean;
  password?: string;
  maxPlayers: number;
  status: 'waiting' | 'playing';
}

export interface GameState {
  snakes: { [id: string]: Snake };
  food: Food[];
  arenaWidth: number;
  arenaHeight: number;
}

export interface ChatMessage {
  id: string;
  senderName: string;
  text: string;
  timestamp: number;
  isSystem?: boolean;
}

export interface UserStats {
  username: string;
  highScore: number;
  gamesPlayed: number;
  kills: number;
}
