# Tic Tac Toe SvelteKit App Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Port the vanilla HTML/CSS/JS tic-tac-toe design into a production SvelteKit 5 app with TypeScript, Tailwind v4, unit-tested game logic, and three pages: launcher, match setup, and 3D animated game board.

**Architecture:** Three SvelteKit routes (`/`, `/menu`, `/game`) share pure TypeScript game logic (`core.ts`) and a localStorage persistence layer (`store.ts`). Match config passes between pages via `sessionStorage`. Statically exported via `adapter-static`. CSS design tokens and animations ported directly from `design/css/game.css` into a global stylesheet.

**Tech Stack:** SvelteKit 2 · Svelte 5 runes mode · TypeScript · Tailwind CSS v4 · Vitest (jsdom) · pnpm

---

## File Map

| Action | Path | Responsibility |
|--------|------|---------------|
| Create | `src/lib/game/types.ts` | All TypeScript interfaces/types |
| Create | `src/lib/game/core.ts` | Pure game logic — board eval, AI, match lifecycle |
| Create | `src/lib/game/store.ts` | localStorage + sessionStorage helpers |
| Create | `src/lib/game/core.test.ts` | Vitest unit tests for core.ts |
| Create | `src/lib/game/store.test.ts` | Vitest unit tests for store.ts |
| Create | `src/lib/components/TopNav.svelte` | Shared nav bar component |
| Create | `src/lib/components/ConfettiCanvas.svelte` | Canvas confetti animation |
| Modify | `src/routes/layout.css` | Full design system CSS (replace Tailwind stub) |
| Modify | `src/routes/+layout.svelte` | Add Inter font, description meta |
| Modify | `src/routes/+page.svelte` | Launcher page (replace stub) |
| Create | `src/routes/menu/+page.svelte` | Match setup page |
| Create | `src/routes/game/+page.svelte` | Game board page |
| Create | `svelte.config.js` | SvelteKit config with adapter-static |
| Modify | `vite.config.ts` | Add Vitest test config, remove adapter from plugin |
| Create | `src/lib/index.ts` (update) | Re-export from game modules |

---

## Task 1: TypeScript Types + Vitest Setup

**Files:**
- Create: `src/lib/game/types.ts`
- Modify: `vite.config.ts`
- Create: `svelte.config.js`

- [ ] **Step 1: Install Vitest**

```bash
pnpm add -D vitest jsdom @vitest/ui
```

Expected: `node_modules/vitest` present, no errors.

- [ ] **Step 2: Create svelte.config.js**

```js
// svelte.config.js
import adapter from '@sveltejs/adapter-static';
import { vitePreprocess } from '@sveltejs/vite-plugin-svelte';

export default {
  preprocess: vitePreprocess(),
  kit: {
    adapter: adapter({ fallback: '200.html' })
  }
};
```

- [ ] **Step 3: Update vite.config.ts**

Replace the entire file:

```ts
import tailwindcss from '@tailwindcss/vite';
import { sveltekit } from '@sveltejs/kit/vite';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [tailwindcss(), sveltekit()],
  test: {
    environment: 'jsdom',
    include: ['src/**/*.test.ts'],
  },
});
```

- [ ] **Step 4: Create types.ts**

```ts
// src/lib/game/types.ts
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
```

- [ ] **Step 5: Verify type-check passes**

```bash
pnpm check
```

Expected: 0 errors.

- [ ] **Step 6: Commit**

```bash
git add src/lib/game/types.ts vite.config.ts svelte.config.js package.json pnpm-lock.yaml
git commit -m "feat: add vitest, svelte config, and game TypeScript types"
```

---

## Task 2: Game Core Logic + Tests

**Files:**
- Create: `src/lib/game/core.ts`
- Create: `src/lib/game/core.test.ts`

- [ ] **Step 1: Write the failing tests first**

```ts
// src/lib/game/core.test.ts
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
    // X has two in a row, O must block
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
```

- [ ] **Step 2: Run tests to confirm they fail**

```bash
pnpm exec vitest run
```

Expected: Errors like `Cannot find module './core.js'`

- [ ] **Step 3: Implement core.ts**

```ts
// src/lib/game/core.ts
import type { Board, Cell, Difficulty, GameMode, Match, MatchNames, Player, RoundOutcome, WinResult } from './types.js';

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
```

- [ ] **Step 4: Run tests and confirm all pass**

```bash
pnpm exec vitest run
```

Expected: All 14 tests PASS, 0 failures.

- [ ] **Step 5: Commit**

```bash
git add src/lib/game/core.ts src/lib/game/core.test.ts
git commit -m "feat: port game core logic to TypeScript with unit tests"
```

---

## Task 3: Persistence Layer + Tests

**Files:**
- Create: `src/lib/game/store.ts`
- Create: `src/lib/game/store.test.ts`

- [ ] **Step 1: Write failing store tests**

```ts
// src/lib/game/store.test.ts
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
```

- [ ] **Step 2: Run tests — expect failures**

```bash
pnpm exec vitest run src/lib/game/store.test.ts
```

Expected: FAIL — `Cannot find module './store.js'`

- [ ] **Step 3: Implement store.ts**

```ts
// src/lib/game/store.ts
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
```

- [ ] **Step 4: Run all tests — expect all pass**

```bash
pnpm exec vitest run
```

Expected: All tests PASS (core + store combined).

- [ ] **Step 5: Commit**

```bash
git add src/lib/game/store.ts src/lib/game/store.test.ts
git commit -m "feat: add localStorage/sessionStorage persistence layer with tests"
```

---

## Task 4: Global CSS + Layout

**Files:**
- Modify: `src/routes/layout.css`
- Modify: `src/routes/+layout.svelte`
- Modify: `src/app.html`

- [ ] **Step 1: Replace layout.css with full design system**

Replace the entire file content with the CSS below. This is a direct port of `design/css/game.css` reorganized for the SvelteKit global stylesheet. The full CSS has ~1200 lines — paste it exactly:

```css
@import 'tailwindcss';
@plugin '@tailwindcss/typography';

/* ── design tokens ─────────────────────────────────────── */
:root {
  --bg:          #f5f8ff;
  --bg-deep:     #eaf1ff;
  --surface:     #ffffff;
  --surface-2:   #f9fafe;
  --fg:          #101828;
  --fg-2:        #344054;
  --muted:       #667085;
  --border:      #d7e0ef;
  --border-soft: #edf2f8;
  --accent:      #2563eb;
  --accent-2:    #1d4ed8;
  --accent-soft: rgba(37,99,235,0.12);

  --player-x:      #C800DF;
  --player-x-2:    #8e0fb3;
  --player-x-soft: rgba(200,0,223,0.14);
  --player-o:      #06b6d4;
  --player-o-2:    #0e7490;
  --player-o-soft: rgba(6,182,212,0.14);

  --warn: #f59e0b;

  --shadow-sm: 0 1px 2px rgba(16,24,40,0.04),0 1px 3px rgba(16,24,40,0.06);
  --shadow-md: 0 4px 12px rgba(16,24,40,0.06),0 12px 28px rgba(16,24,40,0.08);
  --shadow-lg: 0 16px 32px rgba(16,24,40,0.08),0 32px 64px rgba(16,24,40,0.12);
  --shadow-glow-x: 0 0 0 1px rgba(200,0,223,0.18),0 16px 32px rgba(200,0,223,0.18);
  --shadow-glow-o: 0 0 0 1px rgba(6,182,212,0.18),0 16px 32px rgba(6,182,212,0.18);
  --focus-ring: 0 0 0 4px rgba(37,99,235,0.22);

  --font-display: Inter, system-ui, -apple-system, sans-serif;
  --font-body:    Inter, system-ui, -apple-system, sans-serif;
  --font-mono:    'SF Mono', ui-monospace, 'JetBrains Mono', Menlo, monospace;

  --radius-sm:   10px;
  --radius-md:   16px;
  --radius-lg:   24px;
  --radius-xl:   32px;
  --radius-pill: 9999px;

  --ease:        cubic-bezier(0.2,0,0,1);
  --ease-spring: cubic-bezier(0.34,1.56,0.64,1);
  --motion-fast: 150ms;
  --motion-base: 240ms;
  --motion-slow: 420ms;

  --container:        1180px;
  --gutter-desktop:   36px;
  --gutter-phone:     16px;
}

/* ── reset ─────────────────────────────────────────────── */
*, *::before, *::after { box-sizing: border-box; }
html { -webkit-text-size-adjust: 100%; }
body {
  margin: 0;
  background: var(--bg);
  color: var(--fg);
  font-family: var(--font-body);
  font-size: 16px;
  line-height: 1.55;
  -webkit-font-smoothing: antialiased;
  min-height: 100vh;
  overflow-x: hidden;
  background-image:
    radial-gradient(ellipse 80% 60% at 50% -10%, rgba(200,0,223,0.10), transparent 60%),
    radial-gradient(ellipse 60% 50% at 100% 100%, rgba(6,182,212,0.10), transparent 60%),
    radial-gradient(ellipse 60% 50% at 0% 80%, rgba(37,99,235,0.10), transparent 60%);
  background-attachment: fixed;
}
img, svg { display: block; max-width: 100%; }
a { color: inherit; text-decoration: none; }
button { font: inherit; cursor: pointer; border: 0; background: none; color: inherit; }
input { font: inherit; color: inherit; }
p { text-wrap: pretty; }
h1,h2,h3,h4 { text-wrap: balance; font-family: var(--font-display); }

/* ── typography ────────────────────────────────────────── */
.eyebrow {
  display: inline-flex; align-items: center; gap: 8px;
  font-family: var(--font-mono);
  font-size: 11px; letter-spacing: 0.12em;
  text-transform: uppercase; color: var(--accent); font-weight: 600;
}
.eyebrow::before {
  content: ''; width: 18px; height: 1px; background: currentColor; display: inline-block;
}
.meta { font-family: var(--font-mono); font-size: 12px; letter-spacing: 0.06em; text-transform: uppercase; color: var(--muted); }

/* ── layout ─────────────────────────────────────────────── */
.container { max-width: var(--container); margin-inline: auto; padding-inline: var(--gutter-desktop); }
@media (max-width: 720px) { .container { padding-inline: var(--gutter-phone); } }
.row-between { display: flex; align-items: center; justify-content: space-between; gap: 16px; }

/* ── topnav ─────────────────────────────────────────────── */
.topnav {
  position: sticky; top: 0; z-index: 30;
  background: color-mix(in oklch, var(--bg) 78%, transparent);
  backdrop-filter: blur(18px) saturate(140%);
  -webkit-backdrop-filter: blur(18px) saturate(140%);
  border-bottom: 1px solid var(--border-soft);
}
.topnav-inner {
  display: flex; align-items: center; justify-content: space-between; padding-block: 14px;
}
.brand {
  display: inline-flex; align-items: center; gap: 10px;
  font-weight: 800; letter-spacing: -0.02em; font-size: 17px;
}
.brand-mark {
  width: 32px; height: 32px; border-radius: 8px;
  display: grid; place-items: center;
  background: linear-gradient(135deg, var(--player-x) 0%, var(--player-o) 100%);
  color: white; font-weight: 800; font-size: 14px;
  box-shadow: 0 6px 14px rgba(200,0,223,0.25), 0 2px 4px rgba(6,182,212,0.18);
  transform: rotate(-6deg);
  transition: transform var(--motion-base) var(--ease-spring);
}
.brand:hover .brand-mark { transform: rotate(6deg) scale(1.05); }

/* ── buttons ─────────────────────────────────────────────── */
.btn {
  display: inline-flex; align-items: center; justify-content: center; gap: 8px;
  padding: 12px 22px; border-radius: var(--radius-md);
  font-size: 15px; font-weight: 600; letter-spacing: -0.005em;
  transition: transform var(--motion-fast) var(--ease), background var(--motion-base) var(--ease),
              box-shadow var(--motion-base) var(--ease), border-color var(--motion-base) var(--ease);
  white-space: nowrap; user-select: none;
}
.btn:focus-visible { outline: none; box-shadow: var(--focus-ring); }
.btn:active { transform: translateY(1px); }
.btn[disabled] { opacity: 0.45; cursor: not-allowed; }
.btn-primary {
  background: linear-gradient(180deg, var(--accent) 0%, var(--accent-2) 100%);
  color: white;
  box-shadow: 0 1px 0 rgba(255,255,255,0.2) inset, 0 8px 18px rgba(37,99,235,0.28);
}
.btn-primary:hover { box-shadow: 0 1px 0 rgba(255,255,255,0.25) inset, 0 12px 24px rgba(37,99,235,0.34); transform: translateY(-1px); }
.btn-secondary {
  background: var(--surface); color: var(--fg);
  border: 1px solid var(--border); box-shadow: var(--shadow-sm);
}
.btn-secondary:hover { border-color: var(--fg); }
.btn-ghost { background: transparent; color: var(--muted); padding: 8px 12px; }
.btn-ghost:hover { color: var(--fg); background: var(--surface-2); }
.btn-lg { padding: 16px 28px; font-size: 16px; border-radius: 18px; }
.btn-xl { padding: 18px 32px; font-size: 17px; border-radius: 20px; }

/* ── form fields ─────────────────────────────────────────── */
.field { display: flex; flex-direction: column; gap: 8px; }
.field label { font-size: 13px; color: var(--fg-2); font-weight: 500; }
.input {
  width: 100%; padding: 14px 16px;
  border: 1px solid var(--border); border-radius: var(--radius-md);
  background: var(--surface); color: var(--fg); font: inherit; font-size: 15px;
  transition: border-color var(--motion-base) var(--ease), box-shadow var(--motion-base) var(--ease);
}
.input:focus { outline: none; border-color: var(--accent); box-shadow: var(--focus-ring); }
.input::placeholder { color: var(--muted); }

/* segmented control */
.segmented {
  display: grid; grid-template-columns: 1fr 1fr; gap: 4px;
  padding: 4px; background: var(--surface-2);
  border: 1px solid var(--border); border-radius: var(--radius-md);
}
.segmented button {
  padding: 12px 16px; border-radius: 12px;
  font-size: 14px; font-weight: 600; color: var(--muted);
  transition: color var(--motion-base) var(--ease), background var(--motion-base) var(--ease);
}
.segmented button.is-active { background: var(--surface); color: var(--fg); box-shadow: var(--shadow-sm); }

/* chips */
.chips { display: flex; flex-wrap: wrap; gap: 8px; }
.chip {
  padding: 10px 16px; border-radius: var(--radius-pill);
  border: 1px solid var(--border); background: var(--surface); color: var(--muted);
  font-size: 14px; font-weight: 600;
  transition: all var(--motion-base) var(--ease);
  display: inline-flex; align-items: center; gap: 6px;
}
.chip:hover { border-color: var(--fg-2); color: var(--fg); }
.chip.is-active { background: var(--fg); color: var(--bg); border-color: var(--fg); box-shadow: 0 8px 18px rgba(16,24,40,0.18); }
.chip-dot { width: 6px; height: 6px; border-radius: 50%; background: currentColor; opacity: 0.6; }

/* pill */
.pill { display: inline-flex; align-items: center; gap: 6px; padding: 4px 10px; background: var(--accent-soft); color: var(--accent); border-radius: var(--radius-pill); font-family: var(--font-mono); font-size: 11px; font-weight: 600; letter-spacing: 0.04em; text-transform: uppercase; }
.pill-x { background: var(--player-x-soft); color: var(--player-x); }
.pill-o { background: var(--player-o-soft); color: var(--player-o); }

/* ── footer ──────────────────────────────────────────────── */
.pagefoot { padding-block: 36px; color: var(--muted); font-size: 13px; border-top: 1px solid var(--border-soft); margin-top: 64px; }

/* ── responsive helpers ──────────────────────────────────── */
@media (max-width: 720px) { .hide-on-phone { display: none; } }
@media (min-width: 721px) { .hide-on-desktop { display: none; } }

/* ── 3D scene ────────────────────────────────────────────── */
.scene-3d { perspective: 1500px; perspective-origin: 50% 30%; transform-style: preserve-3d; }
.tilt-3d {
  transform-style: preserve-3d;
  transform: rotateX(10deg);
  transition: transform 600ms var(--ease);
  will-change: transform;
}
@media (max-width: 720px) { .tilt-3d { transform: rotateX(4deg); } }

/* ── entrance animations ─────────────────────────────────── */
.fade-in { animation: fade-up 0.7s var(--ease) backwards; }
.fade-in-1 { animation-delay: 0.05s; }
.fade-in-2 { animation-delay: 0.15s; }
.fade-in-3 { animation-delay: 0.25s; }
.fade-in-4 { animation-delay: 0.35s; }
@keyframes fade-up {
  0%   { opacity: 0; transform: translateY(12px); }
  100% { opacity: 1; transform: translateY(0); }
}
@keyframes scale-in {
  0%   { opacity: 0; transform: scale(0.9); }
  100% { opacity: 1; transform: scale(1); }
}
@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after { animation-duration: 0.01ms !important; animation-iteration-count: 1 !important; transition-duration: 0.01ms !important; }
}

/* ════════════════════════════════════════════════════════════
   MENU PAGE
   ════════════════════════════════════════════════════════════ */
.menu-page { min-height: 100vh; display: flex; flex-direction: column; }
.menu-main { flex: 1; display: grid; grid-template-columns: 1fr 1.1fr; gap: 48px; align-items: start; padding-block: clamp(40px,6vw,80px); }
@media (max-width: 980px) { .menu-main { grid-template-columns: 1fr; gap: 32px; } }
.menu-left { position: sticky; top: 96px; display: flex; flex-direction: column; gap: 24px; }
@media (max-width: 980px) { .menu-left { position: static; } }
.menu-title { font-size: clamp(48px,7vw,92px); line-height: 0.95; letter-spacing: -0.04em; font-weight: 900; margin: 0; }
.menu-title .x-mark, .menu-title .o-mark { display: inline-block; font-family: var(--font-display); font-weight: 900; transform-style: preserve-3d; }
.menu-title .x-mark { background: linear-gradient(180deg, var(--player-x) 0%, var(--player-x-2) 100%); -webkit-background-clip: text; background-clip: text; color: transparent; transform: rotateZ(-6deg) translateY(-2px); }
.menu-title .o-mark { background: linear-gradient(180deg, var(--player-o) 0%, var(--player-o-2) 100%); -webkit-background-clip: text; background-clip: text; color: transparent; transform: rotateZ(6deg) translateY(2px); }
.menu-subtitle { color: var(--muted); font-size: 17px; max-width: 44ch; }
.menu-card { background: var(--surface); border: 1px solid var(--border); border-radius: var(--radius-xl); padding: 32px; box-shadow: var(--shadow-md); display: flex; flex-direction: column; gap: 24px; }
@media (max-width: 720px) { .menu-card { padding: 24px; border-radius: var(--radius-lg); } }
.menu-card h2 { font-size: 18px; font-weight: 700; margin: 0; display: flex; align-items: center; gap: 10px; }
.num-badge { width: 24px; height: 24px; border-radius: 50%; background: var(--fg); color: var(--bg); display: grid; place-items: center; font-size: 12px; font-weight: 700; font-family: var(--font-mono); }
.menu-grid-2 { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; }
@media (max-width: 560px) { .menu-grid-2 { grid-template-columns: 1fr; } }
.difficulty-row, .rounds-row { display: flex; flex-direction: column; gap: 10px; }
.label-row { display: flex; justify-content: space-between; align-items: baseline; font-size: 13px; color: var(--fg-2); font-weight: 500; }
.label-row .hint { color: var(--muted); font-size: 12px; font-family: var(--font-mono); }
.menu-cta-row { display: flex; gap: 12px; align-items: center; flex-wrap: wrap; }
.menu-cta-row .btn { flex: 1; min-width: 200px; }

/* history */
.history { background: var(--surface); border: 1px solid var(--border); border-radius: var(--radius-xl); padding: 24px; box-shadow: var(--shadow-sm); display: flex; flex-direction: column; gap: 16px; }
.history-head { display: flex; justify-content: space-between; align-items: center; }
.history-head h3 { font-size: 14px; font-weight: 600; color: var(--fg-2); display: flex; align-items: center; gap: 8px; }
.history-empty { color: var(--muted); font-size: 14px; text-align: center; padding: 24px 12px; border: 1px dashed var(--border); border-radius: var(--radius-md); }
.history-list { display: flex; flex-direction: column; }
.history-row { display: grid; grid-template-columns: auto 1fr auto; gap: 12px; padding: 12px 0; align-items: center; border-top: 1px solid var(--border-soft); }
.history-row:first-child { border-top: 0; }
.history-row .versus { display: inline-flex; align-items: center; gap: 6px; font-size: 14px; font-weight: 600; }
.history-row .versus .x { color: var(--player-x); }
.history-row .versus .o { color: var(--player-o); }
.history-row .score { font-family: var(--font-mono); font-variant-numeric: tabular-nums; font-size: 13px; color: var(--fg); font-weight: 600; }
.history-row .meta { font-family: var(--font-mono); font-size: 11px; color: var(--muted); }
.winner-badge { font-family: var(--font-mono); font-size: 10px; letter-spacing: 0.06em; text-transform: uppercase; padding: 2px 8px; border-radius: var(--radius-pill); background: var(--fg); color: var(--bg); font-weight: 700; }
.winner-badge.draw { background: var(--warn); color: white; }

/* ════════════════════════════════════════════════════════════
   GAME PAGE
   ════════════════════════════════════════════════════════════ */
.game-header-inner { display: grid; grid-template-columns: 1fr auto 1fr; align-items: center; gap: 16px; }
.back-btn { display: inline-flex; align-items: center; gap: 8px; padding: 8px 12px; border-radius: 10px; font-size: 13px; font-weight: 600; color: var(--muted); transition: color var(--motion-base) var(--ease), background var(--motion-base) var(--ease); }
.back-btn:hover { color: var(--fg); background: var(--surface-2); }
.game-rounds { display: inline-flex; align-items: center; gap: 6px; font-family: var(--font-mono); font-size: 12px; color: var(--muted); letter-spacing: 0.04em; text-transform: uppercase; font-weight: 600; }
.game-rounds .dots { display: inline-flex; gap: 4px; }
.dot { width: 6px; height: 6px; border-radius: 50%; background: var(--border); transition: background var(--motion-base) var(--ease); }
.dot.is-x { background: var(--player-x); }
.dot.is-o { background: var(--player-o); }
.dot.is-draw { background: var(--warn); }
.game-score { display: flex; gap: 12px; justify-content: flex-end; }
@media (max-width: 720px) { .game-header-inner { grid-template-columns: 1fr; gap: 12px; } .game-score { justify-content: center; } .game-rounds { justify-content: center; display: flex; } }
.score-card { display: flex; align-items: center; gap: 12px; padding: 8px 14px 8px 10px; border-radius: 14px; background: var(--surface); border: 1px solid var(--border); box-shadow: var(--shadow-sm); min-width: 130px; transition: transform var(--motion-base) var(--ease), box-shadow var(--motion-base) var(--ease), border-color var(--motion-base) var(--ease); }
.score-card.is-turn { transform: translateY(-2px); box-shadow: var(--shadow-md); }
.score-card.is-x.is-turn { border-color: var(--player-x); box-shadow: var(--shadow-glow-x); }
.score-card.is-o.is-turn { border-color: var(--player-o); box-shadow: var(--shadow-glow-o); }
.score-card .glyph { width: 36px; height: 36px; display: grid; place-items: center; border-radius: 10px; background: var(--surface-2); }
.score-card.is-x .glyph { background: var(--player-x-soft); }
.score-card.is-o .glyph { background: var(--player-o-soft); }
.score-card .glyph svg { width: 22px; height: 22px; }
.score-card .info { display: flex; flex-direction: column; gap: 1px; line-height: 1.1; }
.score-card .name { font-size: 13px; font-weight: 600; color: var(--fg); max-width: 100px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.score-card .score-num { font-family: var(--font-mono); font-variant-numeric: tabular-nums; font-size: 18px; font-weight: 700; color: var(--fg); letter-spacing: -0.01em; }
.score-card.is-x .score-num { color: var(--player-x); }
.score-card.is-o .score-num { color: var(--player-o); }
@media (max-width: 420px) { .score-card { min-width: 0; padding: 6px 10px 6px 8px; } .score-card .name { max-width: 64px; font-size: 12px; } .score-card .glyph { width: 28px; height: 28px; } .score-card .glyph svg { width: 16px; height: 16px; } .score-card .score-num { font-size: 16px; } }

.game-stage { flex: 1; display: flex; flex-direction: column; align-items: center; justify-content: center; padding-block: clamp(24px,4vw,48px); gap: 24px; }

.turn-pill { display: inline-flex; align-items: center; gap: 10px; padding: 10px 18px 10px 12px; border-radius: var(--radius-pill); background: var(--surface); border: 1px solid var(--border); box-shadow: var(--shadow-sm); font-size: 14px; font-weight: 500; color: var(--fg-2); transition: all var(--motion-base) var(--ease); }
.turn-pill .turn-glyph { width: 28px; height: 28px; display: grid; place-items: center; border-radius: 8px; background: var(--surface-2); }
.turn-pill.is-x { border-color: var(--player-x); }
.turn-pill.is-x .turn-glyph { background: var(--player-x-soft); }
.turn-pill.is-o { border-color: var(--player-o); }
.turn-pill.is-o .turn-glyph { background: var(--player-o-soft); }
.turn-pill .turn-name { font-weight: 700; color: var(--fg); }
.thinking { display: inline-flex; gap: 3px; }
.thinking-dot { width: 4px; height: 4px; border-radius: 50%; background: currentColor; animation: bounce 1.2s infinite var(--ease); }
.thinking-dot:nth-child(2) { animation-delay: 0.15s; }
.thinking-dot:nth-child(3) { animation-delay: 0.3s; }
@keyframes bounce { 0%,80%,100% { transform: scale(0.5); opacity: 0.4; } 40% { transform: scale(1); opacity: 1; } }

.board-wrap { position: relative; width: min(560px, 92vw); aspect-ratio: 1/1; }
.board { width: 100%; height: 100%; display: grid; grid-template-columns: repeat(3,1fr); grid-template-rows: repeat(3,1fr); gap: clamp(10px,1.6vw,16px); padding: clamp(10px,1.6vw,16px); background: var(--surface); border: 1px solid var(--border); border-radius: var(--radius-xl); box-shadow: var(--shadow-lg); position: relative; z-index: 2; transform-style: preserve-3d; }
.cell { position: relative; background: var(--surface-2); border: 1px solid var(--border-soft); border-radius: var(--radius-md); display: grid; place-items: center; cursor: pointer; transform-style: preserve-3d; transition: transform var(--motion-base) var(--ease), background var(--motion-base) var(--ease), border-color var(--motion-base) var(--ease), box-shadow var(--motion-base) var(--ease); overflow: hidden; }
.cell:not(.is-locked):not(.is-filled):hover { background: var(--surface); border-color: var(--border); transform: translateZ(12px); box-shadow: var(--shadow-md); }
.cell.is-hover-x:not(.is-filled):not(.is-locked) { background: var(--player-x-soft); border-color: var(--player-x); }
.cell.is-hover-o:not(.is-filled):not(.is-locked) { background: var(--player-o-soft); border-color: var(--player-o); }
.cell.is-filled { cursor: default; }
.cell.is-winning { animation: cell-pulse 1.6s var(--ease) infinite; }
.cell.is-winning.is-x { background: var(--player-x-soft); border-color: var(--player-x); }
.cell.is-winning.is-o { background: var(--player-o-soft); border-color: var(--player-o); }
.cell.is-locked { cursor: default; }
@keyframes cell-pulse { 0%,100% { box-shadow: 0 0 0 0 transparent; } 50% { box-shadow: 0 0 0 6px rgba(200,0,223,0.08); } }

.piece { width: 70%; height: 70%; display: grid; place-items: center; }
.piece svg { width: 100%; height: 100%; }
.piece.is-x { animation: place-x 0.45s var(--ease-spring) backwards; }
.piece.is-o { animation: place-o 0.45s var(--ease-spring) backwards; }
@keyframes place-x { 0% { opacity: 0; transform: rotateY(-180deg) scale(0.4); } 60% { opacity: 1; transform: rotateY(15deg) scale(1.1) translateZ(20px); } 100% { opacity: 1; transform: rotateY(0) scale(1); } }
@keyframes place-o { 0% { opacity: 0; transform: rotateX(-180deg) scale(0.4); } 60% { opacity: 1; transform: rotateX(15deg) scale(1.1) translateZ(20px); } 100% { opacity: 1; transform: rotateX(0) scale(1); } }

.win-line { position: absolute; inset: 0; pointer-events: none; z-index: 3; }
.win-line svg { width: 100%; height: 100%; overflow: visible; }
.win-line .line { stroke-dasharray: 200; stroke-dashoffset: 200; animation: draw-line 0.7s var(--ease) 0.2s forwards; }
@keyframes draw-line { to { stroke-dashoffset: 0; } }

.confetti-canvas { position: fixed; inset: 0; pointer-events: none; z-index: 50; }

/* round / match modals */
.round-overlay { position: fixed; inset: 0; background: rgba(16,24,40,0.45); backdrop-filter: blur(8px); display: grid; place-items: center; z-index: 40; padding: 24px; animation: overlay-fade 0.3s var(--ease) backwards; }
@keyframes overlay-fade { from { opacity: 0; } to { opacity: 1; } }
.round-modal { background: var(--surface); border-radius: var(--radius-xl); padding: 40px; max-width: 460px; width: 100%; text-align: center; box-shadow: var(--shadow-lg); border: 1px solid var(--border); animation: modal-pop 0.5s var(--ease-spring) 0.05s backwards; display: flex; flex-direction: column; gap: 16px; align-items: center; }
.match-modal { max-width: 520px; }
@keyframes modal-pop { 0% { opacity: 0; transform: scale(0.85) translateY(20px) rotateX(15deg); } 100% { opacity: 1; transform: scale(1) translateY(0) rotateX(0); } }
.result-eyebrow { font-family: var(--font-mono); font-size: 11px; letter-spacing: 0.16em; text-transform: uppercase; color: var(--muted); font-weight: 600; }
.result-title { font-size: clamp(28px,4vw,40px); line-height: 1.05; letter-spacing: -0.025em; font-weight: 800; margin: 0; }
.result-title.is-x { color: var(--player-x); }
.result-title.is-o { color: var(--player-o); }
.result-glyph { width: 80px; height: 80px; display: grid; place-items: center; border-radius: 24px; margin: 8px 0; animation: glyph-bob 2.4s var(--ease) infinite; }
.result-glyph.is-x { background: var(--player-x-soft); box-shadow: var(--shadow-glow-x); }
.result-glyph.is-o { background: var(--player-o-soft); box-shadow: var(--shadow-glow-o); }
.result-glyph.is-draw { background: rgba(245,158,11,0.14); box-shadow: 0 0 0 1px rgba(245,158,11,0.3), 0 12px 28px rgba(245,158,11,0.18); }
.result-glyph svg { width: 50px; height: 50px; }
@keyframes glyph-bob { 0%,100% { transform: translateY(0) rotate(0); } 50% { transform: translateY(-8px) rotate(-3deg); } }
.result-sub { color: var(--muted); font-size: 15px; margin: 0; }
.modal-actions { display: flex; gap: 8px; margin-top: 12px; flex-wrap: wrap; justify-content: center; }
.modal-actions .btn { min-width: 140px; }
.trophy { font-size: 56px; line-height: 1; filter: drop-shadow(0 8px 12px rgba(245,158,11,0.4)); animation: glyph-bob 2.4s var(--ease) infinite; margin-bottom: 8px; }
.match-stats { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; width: 100%; margin-top: 8px; }
.match-stat { background: var(--surface-2); border: 1px solid var(--border-soft); border-radius: var(--radius-md); padding: 16px; text-align: center; }
.match-stat .stat-num { font-family: var(--font-mono); font-size: 32px; font-weight: 700; font-variant-numeric: tabular-nums; letter-spacing: -0.02em; line-height: 1; }
.match-stat.x .stat-num { color: var(--player-x); }
.match-stat.o .stat-num { color: var(--player-o); }
.match-stat .stat-name { font-size: 12px; color: var(--muted); font-weight: 500; margin-top: 6px; }

/* ════════════════════════════════════════════════════════════
   LAUNCHER PAGE
   ════════════════════════════════════════════════════════════ */
.launcher { min-height: 100vh; display: flex; flex-direction: column; }
.launcher-hero { flex: 1; display: grid; grid-template-columns: 1.1fr 1fr; gap: 48px; align-items: center; padding-block: clamp(40px,6vw,96px); }
@media (max-width: 920px) { .launcher-hero { grid-template-columns: 1fr; } }
.launcher-left { display: flex; flex-direction: column; gap: 24px; }
.launcher-title { font-size: clamp(64px,9vw,132px); line-height: 0.9; letter-spacing: -0.05em; font-weight: 900; margin: 0; }
.launcher-title .x-mark, .launcher-title .o-mark { display: inline-block; font-family: var(--font-display); font-weight: 900; background-clip: text; -webkit-background-clip: text; color: transparent; }
.launcher-title .x-mark { background-image: linear-gradient(180deg, var(--player-x) 0%, var(--player-x-2) 100%); transform: rotateZ(-8deg); }
.launcher-title .o-mark { background-image: linear-gradient(180deg, var(--player-o) 0%, var(--player-o-2) 100%); transform: rotateZ(8deg); }
.launcher-tagline { font-size: clamp(18px,1.8vw,22px); color: var(--muted); max-width: 48ch; margin: 0; }
.launcher-cta { display: flex; gap: 12px; flex-wrap: wrap; margin-top: 8px; }
.launcher-stats { display: grid; grid-template-columns: repeat(4,1fr); margin-top: 32px; border: 1px solid var(--border-soft); border-radius: var(--radius-lg); background: color-mix(in oklch, var(--surface) 60%, transparent); backdrop-filter: blur(8px); overflow: hidden; }
@media (max-width: 720px) { .launcher-stats { grid-template-columns: repeat(2,1fr); } }
.launcher-stat { display: flex; flex-direction: column; gap: 4px; padding: 16px 20px; border-left: 1px solid var(--border-soft); }
.launcher-stat:first-child { border-left: 0; }
@media (max-width: 720px) { .launcher-stat { border-left: 0; border-top: 1px solid var(--border-soft); } .launcher-stat:nth-child(-n+2) { border-top: 0; } }
.launcher-stat .stat-num { font-family: var(--font-mono); font-variant-numeric: tabular-nums; font-size: 22px; font-weight: 700; letter-spacing: -0.02em; line-height: 1; color: var(--fg); }
.launcher-stat .stat-label { font-size: 12px; color: var(--muted); text-transform: uppercase; letter-spacing: 0.06em; font-weight: 500; }
.feature-row { display: grid; grid-template-columns: repeat(3,1fr); gap: 16px; margin-top: 24px; }
@media (max-width: 720px) { .feature-row { grid-template-columns: 1fr; } }
.feature-cell { display: flex; flex-direction: column; gap: 8px; padding: 16px; border: 1px solid var(--border-soft); border-radius: var(--radius-md); background: color-mix(in oklch, var(--surface) 70%, transparent); backdrop-filter: blur(8px); }
.feature-cell .feature-mark { width: 32px; height: 32px; border-radius: 8px; display: grid; place-items: center; background: var(--surface); border: 1px solid var(--border); color: var(--accent); }
.feature-cell h4 { font-size: 14px; font-weight: 600; margin: 0; }
.feature-cell p { font-size: 13px; color: var(--muted); margin: 0; }
.launcher-right { display: flex; flex-direction: column; gap: 20px; align-items: stretch; }
.screen-card { background: var(--surface); border: 1px solid var(--border); border-radius: var(--radius-xl); padding: 16px; box-shadow: var(--shadow-md); display: flex; flex-direction: column; gap: 12px; transition: transform var(--motion-base) var(--ease), box-shadow var(--motion-base) var(--ease); overflow: hidden; }
.screen-card:hover { transform: translateY(-4px) rotateX(2deg); box-shadow: var(--shadow-lg); }
.screen-card .label { display: flex; justify-content: space-between; align-items: center; padding-inline: 4px; }
.screen-card .label .num { font-family: var(--font-mono); font-size: 12px; color: var(--muted); font-weight: 600; }
.screen-card .label h3 { font-size: 16px; font-weight: 700; }
.screen-card .label .arrow { display: inline-flex; align-items: center; gap: 4px; font-size: 13px; font-weight: 600; color: var(--accent); }
.screen-card .preview { width: 100%; aspect-ratio: 16/10; border-radius: var(--radius-md); border: 1px solid var(--border-soft); background: linear-gradient(135deg, var(--player-x-soft), var(--player-o-soft)); position: relative; overflow: hidden; }
.preview-menu { display: grid; grid-template-rows: 1fr 1fr 1fr; gap: 6px; padding: 14px; height: 100%; }
.preview-menu .bar { background: var(--surface); border-radius: 8px; border: 1px solid var(--border-soft); display: flex; align-items: center; gap: 6px; padding: 0 10px; font-size: 10px; color: var(--muted); font-family: var(--font-mono); font-weight: 600; }
.preview-menu .bar::before { content: ''; width: 8px; height: 8px; border-radius: 50%; background: var(--border); }
.preview-menu .bar.x::before { background: var(--player-x); }
.preview-menu .bar.o::before { background: var(--player-o); }
.preview-menu .bar.accent::before { background: var(--accent); }
.preview-menu .bar.full { background: var(--accent); color: white; }
.preview-menu .bar.full::before { display: none; }
.preview-game { display: grid; place-items: center; padding: 16px; height: 100%; }
.mini-board { width: 70%; aspect-ratio: 1/1; display: grid; grid-template-columns: repeat(3,1fr); grid-template-rows: repeat(3,1fr); gap: 4px; padding: 4px; background: var(--surface); border-radius: 8px; border: 1px solid var(--border-soft); }
.mini-cell { background: var(--surface-2); border-radius: 4px; display: grid; place-items: center; font-size: 12px; font-weight: 800; font-family: var(--font-display); }
.mini-cell.x { color: var(--player-x); }
.mini-cell.o { color: var(--player-o); }
```

- [ ] **Step 2: Update +layout.svelte to load Inter font**

```svelte
<!-- src/routes/+layout.svelte -->
<script lang="ts">
  import './layout.css';
  let { children } = $props();
</script>

<svelte:head>
  <title>Tic Tac Toe</title>
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin="anonymous" />
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800;900&display=swap" rel="stylesheet" />
</svelte:head>

{@render children()}
```

- [ ] **Step 3: Verify dev server starts**

```bash
pnpm dev
```

Expected: Server running at `http://localhost:5173`, no build errors. Open the URL in a browser — you should see a blank page (the stub will be replaced next task).

- [ ] **Step 4: Commit**

```bash
git add src/routes/layout.css src/routes/+layout.svelte svelte.config.js
git commit -m "feat: port design system CSS as global stylesheet"
```

---

## Task 5: TopNav Component + Launcher Page

**Files:**
- Create: `src/lib/components/TopNav.svelte`
- Modify: `src/routes/+page.svelte`

- [ ] **Step 1: Create TopNav component**

```svelte
<!-- src/lib/components/TopNav.svelte -->
<script lang="ts">
  interface Props {
    rightHref?: string;
    rightLabel?: string;
    rightVariant?: 'primary' | 'secondary';
    showNav?: boolean;
  }
  let {
    rightHref = '/menu',
    rightLabel = 'Play →',
    rightVariant = 'primary',
    showNav = true,
  }: Props = $props();
</script>

<header class="topnav">
  <div class="container topnav-inner">
    <a href="/" class="brand">
      <span class="brand-mark">XO</span>
      <span>Tic&nbsp;Tac&nbsp;Toe</span>
    </a>
    {#if showNav}
      <nav style="display: flex; gap: 20px; font-size: 14px; font-weight: 500; color: var(--muted);">
        <slot name="nav" />
      </nav>
    {/if}
    <a class="btn btn-{rightVariant}" href={rightHref}>{rightLabel}</a>
  </div>
</header>
```

- [ ] **Step 2: Implement the Launcher page**

```svelte
<!-- src/routes/+page.svelte -->
<script lang="ts">
  import { onMount } from 'svelte';
  import TopNav from '$lib/components/TopNav.svelte';
  import { loadState } from '$lib/game/store.js';
  import type { GameStats } from '$lib/game/types.js';

  let stats = $state<GameStats | null>(null);

  onMount(() => {
    const s = loadState().stats;
    if (s.played > 0) stats = s;
  });

  const SAMPLE_BOARD = ['X', null, 'O', null, 'X', null, null, 'O', 'X'];
</script>

<svelte:head>
  <title>Tic Tac Toe — play in the browser</title>
  <meta name="description" content="A modern, interactive tic-tac-toe game — play vs a friend or the computer, with 3D board and animated moves." />
</svelte:head>

<TopNav>
  <svelte:fragment slot="nav">
    <a href="#how" class="hide-on-phone">How it plays</a>
  </svelte:fragment>
</TopNav>

<main class="launcher">
  <section class="container launcher-hero">
    <div class="launcher-left fade-in fade-in-1">
      <span class="eyebrow">3D · animated · offline</span>
      <h1 class="launcher-title">
        <span class="x-mark">X</span><span class="o-mark">O</span><br />
        Tic&nbsp;Tac&nbsp;Toe,<br />redrawn.
      </h1>
      <p class="launcher-tagline">
        The classic game, rebuilt for the modern web. Play a quick round against the computer, or sit down for a best-of-five with a friend on the same device.
      </p>
      <div class="launcher-cta">
        <a class="btn btn-primary btn-xl" href="/menu">Start a match →</a>
        <a class="btn btn-secondary btn-xl" href="/game">Jump to board</a>
      </div>

      {#if stats}
        <div class="launcher-stats">
          <div class="launcher-stat">
            <span class="stat-num">{stats.played}</span>
            <span class="stat-label">matches played</span>
          </div>
          <div class="launcher-stat">
            <span class="stat-num" style="color: var(--player-x);">{stats.xWins}</span>
            <span class="stat-label">X wins</span>
          </div>
          <div class="launcher-stat">
            <span class="stat-num" style="color: var(--player-o);">{stats.oWins}</span>
            <span class="stat-label">O wins</span>
          </div>
          <div class="launcher-stat">
            <span class="stat-num" style="color: var(--warn);">{stats.draws}</span>
            <span class="stat-label">draws</span>
          </div>
        </div>
      {/if}
    </div>

    <div class="launcher-right fade-in fade-in-2">
      <a href="/menu" class="screen-card">
        <div class="label">
          <span class="num">01</span>
          <h3>Match setup</h3>
          <span class="arrow">Open →</span>
        </div>
        <div class="preview preview-menu">
          <div class="bar x">X · Player</div>
          <div class="bar o">O · Computer</div>
          <div class="bar accent">Best of 5</div>
          <div class="bar">Medium difficulty</div>
          <div class="bar">Player 1</div>
          <div class="bar full">Start Game →</div>
        </div>
      </a>

      <a href="/game" class="screen-card">
        <div class="label">
          <span class="num">02</span>
          <h3>3D board</h3>
          <span class="arrow">Open →</span>
        </div>
        <div class="preview preview-game">
          <div class="mini-board">
            {#each SAMPLE_BOARD as cell}
              <div class="mini-cell {cell?.toLowerCase() ?? ''}">{cell ?? ''}</div>
            {/each}
          </div>
        </div>
      </a>
    </div>
  </section>

  <section class="container" id="how" style="padding-block: 32px 64px;">
    <div class="feature-row">
      <div class="feature-cell">
        <div class="feature-mark">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" width="16" height="16">
            <rect x="3" y="3" width="18" height="18" rx="4"/>
            <path d="M9 9l6 6M15 9l-6 6"/>
          </svg>
        </div>
        <h4>Solo or pass-and-play</h4>
        <p>Pick one-player against the computer, or two players sharing the same screen.</p>
      </div>
      <div class="feature-cell">
        <div class="feature-mark">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" width="16" height="16">
            <path d="M12 2v6M12 22v-6M2 12h6M22 12h-6"/>
            <circle cx="12" cy="12" r="3"/>
          </svg>
        </div>
        <h4>Three AI difficulties</h4>
        <p>Easy for a casual game, Medium for a fair match, Hard for a perfect minimax opponent.</p>
      </div>
      <div class="feature-cell">
        <div class="feature-mark">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" width="16" height="16">
            <path d="M3 12c3-6 9-6 12 0s9 6 6 0"/>
            <circle cx="12" cy="12" r="2" fill="currentColor"/>
          </svg>
        </div>
        <h4>3D board, animated</h4>
        <p>Pieces rotate into place, the winning line draws across, and confetti celebrates the round.</p>
      </div>
    </div>
  </section>

  <footer class="pagefoot">
    <div class="container row-between">
      <span>© Tic Tac Toe · 2026</span>
      <span class="meta">Built for the browser · no install · saves locally</span>
    </div>
  </footer>
</main>
```

- [ ] **Step 3: Verify in browser**

```bash
pnpm dev
```

Open `http://localhost:5173`. Verify:
- Gradient background loads
- XO brand mark in nav
- Large "XO / Tic Tac Toe, redrawn." title with colored letters
- Two screen preview cards link to /menu and /game
- Three feature cells in the "How it plays" section
- Footer renders

- [ ] **Step 4: Commit**

```bash
git add src/lib/components/TopNav.svelte src/routes/+page.svelte
git commit -m "feat: launcher page with stats strip and screen preview cards"
```

---

## Task 6: Menu Page

**Files:**
- Create: `src/routes/menu/+page.svelte`

- [ ] **Step 1: Create the menu page**

```svelte
<!-- src/routes/menu/+page.svelte -->
<script lang="ts">
  import { onMount } from 'svelte';
  import { goto } from '$app/navigation';
  import TopNav from '$lib/components/TopNav.svelte';
  import { loadState, saveState, stashMatch } from '$lib/game/store.js';
  import { newMatch, difficultyLabel, formatRelative } from '$lib/game/core.js';
  import type { Difficulty, GameMode, HistoryEntry } from '$lib/game/types.js';

  let mode = $state<GameMode>('1p');
  let difficulty = $state<Difficulty>('medium');
  let rounds = $state(5);
  let nameX = $state('Player 1');
  let nameO = $state('Player 2');
  let history = $state<HistoryEntry[]>([]);
  let starting = $state(false);

  const ROUND_OPTIONS = [1, 3, 5, 7, 9];
  const DIFFICULTY_OPTIONS: Difficulty[] = ['easy', 'medium', 'hard'];

  onMount(() => {
    const s = loadState();
    mode = s.settings.lastMode;
    difficulty = s.settings.lastDifficulty;
    rounds = s.settings.lastRounds;
    nameX = s.settings.lastNames.x;
    nameO = s.settings.lastNames.o === 'Computer' ? 'Player 2' : s.settings.lastNames.o;
    history = s.history;
  });

  function persistDraft() {
    const s = loadState();
    s.settings.lastMode = mode;
    s.settings.lastDifficulty = difficulty;
    s.settings.lastRounds = rounds;
    s.settings.lastNames = { x: nameX || 'Player 1', o: nameO || 'Player 2' };
    saveState(s);
  }

  function setMode(m: GameMode) { mode = m; persistDraft(); }
  function setDifficulty(d: Difficulty) { difficulty = d; persistDraft(); }
  function setRounds(r: number) { rounds = r; persistDraft(); }

  function startMatch() {
    starting = true;
    const match = newMatch({
      mode,
      difficulty,
      rounds,
      names: {
        x: (nameX || 'Player 1').trim() || 'Player 1',
        o: mode === '1p' ? 'Computer' : ((nameO || 'Player 2').trim() || 'Player 2'),
      },
    });
    stashMatch(match);
    setTimeout(() => goto('/game'), 140);
  }

  function clearHistory() {
    const s = loadState();
    s.history = [];
    s.stats = { played: 0, xWins: 0, oWins: 0, draws: 0 };
    saveState(s);
    history = [];
  }
</script>

<svelte:head>
  <title>Match setup · Tic Tac Toe</title>
  <meta name="description" content="Set up your tic-tac-toe match: choose mode, names, AI difficulty, and rounds." />
</svelte:head>

<TopNav rightHref="/" rightLabel="← Back" rightVariant="secondary" showNav={false} />

<main class="menu-page">
  <div class="container menu-main">
    <!-- Left: branding + history -->
    <div class="menu-left fade-in fade-in-1">
      <span class="eyebrow">Step 1 · setup</span>
      <h1 class="menu-title"><span class="x-mark">X</span><span class="o-mark">O</span><br />set the rules.</h1>
      <p class="menu-subtitle">Pick a mode, set names, choose how many rounds. Everything else is automatic.</p>

      <section class="history fade-in fade-in-4" aria-label="Match history">
        <div class="history-head">
          <h3>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M12 8v4l3 2"/><circle cx="12" cy="12" r="9"/></svg>
            Recent matches
          </h3>
          {#if history.length > 0}
            <button class="btn btn-ghost" style="font-size: 12px; padding: 4px 8px;" onclick={clearHistory}>Clear</button>
          {/if}
        </div>

        {#if history.length === 0}
          <div class="history-empty">No matches yet. Your first game will appear here.</div>
        {:else}
          <div class="history-list">
            {#each history as h (h.id)}
              <div class="history-row">
                <span class="versus">
                  <span class="x">{h.names.x.slice(0, 8)}</span>
                  <span style="color: var(--muted);">vs</span>
                  <span class="o">{h.names.o.slice(0, 8)}</span>
                </span>
                <span class="meta">{difficultyLabel(h.difficulty)} · {h.rounds} {h.rounds === 1 ? 'round' : 'rounds'} · {formatRelative(h.ts)}</span>
                <span class="winner-badge {h.winner === 'draw' ? 'draw' : ''}">
                  {h.winner === 'draw' ? 'Draw' : h.winner === 'X' ? `${h.names.x.slice(0, 8)} won` : `${h.names.o.slice(0, 8)} won`}
                </span>
              </div>
            {/each}
          </div>
        {/if}
      </section>
    </div>

    <!-- Right: setup card -->
    <section class="menu-card fade-in fade-in-2" aria-label="Match setup">
      <div>
        <h2><span class="num-badge">1</span>Mode</h2>
        <div class="segmented" role="tablist" aria-label="Game mode" style="margin-top: 12px;">
          {#each [{ value: '1p', label: '1 Player' }, { value: '2p', label: '2 Players' }] as opt (opt.value)}
            <button
              type="button"
              role="tab"
              class:is-active={mode === opt.value}
              aria-pressed={mode === opt.value}
              onclick={() => setMode(opt.value as GameMode)}
            >{opt.label}</button>
          {/each}
        </div>
      </div>

      <div>
        <h2><span class="num-badge">2</span>Players</h2>
        <div class="menu-grid-2" style="margin-top: 12px;">
          <div class="field">
            <label for="name-x">{mode === '1p' ? 'Your name' : 'Player 1 name'}</label>
            <input id="name-x" class="input" type="text" maxlength="20" placeholder="e.g. Alex"
              bind:value={nameX} oninput={persistDraft} />
          </div>
          {#if mode === '2p'}
            <div class="field">
              <label for="name-o">Player 2 name</label>
              <input id="name-o" class="input" type="text" maxlength="20" placeholder="e.g. Sam"
                bind:value={nameO} oninput={persistDraft} />
            </div>
          {:else}
            <div class="field">
              <label>Computer</label>
              <input class="input" type="text" value="Computer" disabled style="opacity: 0.5;" />
            </div>
          {/if}
        </div>
      </div>

      {#if mode === '1p'}
        <div>
          <div class="difficulty-row">
            <div class="label-row">
              <span>Computer difficulty</span>
              <span class="hint">Affects AI strategy</span>
            </div>
            <div class="chips" role="radiogroup" aria-label="AI difficulty" style="margin-top: 10px;">
              {#each DIFFICULTY_OPTIONS as d (d)}
                <button
                  type="button"
                  class="chip"
                  class:is-active={difficulty === d}
                  role="radio"
                  aria-pressed={difficulty === d}
                  onclick={() => setDifficulty(d)}
                >
                  <span class="chip-dot"></span>{difficultyLabel(d)}
                </button>
              {/each}
            </div>
          </div>
        </div>
      {/if}

      <div>
        <div class="rounds-row">
          <div class="label-row">
            <span>Number of rounds</span>
            <span class="hint">Best-of — first to majority wins</span>
          </div>
          <div class="chips" role="radiogroup" aria-label="Number of rounds" style="margin-top: 10px;">
            {#each ROUND_OPTIONS as r (r)}
              <button
                type="button"
                class="chip"
                class:is-active={rounds === r}
                role="radio"
                aria-pressed={rounds === r}
                onclick={() => setRounds(r)}
              >{r}</button>
            {/each}
          </div>
        </div>
      </div>

      <div class="menu-cta-row" style="margin-top: 4px;">
        <button
          class="btn btn-primary btn-lg"
          type="button"
          disabled={starting}
          onclick={startMatch}
        >
          {starting ? 'Loading…' : 'Start match'}
          {#if !starting}
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M5 12h14M13 5l7 7-7 7"/></svg>
          {/if}
        </button>
      </div>
    </section>
  </div>
</main>
```

- [ ] **Step 2: Verify in browser**

Navigate to `http://localhost:5173/menu`:
- Mode toggle switches between 1P / 2P
- In 1P mode: difficulty chips visible, Player 2 field shows "Computer" (disabled)
- In 2P mode: difficulty chips hidden, Player 2 field is editable
- Rounds chips work; selected chip is dark
- "Start match" button navigates to `/game` (will show fallback for now)
- History section shows "No matches yet" when empty

- [ ] **Step 3: Commit**

```bash
git add src/routes/menu/+page.svelte
git commit -m "feat: match setup menu with mode selector, player names, difficulty, rounds, and history"
```

---

## Task 7: Game Page — Board + State

**Files:**
- Create: `src/routes/game/+page.svelte`

This is the largest page. It is split into scaffold + logic + modals in the steps below but lives in one file.

- [ ] **Step 1: Create the game page scaffold**

```svelte
<!-- src/routes/game/+page.svelte -->
<script lang="ts">
  import { onMount, tick } from 'svelte';
  import { goto } from '$app/navigation';
  import { readMatch, saveState, loadState, stashMatch, recordMatch } from '$lib/game/store.js';
  import { emptyBoard, getWinner, pickAIMove, decideMatchWinner } from '$lib/game/core.js';
  import ConfettiCanvas from '$lib/components/ConfettiCanvas.svelte';
  import type { Board, Match, Player, RoundOutcome } from '$lib/game/types.js';

  // ── state ────────────────────────────────────────────────
  let match = $state<Match | null>(null);
  let board = $state<Board>(emptyBoard());
  let current = $state<Player>('X');
  let locked = $state(false);
  let roundOver = $state(false);
  let roundResult = $state<RoundOutcome | null>(null);
  let winningLine = $state<[number, number, number] | null>(null);
  let overlayType = $state<'round' | 'match' | null>(null);

  // ── confetti ─────────────────────────────────────────────
  let confettiRef = $state<{ fire: (winner: RoundOutcome) => void } | null>(null);

  // ── DOM refs for win line ────────────────────────────────
  let boardEl = $state<HTMLDivElement | null>(null);
  let cellEls = $state<(HTMLDivElement | null)[]>(new Array(9).fill(null));
  let winLineSvg = $state<SVGSVGElement | null>(null);

  // ── SVG glyphs ──────────────────────────────────────────
  const GLYPH_X = `<svg viewBox="0 0 100 100" fill="none" stroke="url(#cellXGrad)" stroke-width="14" stroke-linecap="round"><path d="M22 22 L78 78 M78 22 L22 78"/><defs><linearGradient id="cellXGrad" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#E040FB"/><stop offset="1" stop-color="#9C27B0"/></linearGradient></defs></svg>`;
  const GLYPH_O = `<svg viewBox="0 0 100 100" fill="none" stroke="url(#cellOGrad)" stroke-width="14"><circle cx="50" cy="50" r="32"/><defs><linearGradient id="cellOGrad" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#22D3EE"/><stop offset="1" stop-color="#0E7490"/></linearGradient></defs></svg>`;
  const ICON_X = `<svg viewBox="0 0 24 24" fill="none" stroke="url(#xGrad)" stroke-width="2.6" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/><defs><linearGradient id="xGrad" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#E040FB"/><stop offset="1" stop-color="#9C27B0"/></linearGradient></defs></svg>`;
  const ICON_O = `<svg viewBox="0 0 24 24" fill="none" stroke="url(#oGrad)" stroke-width="2.6" stroke-linecap="round"><circle cx="12" cy="12" r="6"/><defs><linearGradient id="oGrad" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#22D3EE"/><stop offset="1" stop-color="#0E7490"/></linearGradient></defs></svg>`;

  // ── derived ──────────────────────────────────────────────
  let isAIThinking = $derived(
    !!match && match.mode === '1p' && current === 'O' && locked && !roundOver
  );

  let turnName = $derived(match ? (current === 'X' ? match.names.x : match.names.o) : '');
  let turnMeta = $derived(() => {
    if (roundOver) return 'Round over';
    if (isAIThinking) return 'thinking';
    if (match?.mode === '1p' && current === 'O') return "computer's move";
    return current === 'X' ? 'your move' : `${match?.names.o}'s move`;
  });

  // ── init ─────────────────────────────────────────────────
  onMount(() => {
    const m = readMatch();
    if (!m) { goto('/menu'); return; }
    match = m;
    tick().then(() => { if (boardEl) boardEl.style.transform = 'rotateX(10deg)'; });
  });

  // ── game logic ───────────────────────────────────────────
  function onCellClick(i: number) {
    if (!match || locked || roundOver) return;
    if (board[i] !== null) return;
    if (match.mode === '1p' && current === 'O') return;
    makeMove(i, current);
  }

  function makeMove(i: number, player: Player) {
    const next = board.slice() as Board;
    next[i] = player;
    board = next;
    locked = true;

    const result = getWinner(board);
    if (result) { handleRoundEnd(result.player, result.line); return; }

    current = player === 'X' ? 'O' : 'X';

    if (match!.mode === '1p' && current === 'O') {
      scheduleAIMove();
    } else {
      locked = false;
    }
  }

  function scheduleAIMove() {
    const delay = 380 + Math.random() * 360;
    setTimeout(() => {
      if (roundOver || !match) return;
      const move = pickAIMove(board, 'O', match.difficulty);
      if (move >= 0) makeMove(move, 'O');
    }, delay);
  }

  function handleRoundEnd(player: RoundOutcome, line: [number, number, number] | null) {
    roundOver = true;
    roundResult = player;
    winningLine = line;
    locked = true;

    const m = match!;
    if (player === 'X') m.scores.x += 1;
    else if (player === 'O') m.scores.o += 1;
    else m.scores.draws += 1;
    m.roundResults = [...m.roundResults, player];
    match = { ...m };

    tick().then(renderWinLine);
    setTimeout(() => confettiRef?.fire(player), 320);

    const delay = m.mode === '1p' && player === 'O' ? 1200 : 900;
    setTimeout(() => {
      const matchWinner = decideMatchWinner(match!);
      if (matchWinner) {
        match!.winner = matchWinner;
        recordMatch(match as Match & { winner: NonNullable<Match['winner']> });
        overlayType = 'match';
      } else {
        overlayType = 'round';
      }
    }, delay);
  }

  function advanceRound() {
    overlayType = null;
    match = { ...match!, round: match!.round + 1 };
    board = emptyBoard();
    current = 'X';
    roundOver = false;
    roundResult = null;
    winningLine = null;
    locked = false;
    if (winLineSvg) winLineSvg.innerHTML = '';
  }

  function playAgain() {
    if (!match) return;
    const cfg = { mode: match.mode, difficulty: match.difficulty, rounds: match.rounds, names: match.names };
    stashMatch({ ...cfg, scores: { x: 0, o: 0, draws: 0 }, round: 1, roundResults: [], winner: null });
    goto('/game');
  }

  function renderWinLine() {
    if (!winningLine || !boardEl || !winLineSvg) return;
    const [a, , c] = winningLine;
    const cellA = cellEls[a];
    const cellC = cellEls[c];
    if (!cellA || !cellC) return;
    const br = boardEl.getBoundingClientRect();
    const ar = cellA.getBoundingClientRect();
    const cr = cellC.getBoundingClientRect();
    const x1 = ar.left + ar.width / 2 - br.left;
    const y1 = ar.top + ar.height / 2 - br.top;
    const x2 = cr.left + cr.width / 2 - br.left;
    const y2 = cr.top + cr.height / 2 - br.top;
    const stroke = roundResult === 'X' ? '#C800DF' : '#06b6d4';
    winLineSvg.setAttribute('viewBox', `0 0 ${br.width} ${br.height}`);
    winLineSvg.setAttribute('preserveAspectRatio', 'none');
    winLineSvg.innerHTML = `
      <defs><filter id="winGlow" x="-50%" y="-50%" width="200%" height="200%">
        <feGaussianBlur stdDeviation="6" result="b"/>
        <feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge>
      </filter></defs>
      <line class="line" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"
            stroke="${stroke}" stroke-width="10" stroke-linecap="round"
            filter="url(#winGlow)"/>`;
  }

  // ── 3D parallax ──────────────────────────────────────────
  let parallaxRaf: number | null = null;

  function onBoardMouseMove(e: MouseEvent) {
    if (parallaxRaf || !boardEl) return;
    parallaxRaf = requestAnimationFrame(() => {
      if (!boardEl) return;
      const rect = boardEl.getBoundingClientRect();
      const dx = (e.clientX - (rect.left + rect.width / 2)) / rect.width;
      const dy = (e.clientY - (rect.top + rect.height / 2)) / rect.height;
      boardEl.style.transition = 'transform 120ms var(--ease, ease)';
      boardEl.style.transform = `rotateX(${10 - dy * 7}deg) rotateY(${dx * 7}deg)`;
      parallaxRaf = null;
    });
  }

  function onBoardMouseLeave() {
    if (!boardEl) return;
    boardEl.style.transition = 'transform 600ms var(--ease, ease)';
    boardEl.style.transform = 'rotateX(10deg) rotateY(0deg)';
  }
</script>

<svelte:head>
  <title>Game · Tic Tac Toe</title>
</svelte:head>

{#if match}
<header class="topnav">
  <div class="container game-header-inner">
    <button class="back-btn" type="button" aria-label="Back to menu"
      onclick={() => { if (confirm('Quit the current match?')) goto('/menu'); }}>
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M19 12H5M12 19l-7-7 7-7"/></svg>
      Menu
    </button>

    <div class="game-rounds" aria-label="Round progress">
      <span>Round {match.round} of {match.rounds}</span>
      <span class="dots">
        {#each Array.from({length: match.rounds}, (_, i) => i) as i (i)}
          <span class="dot
            {match.roundResults[i] === 'X' ? 'is-x' : ''}
            {match.roundResults[i] === 'O' ? 'is-o' : ''}
            {match.roundResults[i] === 'draw' ? 'is-draw' : ''}
          "></span>
        {/each}
      </span>
    </div>

    <div class="game-score">
      <div class="score-card is-x" class:is-turn={current === 'X' && !roundOver}>
        <div class="glyph">{@html ICON_X}</div>
        <div class="info">
          <span class="name">{match.names.x}</span>
          <span class="score-num">{match.scores.x}</span>
        </div>
      </div>
      <div class="score-card is-o" class:is-turn={current === 'O' && !roundOver}>
        <div class="glyph">{@html ICON_O}</div>
        <div class="info">
          <span class="name">{match.names.o}</span>
          <span class="score-num">{match.scores.o}</span>
        </div>
      </div>
    </div>
  </div>
</header>

<main class="game-stage" style="min-height: calc(100vh - 65px);">
  <!-- Turn indicator -->
  <div class="turn-pill {current === 'X' ? 'is-x' : 'is-o'}" aria-live="polite">
    <span class="turn-glyph">{@html current === 'X' ? GLYPH_X : GLYPH_O}</span>
    <span>
      <span class="turn-name">{turnName}</span>
      · 
      {#if isAIThinking}
        <span class="thinking">
          <span class="thinking-dot"></span>
          <span class="thinking-dot"></span>
          <span class="thinking-dot"></span>
        </span>
        thinking
      {:else}
        {turnMeta()}
      {/if}
    </span>
  </div>

  <!-- Board -->
  <div class="board-wrap scene-3d"
    onmousemove={onBoardMouseMove}
    onmouseleave={onBoardMouseLeave}
    role="none">
    <div class="board tilt-3d" bind:this={boardEl}>
      {#each Array.from({length: 9}, (_, i) => i) as i (i)}
        {@const v = board[i]}
        {@const isWinning = winningLine?.includes(i) ?? false}
        <div
          bind:this={cellEls[i]}
          class="cell"
          class:is-filled={v !== null}
          class:is-locked={locked || roundOver}
          class:is-winning={isWinning}
          class:is-x={v === 'X' || (isWinning && roundResult === 'X')}
          class:is-o={v === 'O' || (isWinning && roundResult === 'O')}
          role="button"
          tabindex={v === null && !locked && !roundOver ? 0 : -1}
          aria-label="Cell {i + 1}{v ? `, ${v}` : ''}"
          onclick={() => onCellClick(i)}
          onkeydown={(e) => e.key === 'Enter' && onCellClick(i)}
          onmouseenter={(e) => {
            if (locked || roundOver || v !== null) return;
            (e.currentTarget as HTMLDivElement).classList.add(current === 'X' ? 'is-hover-x' : 'is-hover-o');
          }}
          onmouseleave={(e) => {
            (e.currentTarget as HTMLDivElement).classList.remove('is-hover-x', 'is-hover-o');
          }}
        >
          {#if v}
            <div class="piece is-{v.toLowerCase()}">{@html v === 'X' ? GLYPH_X : GLYPH_O}</div>
          {/if}
        </div>
      {/each}
    </div>

    <div class="win-line">
      <svg bind:this={winLineSvg}></svg>
    </div>
  </div>

  <p style="margin: 0; color: var(--muted); font-size: 13px; font-family: var(--font-mono); letter-spacing: 0.04em;">
    <kbd style="font-family: inherit; background: var(--surface-2); border: 1px solid var(--border); padding: 2px 6px; border-radius: 4px; font-size: 11px;">Tap</kbd>
    a cell to play
  </p>
</main>

<!-- Round/match end overlay -->
{#if overlayType}
  <div class="round-overlay" role="dialog" aria-modal="true">
    <div class="round-modal {overlayType === 'match' ? 'match-modal' : ''}">
      {#if overlayType === 'round'}
        {@const isDraw = roundResult === 'draw'}
        {@const winnerName = roundResult === 'X' ? match.names.x : match.names.o}
        <p class="result-eyebrow">Round {match.round} of {match.rounds}</p>
        <div class="result-glyph {isDraw ? 'is-draw' : roundResult === 'X' ? 'is-x' : 'is-o'}">
          {#if isDraw}
            <svg viewBox="0 0 100 100" fill="none" stroke="#b45309" stroke-width="12" stroke-linecap="round"><path d="M28 50 L42 64 L72 36"/></svg>
          {:else}
            {@html roundResult === 'X' ? GLYPH_X : GLYPH_O}
          {/if}
        </div>
        <h2 class="result-title {isDraw ? '' : roundResult === 'X' ? 'is-x' : 'is-o'}">
          {isDraw ? "It's a draw" : `${winnerName} wins`}
        </h2>
        <p class="result-sub">{isDraw ? 'No one takes this round.' : `Round ${match.round} goes to ${winnerName}.`}</p>
        <div class="modal-actions">
          <button class="btn btn-secondary" onclick={() => goto('/menu')}>Back to menu</button>
          <button class="btn btn-primary" onclick={advanceRound}>Next round →</button>
        </div>

      {:else if overlayType === 'match'}
        {@const isDraw = match.winner === 'draw'}
        {@const winnerName = match.winner === 'X' ? match.names.x : match.names.o}
        <p class="result-eyebrow">Match complete</p>
        <div class="trophy">{isDraw ? '🤝' : '🏆'}</div>
        <h2 class="result-title {isDraw ? '' : match.winner === 'X' ? 'is-x' : 'is-o'}">
          {isDraw ? 'Match drawn' : `${winnerName} takes the match`}
        </h2>
        <p class="result-sub">{match.roundResults.length} {match.roundResults.length === 1 ? 'round' : 'rounds'} played · Best of {match.rounds}</p>
        <div class="match-stats">
          <div class="match-stat x">
            <div class="stat-num">{match.scores.x}</div>
            <div class="stat-name">{match.names.x}</div>
          </div>
          <div class="match-stat o">
            <div class="stat-num">{match.scores.o}</div>
            <div class="stat-name">{match.names.o}</div>
          </div>
        </div>
        <div class="modal-actions">
          <button class="btn btn-secondary" onclick={() => goto('/menu')}>Main menu</button>
          <button class="btn btn-primary" onclick={playAgain}>Play again</button>
        </div>
      {/if}
    </div>
  </div>
{/if}

<ConfettiCanvas bind:this={confettiRef} />
{/if}
```

- [ ] **Step 2: Verify core game flow in browser**

Navigate to `/menu`, set up a 1P match, click "Start match". Verify:
- Board renders with 9 cells
- Clicking a cell places X with spin-in animation
- AI responds after ~400-700ms with O
- Score cards update
- Round dots fill as rounds complete
- Round-end modal appears with correct winner name and "Next round" button
- Match-end modal appears after someone wins majority rounds
- "Play again" resets the board correctly
- "Back to menu" returns to `/menu`

- [ ] **Step 3: Commit**

```bash
git add src/routes/game/+page.svelte
git commit -m "feat: game page with board, AI, round/match management, and modals"
```

---

## Task 8: ConfettiCanvas Component

**Files:**
- Create: `src/lib/components/ConfettiCanvas.svelte`

- [ ] **Step 1: Create ConfettiCanvas component**

```svelte
<!-- src/lib/components/ConfettiCanvas.svelte -->
<script lang="ts">
  import type { RoundOutcome } from '$lib/game/types.js';

  interface Piece {
    x: number; y: number;
    vx: number; vy: number;
    g: number; size: number;
    rot: number; vr: number;
    color: string; life: number;
  }

  let canvas = $state<HTMLCanvasElement | null>(null);
  let pieces: Piece[] = [];
  let rafId: number | null = null;

  export function fire(winner: RoundOutcome) {
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;

    const palette =
      winner === 'X' ? ['#C800DF','#E040FB','#9C27B0','#FFFFFF','#FF80F0'] :
      winner === 'O' ? ['#06b6d4','#22D3EE','#0E7490','#FFFFFF','#A5F3FC'] :
                       ['#F59E0B','#FCD34D','#FFFFFF','#FBBF24','#FDE68A'];

    const count = winner === 'draw' ? 80 : 140;
    const cx = window.innerWidth / 2;
    const cy = window.innerHeight / 2;

    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 6 + Math.random() * 9;
      pieces.push({
        x: cx + (Math.random() - 0.5) * 60,
        y: cy + (Math.random() - 0.5) * 60,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 6,
        g: 0.22 + Math.random() * 0.08,
        size: 6 + Math.random() * 8,
        rot: Math.random() * Math.PI * 2,
        vr: (Math.random() - 0.5) * 0.3,
        color: palette[Math.floor(Math.random() * palette.length)],
        life: 1,
      });
    }

    if (!rafId) tick(ctx);
  }

  function tick(ctx: CanvasRenderingContext2D) {
    if (!canvas) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    pieces = pieces.filter(p => p.life > 0 && p.y < canvas!.height + 40);
    for (const p of pieces) {
      p.vy += p.g; p.x += p.vx; p.y += p.vy;
      p.rot += p.vr; p.vx *= 0.992; p.life -= 0.004;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.fillStyle = p.color;
      ctx.globalAlpha = Math.max(0, p.life);
      ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.6);
      ctx.restore();
    }
    if (pieces.length) {
      rafId = requestAnimationFrame(() => tick(ctx));
    } else {
      rafId = null;
    }
  }
</script>

<canvas bind:this={canvas} class="confetti-canvas"></canvas>
```

- [ ] **Step 2: Verify confetti fires**

Play a game and win a round. Confetti should burst from the center and fall. For a draw, fewer pieces appear. The canvas sits above everything (z-index 50) and is pointer-events: none.

- [ ] **Step 3: Commit**

```bash
git add src/lib/components/ConfettiCanvas.svelte
git commit -m "feat: confetti canvas animation on round win"
```

---

## Task 9: Final Polish + Static Build

**Files:**
- Modify: `src/lib/index.ts`

- [ ] **Step 1: Update lib index**

```ts
// src/lib/index.ts
export * from './game/types.js';
export * from './game/core.js';
export * from './game/store.js';
```

- [ ] **Step 2: Run full test suite**

```bash
pnpm exec vitest run
```

Expected: All tests PASS (0 failures).

- [ ] **Step 3: Run type check**

```bash
pnpm check
```

Expected: 0 errors, 0 warnings.

- [ ] **Step 4: Build static output**

```bash
pnpm build
```

Expected: Build succeeds. Output in `.svelte-kit/output/` or `build/` directory. No errors.

- [ ] **Step 5: Preview the production build**

```bash
pnpm preview
```

Open the preview URL and perform the full golden path:
- [ ] Launcher page renders with gradient background
- [ ] "Start a match" navigates to `/menu`
- [ ] Set up 1P match: "Alex" vs Computer, Medium, 5 rounds
- [ ] Click "Start match" — navigates to `/game`
- [ ] Click cells; X pieces spin in, O (AI) responds with delay
- [ ] Round-end modal appears; click "Next round"
- [ ] Play to end of match; match-end modal shows correct winner and score breakdown
- [ ] Click "Play again" — new match starts
- [ ] Click "Main menu" — returns to `/menu` with history entry visible
- [ ] History entry shows correct player names, difficulty, and time

- [ ] **Step 6: Commit**

```bash
git add src/lib/index.ts
git commit -m "feat: complete tic-tac-toe SvelteKit app — all pages and animations"
```

---

## Self-Review Checklist

**Spec coverage:**

| Feature | Task |
|---------|------|
| 1P vs Computer | Task 7 (mode selector + AI) |
| 2P pass-and-play | Task 7 (mode === '2p') |
| Easy / Medium / Hard AI | Task 2 + Task 7 |
| Best-of-N rounds (1,3,5,7,9) | Task 6 + Task 7 |
| Player names | Task 6 |
| 3D board with tilt | Task 7 (parallax handlers) |
| Piece spin-in animations | Task 4 (CSS keyframes) |
| Win line SVG draw | Task 7 (renderWinLine) |
| Confetti | Task 8 |
| Round-end modal | Task 7 |
| Match-end modal | Task 7 |
| Match history (localStorage) | Task 3 + Task 6 |
| Stats strip on launcher | Task 5 |
| Responsive layout | Task 4 (CSS media queries) |
| Accessibility (aria, keyboard nav) | Task 7 (aria-label, tabindex, onkeydown) |
| Static export | Task 9 |

**Type consistency check:**
- `RoundOutcome` = `Player | 'draw'` used consistently across core.ts, store.ts, game page
- `Match.winner` is `RoundOutcome | null` — narrowed to non-null before calling `recordMatch`
- `Board` is a fixed-length tuple of 9 `Cell` values — used with `.slice() as Board` when cloning in AI functions
- `decideMatchWinner` returns `RoundOutcome | null` — null check before setting `overlayType = 'match'`

**No placeholders confirmed:** All steps contain actual code or explicit terminal commands.
