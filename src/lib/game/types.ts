export type Player = 'X' | 'O';
export type Cell = Player | null;
export type Board = [Cell, Cell, Cell, Cell, Cell, Cell, Cell, Cell, Cell];
export type Difficulty = 'easy' | 'medium' | 'hard';
export type GameMode = '1p' | '2p';
export type RoundOutcome = Player | 'draw';

export interface WinResult {
	player: RoundOutcome;
	line: [number, number, number] | null;
}

export interface MatchNames { x: string; o: string; }
export interface MatchScores { x: number; o: number; draws: number; }

export interface Match {
	mode: GameMode;
	difficulty: Difficulty;
	rounds: number;
	names: MatchNames;
	scores: MatchScores;
	round: number;
	roundResults: RoundOutcome[];
	winner: RoundOutcome | null;
}

export interface HistoryEntry {
	id: string;
	ts: number;
	mode: GameMode;
	difficulty: Difficulty | null;
	rounds: number;
	names: MatchNames;
	scores: MatchScores;
	winner: RoundOutcome;
}

export interface GameStats {
	played: number;
	xWins: number;
	oWins: number;
	draws: number;
}

export interface Settings {
	lastMode: GameMode;
	lastDifficulty: Difficulty;
	lastRounds: number;
	lastNames: MatchNames;
}

export interface PersistedState {
	history: HistoryEntry[];
	stats: GameStats;
	settings: Settings;
}
