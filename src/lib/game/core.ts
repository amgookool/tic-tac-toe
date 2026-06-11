import type { Board, Difficulty, GameMode, Match, MatchNames, Player, RoundOutcome, WinResult } from './types.js';

export const LINES: [number, number, number][] = [
	[0, 1, 2], [3, 4, 5], [6, 7, 8],
	[0, 3, 6], [1, 4, 7], [2, 5, 8],
	[0, 4, 8], [2, 4, 6],
];

export function emptyBoard(): Board {
	return [null, null, null, null, null, null, null, null, null];
}

export function getWinner(board: Board): WinResult | null {
	for (const line of LINES) {
		const [a, b, c] = line;
		if (board[a] && board[a] === board[b] && board[a] === board[c]) {
			return { player: board[a] as Player, line };
		}
	}
	if (board.every((c) => c !== null)) return { player: 'draw', line: null };
	return null;
}

export function availableMoves(board: Board): number[] {
	const moves: number[] = [];
	for (let i = 0; i < 9; i++) if (board[i] === null) moves.push(i);
	return moves;
}

function aiEasy(board: Board): number {
	const moves = availableMoves(board);
	return moves.length === 0 ? -1 : moves[Math.floor(Math.random() * moves.length)];
}

function aiMedium(board: Board, player: Player): number {
	const opp: Player = player === 'X' ? 'O' : 'X';
	for (const m of availableMoves(board)) {
		const next = board.slice() as Board; next[m] = player;
		if (getWinner(next)?.player === player) return m;
	}
	for (const m of availableMoves(board)) {
		const next = board.slice() as Board; next[m] = opp;
		if (getWinner(next)?.player === opp) return m;
	}
	if (board[4] === null) return 4;
	const corners = [0, 2, 6, 8].filter((i) => board[i] === null);
	if (corners.length) return corners[Math.floor(Math.random() * corners.length)];
	const sides = [1, 3, 5, 7].filter((i) => board[i] === null);
	return sides.length ? sides[Math.floor(Math.random() * sides.length)] : -1;
}

function minimax(board: Board, current: Player, ai: Player, depth: number): { score: number; move: number } {
	const winner = getWinner(board);
	if (winner) {
		if (winner.player === 'draw') return { score: 0, move: -1 };
		return { score: winner.player === ai ? 10 - depth : depth - 10, move: -1 };
	}
	const moves = availableMoves(board);
	const results = moves.map((m) => {
		board[m] = current;
		const next = minimax(board, current === 'X' ? 'O' : 'X', ai, depth + 1);
		board[m] = null;
		return { score: next.score, move: m };
	});
	const isMax = current === ai;
	return results.reduce((best, r) => (isMax ? r.score > best.score : r.score < best.score) ? r : best);
}

function aiHard(board: Board, player: Player): number {
	return minimax(board.slice() as Board, player, player, 0).move;
}

export function pickAIMove(board: Board, player: Player, difficulty: Difficulty): number {
	if (difficulty === 'easy') return aiEasy(board);
	if (difficulty === 'hard') return aiHard(board, player);
	return aiMedium(board, player);
}

export function newMatch(opts: { mode: GameMode; difficulty: Difficulty; rounds: number; names: MatchNames }): Match {
	return {
		mode: opts.mode,
		difficulty: opts.difficulty,
		rounds: opts.rounds,
		names: {
			x: (opts.names.x || 'Player 1').trim() || 'Player 1',
			o: (opts.names.o || (opts.mode === '1p' ? 'Computer' : 'Player 2')).trim() ||
				(opts.mode === '1p' ? 'Computer' : 'Player 2'),
		},
		scores: { x: 0, o: 0, draws: 0 },
		round: 1,
		roundResults: [],
		winner: null,
	};
}

export function decideMatchWinner(match: Match): RoundOutcome | null {
	const target = Math.ceil(match.rounds / 2);
	if (match.scores.x >= target) return 'X';
	if (match.scores.o >= target) return 'O';
	if (match.roundResults.length >= match.rounds) {
		if (match.scores.x > match.scores.o) return 'X';
		if (match.scores.o > match.scores.x) return 'O';
		return 'draw';
	}
	return null;
}

export function formatRelative(ts: number): string {
	const diff = (Date.now() - ts) / 1000;
	if (diff < 60) return 'just now';
	if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
	if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
	if (diff < 604800) return `${Math.floor(diff / 86400)}d ago`;
	return new Date(ts).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

export function difficultyLabel(d: Difficulty | null): string {
	return d === 'easy' ? 'Easy' : d === 'medium' ? 'Medium' : d === 'hard' ? 'Hard' : '—';
}
