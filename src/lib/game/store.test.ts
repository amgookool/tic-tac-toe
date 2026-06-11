import { describe, it, expect, beforeEach } from 'vitest';
import { loadState, saveState, stashMatch, readMatch, recordMatch } from './store.js';
import { newMatch } from './core.js';

beforeEach(() => {
	localStorage.clear();
	sessionStorage.clear();
});

describe('loadState', () => {
	it('returns defaults when localStorage is empty', () => {
		const s = loadState();
		expect(s.history).toHaveLength(0);
		expect(s.stats.played).toBe(0);
		expect(s.settings.lastMode).toBe('1p');
	});

	it('merges saved state over defaults', () => {
		localStorage.setItem('ttt:v1', JSON.stringify({ stats: { played: 3, xWins: 2, oWins: 1, draws: 0 } }));
		const s = loadState();
		expect(s.stats.played).toBe(3);
		expect(s.history).toHaveLength(0); // merged with default
	});

	it('returns defaults on corrupted JSON', () => {
		localStorage.setItem('ttt:v1', 'NOT_JSON');
		expect(() => loadState()).not.toThrow();
		expect(loadState().stats.played).toBe(0);
	});
});

describe('saveState / loadState round-trip', () => {
	it('persists and restores state', () => {
		const s = loadState();
		s.stats.played = 7;
		saveState(s);
		expect(loadState().stats.played).toBe(7);
	});
});

describe('stashMatch / readMatch', () => {
	it('stores and retrieves match config', () => {
		const m = newMatch({ mode: '1p', difficulty: 'hard', rounds: 3, names: { x: 'Ali', o: 'Computer' } });
		stashMatch(m);
		const retrieved = readMatch();
		expect(retrieved?.mode).toBe('1p');
		expect(retrieved?.difficulty).toBe('hard');
		expect(retrieved?.names.x).toBe('Ali');
	});

	it('returns null when nothing is stashed', () => {
		expect(readMatch()).toBeNull();
	});

	it('removes the stash after reading', () => {
		const m = newMatch({ mode: '2p', difficulty: 'medium', rounds: 5, names: { x: 'A', o: 'B' } });
		stashMatch(m);
		readMatch();
		expect(readMatch()).toBeNull();
	});
});

describe('recordMatch', () => {
	it('increments played count and xWins', () => {
		const m = newMatch({ mode: '1p', difficulty: 'medium', rounds: 5, names: { x: 'P1', o: 'CPU' } });
		m.scores = { x: 3, o: 1, draws: 0 };
		m.winner = 'X';
		recordMatch(m as Parameters<typeof recordMatch>[0]);
		const s = loadState();
		expect(s.stats.played).toBe(1);
		expect(s.stats.xWins).toBe(1);
		expect(s.history).toHaveLength(1);
	});

	it('caps history at 12 entries', () => {
		for (let i = 0; i < 15; i++) {
			const m = newMatch({ mode: '2p', difficulty: 'medium', rounds: 1, names: { x: 'A', o: 'B' } });
			m.scores = { x: 1, o: 0, draws: 0 };
			m.winner = 'X';
			recordMatch(m as Parameters<typeof recordMatch>[0]);
		}
		expect(loadState().history).toHaveLength(12);
	});
});
