import type { HistoryEntry, Match, PersistedState } from './types.js';

const STORAGE_KEY = 'ttt:v1';
const MATCH_KEY = 'ttt:match';

function defaults(): PersistedState {
	return {
		history: [],
		stats: { played: 0, xWins: 0, oWins: 0, draws: 0 },
		settings: { lastMode: '1p', lastDifficulty: 'medium', lastRounds: 5, lastNames: { x: 'Player 1', o: 'Player 2' } },
	};
}

export function loadState(): PersistedState {
	try {
		const raw = localStorage.getItem(STORAGE_KEY);
		if (!raw) return defaults();
		return { ...defaults(), ...JSON.parse(raw) };
	} catch {
		return defaults();
	}
}

export function saveState(state: PersistedState): void {
	try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch { /* noop */ }
}

export function stashMatch(match: Match): void {
	try { sessionStorage.setItem(MATCH_KEY, JSON.stringify(match)); } catch { /* noop */ }
}

export function readMatch(): Match | null {
	try {
		const raw = sessionStorage.getItem(MATCH_KEY);
		if (!raw) return null;
		sessionStorage.removeItem(MATCH_KEY);
		return JSON.parse(raw) as Match;
	} catch { return null; }
}

export function recordMatch(match: Match & { winner: NonNullable<Match['winner']> }): void {
	const state = loadState();
	const entry: HistoryEntry = {
		id: Date.now() + Math.random().toString(36).slice(2, 6),
		ts: Date.now(),
		mode: match.mode,
		difficulty: match.difficulty,
		rounds: match.rounds,
		names: match.names,
		scores: match.scores,
		winner: match.winner,
	};
	state.history = [entry, ...state.history].slice(0, 12);
	state.stats.played += 1;
	if (match.winner === 'X') state.stats.xWins += 1;
	else if (match.winner === 'O') state.stats.oWins += 1;
	else state.stats.draws += 1;
	saveState(state);
}
