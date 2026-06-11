/* ============================================================
   tic-tac-toe — shared game core
   State, AI, persistence, helpers. No DOM. Works in browser only.
   ============================================================ */

(function (global) {
  "use strict";

  // ─── Storage ─────────────────────────────────────────────
  const STORAGE_KEY = "ttt:v1";

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return defaults();
      const parsed = JSON.parse(raw);
      return Object.assign(defaults(), parsed);
    } catch (e) {
      return defaults();
    }
  }

  function saveState(state) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (e) {
      /* noop */
    }
  }

  function defaults() {
    return {
      history: [],
      stats: { played: 0, xWins: 0, oWins: 0, draws: 0 },
      settings: { lastMode: "1p", lastDifficulty: "medium", lastRounds: 5, lastNames: { x: "Player 1", o: "Player 2" } },
    };
  }

  // ─── Board / game logic ─────────────────────────────────
  const LINES = [
    [0, 1, 2], [3, 4, 5], [6, 7, 8],
    [0, 3, 6], [1, 4, 7], [2, 5, 8],
    [0, 4, 8], [2, 4, 6],
  ];

  function emptyBoard() { return Array(9).fill(null); }

  function getWinner(board) {
    for (const line of LINES) {
      const [a, b, c] = line;
      if (board[a] && board[a] === board[b] && board[a] === board[c]) {
        return { player: board[a], line };
      }
    }
    if (board.every((c) => c !== null)) return { player: "draw", line: null };
    return null;
  }

  function availableMoves(board) {
    const moves = [];
    for (let i = 0; i < 9; i++) if (board[i] === null) moves.push(i);
    return moves;
  }

  // ─── AI ─────────────────────────────────────────────────
  // Easy: random
  function aiEasy(board) {
    const moves = availableMoves(board);
    if (moves.length === 0) return -1;
    return moves[Math.floor(Math.random() * moves.length)];
  }

  // Medium: take winning move if available; else block opponent's winning move;
  // else center > corner > side; else random.
  function aiMedium(board, player) {
    const opp = player === "X" ? "O" : "X";

    // 1. take winning move
    for (const m of availableMoves(board)) {
      const next = board.slice(); next[m] = player;
      if (getWinner(next)?.player === player) return m;
    }
    // 2. block opponent
    for (const m of availableMoves(board)) {
      const next = board.slice(); next[m] = opp;
      if (getWinner(next)?.player === opp) return m;
    }
    // 3. center
    if (board[4] === null) return 4;
    // 4. corner
    const corners = [0, 2, 6, 8].filter((i) => board[i] === null);
    if (corners.length) return corners[Math.floor(Math.random() * corners.length)];
    // 5. side
    const sides = [1, 3, 5, 7].filter((i) => board[i] === null);
    if (sides.length) return sides[Math.floor(Math.random() * sides.length)];
    return -1;
  }

  // Hard: minimax with depth penalty so quicker wins are preferred.
  function aiHard(board, player) {
    const opp = player === "X" ? "O" : "X";
    const result = minimax(board.slice(), player, opp, player, 0);
    return result.move;
  }

  function minimax(board, currentPlayer, aiPlayer, origPlayer, depth) {
    const winner = getWinner(board);
    if (winner) {
      if (winner.player === "draw") return { score: 0, move: -1 };
      if (winner.player === aiPlayer) return { score: 10 - depth, move: -1 };
      return { score: depth - 10, move: -1 };
    }
    const moves = availableMoves(board);
    const results = [];
    for (const m of moves) {
      board[m] = currentPlayer;
      const next = minimax(board, currentPlayer === "X" ? "O" : "X", aiPlayer, origPlayer, depth + 1);
      board[m] = null;
      results.push({ score: next.score, move: m });
    }
    const isMax = currentPlayer === aiPlayer;
    let best;
    if (isMax) {
      best = results[0];
      for (const r of results) if (r.score > best.score) best = r;
    } else {
      best = results[0];
      for (const r of results) if (r.score < best.score) best = r;
    }
    return best;
  }

  function pickAIMove(board, player, difficulty) {
    switch (difficulty) {
      case "easy":   return aiEasy(board);
      case "medium": return aiMedium(board, player);
      case "hard":   return aiHard(board, player);
      default:       return aiMedium(board, player);
    }
  }

  // ─── Match recording ─────────────────────────────────────
  function recordMatch(state, match) {
    const entry = {
      id: Date.now() + Math.random().toString(36).slice(2, 6),
      ts: Date.now(),
      mode: match.mode, // "1p" | "2p"
      difficulty: match.difficulty || null,
      rounds: match.rounds,
      names: match.names, // { x, o }
      scores: match.scores, // { x, o, draws }
      winner: match.winner, // "X" | "O" | "draw"
    };
    state.history = [entry, ...state.history].slice(0, 12);
    state.stats.played += 1;
    if (match.winner === "X") state.stats.xWins += 1;
    else if (match.winner === "O") state.stats.oWins += 1;
    else state.stats.draws += 1;
    saveState(state);
    return entry;
  }

  // ─── Match setup helpers ─────────────────────────────────
  function newMatch({ mode, difficulty, rounds, names }) {
    return {
      mode: mode || "1p",
      difficulty: difficulty || "medium",
      rounds: rounds || 5,
      names: {
        x: (names?.x || "Player 1").trim() || "Player 1",
        o: (names?.o || (mode === "1p" ? "Computer" : "Player 2")).trim() ||
           (mode === "1p" ? "Computer" : "Player 2"),
      },
      scores: { x: 0, o: 0, draws: 0 },
      round: 1,
      roundResults: [], // each: "X" | "O" | "draw"
      winner: null,
    };
  }

  function matchNeedsMore(match) {
    if (match.winner) return false;
    const target = Math.ceil(match.rounds / 2);
    if (match.scores.x >= target) return false;
    if (match.scores.o >= target) return false;
    return true;
  }

  function decideMatchWinner(match) {
    const target = Math.ceil(match.rounds / 2);
    if (match.scores.x >= target) return "X";
    if (match.scores.o >= target) return "O";
    if (match.roundResults.length >= match.rounds) {
      if (match.scores.x > match.scores.o) return "X";
      if (match.scores.o > match.scores.x) return "O";
      return "draw";
    }
    return null;
  }

  // ─── Match URL handoff ───────────────────────────────────
  // pass match config from menu to game
  const MATCH_KEY = "ttt:match";
  function stashMatch(match) {
    try { sessionStorage.setItem(MATCH_KEY, JSON.stringify(match)); } catch (e) {}
  }
  function readMatch() {
    try {
      const raw = sessionStorage.getItem(MATCH_KEY);
      if (!raw) return null;
      sessionStorage.removeItem(MATCH_KEY);
      return JSON.parse(raw);
    } catch (e) { return null; }
  }

  // ─── Misc helpers ────────────────────────────────────────
  function formatRelative(ts) {
    const diff = (Date.now() - ts) / 1000;
    if (diff < 60) return "just now";
    if (diff < 3600) return Math.floor(diff / 60) + "m ago";
    if (diff < 86400) return Math.floor(diff / 3600) + "h ago";
    if (diff < 604800) return Math.floor(diff / 86400) + "d ago";
    const d = new Date(ts);
    return d.toLocaleDateString(undefined, { month: "short", day: "numeric" });
  }

  function difficultyLabel(d) {
    return d === "easy" ? "Easy" : d === "medium" ? "Medium" : d === "hard" ? "Hard" : "—";
  }

  // ─── Export ──────────────────────────────────────────────
  Object.assign(global, {
    TTT: {
      loadState, saveState, defaults,
      emptyBoard, getWinner, availableMoves, LINES,
      pickAIMove,
      newMatch, matchNeedsMore, decideMatchWinner, recordMatch,
      stashMatch, readMatch,
      formatRelative, difficultyLabel,
    },
  });
})(window);
