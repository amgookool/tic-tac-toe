import { describe, it, expect } from 'vitest';
import {
	emptyBoard, getWinner, availableMoves, pickAIMove,
	newMatch, decideMatchWinner, formatRelative, difficultyLabel, LINES
} from './core.js';
import type { Board, Match } from './types.js';

describe('emptyBoard', () => {
	it('returns 9 null cells', () => {
		expect(emptyBoard()).toHaveLength(9);
		expect(emptyBoard().every(c => c === null)).toBe(true);
	});
});

describe('getWinner', () => {
	it('returns null on empty board', () => {
		expect(getWinner(emptyBoard())).toBeNull();
	});

	it('detects X row win', () => {
		const b = emptyBoard();
		b[0] = 'X'; b[1] = 'X'; b[2] = 'X';
		const w = getWinner(b);
		expect(w?.player).toBe('X');
		expect(w?.line).toEqual([0, 1, 2]);
	});

	it('detects O diagonal win', () => {
		const b = emptyBoard();
		b[2] = 'O'; b[4] = 'O'; b[6] = 'O';
		expect(getWinner(b)?.player).toBe('O');
	});

	it('detects draw when board full with no winner', () => {
		const b = ['X','O','X','X','X','O','O','X','O'] as Board;
		const w = getWinner(b);
		expect(w?.player).toBe('draw');
		expect(w?.line).toBeNull();
	});

	it('returns null when game is in progress', () => {
		const b = emptyBoard();
		b[0] = 'X'; b[4] = 'O';
		expect(getWinner(b)).toBeNull();
	});
});

describe('availableMoves', () => {
	it('returns all 9 on empty board', () => {
		expect(availableMoves(emptyBoard())).toHaveLength(9);
	});

	it('returns only empty cells', () => {
		const b = emptyBoard();
		b[0] = 'X'; b[4] = 'O';
		const moves = availableMoves(b);
		expect(moves).not.toContain(0);
		expect(moves).not.toContain(4);
		expect(moves).toHaveLength(7);
	});
});

describe('pickAIMove', () => {
	it('easy mode returns a valid index', () => {
		const b = emptyBoard();
		const m = pickAIMove(b, 'O', 'easy');
		expect(m).toBeGreaterThanOrEqual(0);
		expect(m).toBeLessThan(9);
	});

	it('medium mode blocks opponent win', () => {
		const b = emptyBoard();
		b[0] = 'X'; b[1] = 'X'; // X wins at 2
		const m = pickAIMove(b, 'O', 'medium');
		expect(m).toBe(2);
	});

	it('hard mode takes winning move', () => {
		const b = emptyBoard();
		b[0] = 'O'; b[1] = 'O'; // O wins at 2
		const m = pickAIMove(b, 'O', 'hard');
		expect(m).toBe(2);
	});
});

describe('newMatch', () => {
	it('creates match with correct defaults', () => {
		const m = newMatch({ mode: '1p', difficulty: 'medium', rounds: 5, names: { x: 'Alex', o: 'Computer' } });
		expect(m.scores).toEqual({ x: 0, o: 0, draws: 0 });
		expect(m.round).toBe(1);
		expect(m.roundResults).toHaveLength(0);
		expect(m.winner).toBeNull();
	});

	it('trims whitespace from names', () => {
		const m = newMatch({ mode: '1p', difficulty: 'easy', rounds: 3, names: { x: '  Alice  ', o: 'Computer' } });
		expect(m.names.x).toBe('Alice');
	});
});

describe('decideMatchWinner', () => {
	it('returns X when X reaches majority', () => {
		const m: Match = {
			mode: '1p', difficulty: 'medium', rounds: 5,
			names: { x: 'P1', o: 'P2' },
			scores: { x: 3, o: 1, draws: 0 },
			round: 5, roundResults: ['X','O','X','X'], winner: null,
		};
		expect(decideMatchWinner(m)).toBe('X');
	});

	it('returns null when match still ongoing', () => {
		const m: Match = {
			mode: '1p', difficulty: 'medium', rounds: 5,
			names: { x: 'P1', o: 'P2' },
			scores: { x: 1, o: 1, draws: 0 },
			round: 3, roundResults: ['X','O'], winner: null,
		};
		expect(decideMatchWinner(m)).toBeNull();
	});
});

describe('formatRelative', () => {
	it('returns "just now" for recent timestamps', () => {
		expect(formatRelative(Date.now() - 5000)).toBe('just now');
	});

	it('returns minutes for timestamps under an hour', () => {
		expect(formatRelative(Date.now() - 90 * 1000)).toBe('1m ago');
	});
});

describe('difficultyLabel', () => {
	it('maps difficulty strings to labels', () => {
		expect(difficultyLabel('easy')).toBe('Easy');
		expect(difficultyLabel('medium')).toBe('Medium');
		expect(difficultyLabel('hard')).toBe('Hard');
		expect(difficultyLabel(null)).toBe('—');
	});
});
