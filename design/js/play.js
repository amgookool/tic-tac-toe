/* ============================================================
   tic-tac-toe — game screen logic
   ============================================================ */

(function () {
  "use strict";
  const {
    readMatch, saveState, loadState,
    emptyBoard, getWinner, pickAIMove, matchNeedsMore, decideMatchWinner, recordMatch,
    difficultyLabel,
  } = window.TTT;

  // ─── Match handoff ───────────────────────────────────────
  const match = readMatch();
  if (!match) {
    // No match configured — bounce to menu
    window.location.replace("menu.html");
    return;
  }

  // ─── Round / board state ─────────────────────────────────
  const state = {
    match,
    board: emptyBoard(),
    current: "X",                  // X always starts
    locked: false,                 // disables input while AI thinks
    roundOver: false,
    roundResult: null,             // "X" | "O" | "draw"
    winningLine: null,
  };

  // ─── DOM refs ────────────────────────────────────────────
  const $ = (s, r = document) => r.querySelector(s);

  const boardEl       = $("#board");
  const cells         = Array.from(boardEl.querySelectorAll(".cell"));
  const winLineSvg    = $("#win-line-svg");
  const scoreNameX    = $("#score-name-x");
  const scoreNameO    = $("#score-name-o");
  const scoreNumX     = $("#score-num-x");
  const scoreNumO     = $("#score-num-o");
  const cardX         = $("#score-card-x");
  const cardO         = $("#score-card-o");
  const turnPill      = $("#turn-pill");
  const turnName      = $("#turn-name");
  const turnGlyph     = $("#turn-glyph");
  const turnMeta      = $("#turn-meta");
  const roundsMeta    = $("#rounds-meta");
  const roundsDots    = $("#rounds-dots");
  const backBtn       = $("#back-btn");
  const overlay       = $("#round-overlay");
  const overlayInner  = $("#overlay-inner");

  // ─── SVG icons ───────────────────────────────────────────
  const ICONS = {
    X: `<svg viewBox="0 0 24 24" fill="none" stroke="url(#xGrad)" stroke-width="2.6" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>
        <defs><linearGradient id="xGrad" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#E040FB"/><stop offset="1" stop-color="#9C27B0"/></linearGradient></defs>`,
    O: `<svg viewBox="0 0 24 24" fill="none" stroke="url(#oGrad)" stroke-width="2.6" stroke-linecap="round"><circle cx="12" cy="12" r="6"/></svg>
        <defs><linearGradient id="oGrad" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#22D3EE"/><stop offset="1" stop-color="#0E7490"/></linearGradient></defs>`,
  };

  const GLYPHS = {
    X: `<svg viewBox="0 0 100 100" fill="none" stroke="url(#cellXGrad)" stroke-width="14" stroke-linecap="round"><path d="M22 22 L78 78 M78 22 L22 78"/><defs><linearGradient id="cellXGrad" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#E040FB"/><stop offset="1" stop-color="#9C27B0"/></linearGradient></defs></svg>`,
    O: `<svg viewBox="0 0 100 100" fill="none" stroke="url(#cellOGrad)" stroke-width="14"><circle cx="50" cy="50" r="32"/><defs><linearGradient id="cellOGrad" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#22D3EE"/><stop offset="1" stop-color="#0E7490"/></linearGradient></defs></svg>`,
  };

  // ─── Render ──────────────────────────────────────────────
  function renderBoard() {
    cells.forEach((cell, i) => {
      const v = state.board[i];
      cell.innerHTML = "";
      cell.classList.remove("is-filled", "is-locked", "is-winning", "is-hover-x", "is-hover-o", "is-x", "is-o");
      if (state.winningLine && state.winningLine.includes(i)) {
        cell.classList.add("is-winning");
        if (v) cell.classList.add("is-" + v.toLowerCase());
      }
      if (v) {
        const wrap = document.createElement("div");
        wrap.className = "piece is-" + v.toLowerCase();
        wrap.innerHTML = GLYPHS[v];
        cell.appendChild(wrap);
        cell.classList.add("is-filled", "is-locked", "is-" + v.toLowerCase());
      } else if (state.roundOver) {
        cell.classList.add("is-locked");
      }
    });
  }

  function renderScores() {
    scoreNameX.textContent = match.names.x;
    scoreNameO.textContent = match.names.o;
    scoreNumX.textContent = state.match.scores.x;
    scoreNumO.textContent = state.match.scores.o;
    cardX.classList.toggle("is-turn", state.current === "X" && !state.roundOver);
    cardO.classList.toggle("is-turn", state.current === "O" && !state.roundOver);
  }

  function renderTurn() {
    const isAI = match.mode === "1p" && state.current === "O";
    const thinking = state.locked && isAI;

    turnPill.classList.remove("is-x", "is-o", "is-thinking");
    turnPill.classList.add(state.current === "X" ? "is-x" : "is-o");
    if (thinking) turnPill.classList.add("is-thinking");

    turnName.textContent = state.current === "X" ? match.names.x : match.names.o;
    turnGlyph.innerHTML = GLYPHS[state.current];

    if (state.roundOver) {
      turnMeta.textContent = "Round over";
    } else if (thinking) {
      turnMeta.innerHTML = `<span class="thinking"><span class="thinking-dot"></span><span class="thinking-dot"></span><span class="thinking-dot"></span></span> thinking`;
    } else if (match.mode === "1p" && state.current === "O") {
      turnMeta.textContent = "computer's move";
    } else {
      turnMeta.textContent = state.current === "X" ? "your move" : `${match.names.o}'s move`;
    }
  }

  function renderRounds() {
    roundsMeta.textContent = `Round ${state.match.round} of ${state.match.rounds} · Best of ${state.match.rounds}`;
    roundsDots.innerHTML = "";
    for (let i = 0; i < state.match.rounds; i++) {
      const dot = document.createElement("span");
      dot.className = "dot";
      const result = state.match.roundResults[i];
      if (result === "X") dot.classList.add("is-x");
      else if (result === "O") dot.classList.add("is-o");
      else if (result === "draw") dot.classList.add("is-draw");
      roundsDots.appendChild(dot);
    }
  }

  function renderWinLine() {
    if (!state.winningLine) {
      winLineSvg.innerHTML = "";
      return;
    }
    const [a, , c] = state.winningLine;
    const cellA = cells[a];
    const cellC = cells[c];
    const boardRect = boardEl.getBoundingClientRect();
    const aRect = cellA.getBoundingClientRect();
    const cRect = cellC.getBoundingClientRect();
    const w = boardRect.width;
    const h = boardRect.height;
    const x1 = aRect.left + aRect.width / 2 - boardRect.left;
    const y1 = aRect.top + aRect.height / 2 - boardRect.top;
    const x2 = cRect.left + cRect.width / 2 - boardRect.left;
    const y2 = cRect.top + cRect.height / 2 - boardRect.top;
    const stroke = state.roundResult === "X" ? "#C800DF" : "#06b6d4";

    winLineSvg.setAttribute("viewBox", `0 0 ${w} ${h}`);
    winLineSvg.setAttribute("preserveAspectRatio", "none");
    winLineSvg.innerHTML = `
      <defs>
        <filter id="winGlow" x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="6" result="b"/>
          <feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge>
        </filter>
      </defs>
      <line class="line" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"
            stroke="${stroke}" stroke-width="10" stroke-linecap="round"
            filter="url(#winGlow)"/>
    `;
  }

  function render() {
    renderBoard();
    renderScores();
    renderTurn();
    renderRounds();
  }

  // ─── Interaction ─────────────────────────────────────────
  cells.forEach((cell) => {
    cell.addEventListener("click", () => {
      const i = Number(cell.dataset.index);
      onCellClick(i);
    });
    cell.addEventListener("mouseenter", () => {
      if (state.locked || state.roundOver) return;
      const v = state.board[Number(cell.dataset.index)];
      if (v !== null) return;
      cell.classList.add(state.current === "X" ? "is-hover-x" : "is-hover-o");
    });
    cell.addEventListener("mouseleave", () => {
      cell.classList.remove("is-hover-x", "is-hover-o");
    });
  });

  backBtn.addEventListener("click", () => {
    if (confirm("Quit the current match? Progress in this round will be lost.")) {
      window.location.href = "menu.html";
    }
  });

  function onCellClick(i) {
    if (state.locked || state.roundOver) return;
    if (state.board[i] !== null) return;
    // In 1P, player X is human; AI is O. Block human O clicks if it were ever the case.
    if (match.mode === "1p" && state.current === "O") return;
    makeMove(i, state.current);
  }

  function makeMove(i, player) {
    state.board[i] = player;
    state.locked = true;
    renderBoard();
    renderScores();
    renderTurn();

    const w = getWinner(state.board);
    if (w) {
      handleRoundEnd(w);
      return;
    }

    // swap turn
    state.current = player === "X" ? "O" : "X";

    if (match.mode === "1p" && state.current === "O" && !state.roundOver) {
      // stay locked while AI thinks
      renderScores();
      renderTurn();
      scheduleAIMove();
    } else {
      state.locked = false;
      renderScores();
      renderTurn();
    }
  }

  function scheduleAIMove() {
    state.locked = true;
    renderTurn();
    const delay = 380 + Math.random() * 360; // feels like thinking
    setTimeout(() => {
      if (state.roundOver) return;
      const move = pickAIMove(state.board, "O", match.difficulty);
      if (move >= 0) {
        makeMove(move, "O");
      }
    }, delay);
  }

  function handleRoundEnd(result) {
    state.roundOver = true;
    state.roundResult = result.player;
    state.winningLine = result.line;
    state.locked = true;

    if (result.player === "X") state.match.scores.x += 1;
    else if (result.player === "O") state.match.scores.o += 1;
    else state.match.scores.draws += 1;

    state.match.roundResults.push(result.player);

    render();
    // win line drawn after layout settles
    requestAnimationFrame(() => requestAnimationFrame(renderWinLine));

    setTimeout(() => {
      fireConfetti(result.player);
    }, 320);

    setTimeout(() => {
      const matchWinner = decideMatchWinner(state.match);
      if (matchWinner) {
        state.match.winner = matchWinner;
        showMatchEndModal(matchWinner);
      } else {
        showRoundEndModal(result);
      }
    }, match.mode === "1p" && result.player === "O" ? 1200 : 900);
  }

  // ─── Modals ──────────────────────────────────────────────
  function showRoundEndModal(result) {
    const isDraw = result.player === "draw";
    const winnerName = result.player === "X" ? match.names.x : match.names.o;
    const isX = result.player === "X";
    const nextRound = state.match.round + 1;
    const isAITurn = match.mode === "1p" && state.current === "O";

    overlayInner.innerHTML = `
      <p class="result-eyebrow">Round ${state.match.round} of ${state.match.rounds}</p>
      <div class="result-glyph ${isDraw ? "is-draw" : isX ? "is-x" : "is-o"}">
        ${isDraw ? `<svg viewBox="0 0 100 100" fill="none" stroke="#b45309" stroke-width="12" stroke-linecap="round"><path d="M28 50 L42 64 L72 36"/></svg>` : GLYPHS[result.player]}
      </div>
      <h2 class="result-title ${isDraw ? "" : isX ? "is-x" : "is-o"}">
        ${isDraw ? "It's a draw" : `${escape(winnerName)} wins`}
      </h2>
      <p class="result-sub">${isDraw ? "No one takes this round." : `Round ${state.match.round} goes to ${escape(winnerName)}.`}</p>
      <div class="actions">
        <button class="btn btn-secondary" data-action="menu">Back to menu</button>
        <button class="btn btn-primary" data-action="next">Next round →</button>
      </div>
    `;
    overlay.classList.add("is-open");
    overlay.querySelector("[data-action='next']").addEventListener("click", () => {
      overlay.classList.remove("is-open");
      advanceRound();
    });
    overlay.querySelector("[data-action='menu']").addEventListener("click", () => {
      window.location.href = "menu.html";
    });
  }

  function showMatchEndModal(winner) {
    const isDraw = winner === "draw";
    const winnerName = winner === "X" ? match.names.x : match.names.o;
    const isX = winner === "X";
    const totalRounds = state.match.roundResults.length;

    overlayInner.innerHTML = `
      <p class="result-eyebrow">Match complete</p>
      <div class="trophy">${isDraw ? "🤝" : "🏆"}</div>
      <h2 class="result-title ${isDraw ? "" : isX ? "is-x" : "is-o"}">
        ${isDraw ? "Match drawn" : `${escape(winnerName)} takes the match`}
      </h2>
      <p class="result-sub">${totalRounds} ${totalRounds === 1 ? "round" : "rounds"} played · Best of ${state.match.rounds}</p>
      <div class="match-stats">
        <div class="match-stat x">
          <div class="num">${state.match.scores.x}</div>
          <div class="name">${escape(match.names.x)}</div>
        </div>
        <div class="match-stat o">
          <div class="num">${state.match.scores.o}</div>
          <div class="name">${escape(match.names.o)}</div>
        </div>
      </div>
      <div class="actions">
        <button class="btn btn-secondary" data-action="menu">Main menu</button>
        <button class="btn btn-primary" data-action="again">Play again</button>
      </div>
    `;
    overlay.classList.add("is-open");
    // record match on open
    recordMatch(loadState(), {
      mode: match.mode,
      difficulty: match.difficulty,
      rounds: match.rounds,
      names: match.names,
      scores: state.match.scores,
      winner: match.winner,
    });
    overlay.querySelector("[data-action='again']").addEventListener("click", () => {
      // re-launch the same config
      const newMatchCfg = {
        mode: match.mode,
        difficulty: match.difficulty,
        rounds: match.rounds,
        names: match.names,
      };
      window.TTT.stashMatch(newMatchCfg);
      window.location.reload();
    });
    overlay.querySelector("[data-action='menu']").addEventListener("click", () => {
      window.location.href = "menu.html";
    });
  }

  function advanceRound() {
    state.match.round += 1;
    state.board = emptyBoard();
    state.current = "X";
    state.roundOver = false;
    state.roundResult = null;
    state.winningLine = null;
    state.locked = false;
    winLineSvg.innerHTML = "";
    render();
    // (3D board re-settles on tilt)
  }

  // ─── Confetti ────────────────────────────────────────────
  let confettiCanvas, confettiCtx, confettiAnim, confettiPieces = [];
  function ensureConfettiCanvas() {
    if (confettiCanvas) return;
    confettiCanvas = document.createElement("canvas");
    confettiCanvas.className = "confetti-canvas";
    document.body.appendChild(confettiCanvas);
    confettiCtx = confettiCanvas.getContext("2d");
    resizeConfetti();
    window.addEventListener("resize", resizeConfetti);
  }
  function resizeConfetti() {
    if (!confettiCanvas) return;
    confettiCanvas.width = window.innerWidth;
    confettiCanvas.height = window.innerHeight;
  }
  function fireConfetti(winner) {
    ensureConfettiCanvas();
    const palette = winner === "X"
      ? ["#C800DF", "#E040FB", "#9C27B0", "#FFFFFF", "#FF80F0"]
      : winner === "O"
        ? ["#06b6d4", "#22D3EE", "#0E7490", "#FFFFFF", "#A5F3FC"]
        : ["#F59E0B", "#FCD34D", "#FFFFFF", "#FBBF24", "#FDE68A"];
    const count = winner === "draw" ? 80 : 140;
    const cx = window.innerWidth / 2;
    const cy = window.innerHeight / 2;
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 6 + Math.random() * 9;
      confettiPieces.push({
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
    if (!confettiAnim) {
      const tick = () => {
        confettiCtx.clearRect(0, 0, confettiCanvas.width, confettiCanvas.height);
        confettiPieces = confettiPieces.filter((p) => p.life > 0 && p.y < confettiCanvas.height + 40);
        confettiPieces.forEach((p) => {
          p.vy += p.g;
          p.x += p.vx;
          p.y += p.vy;
          p.rot += p.vr;
          p.vx *= 0.992;
          p.life -= 0.004;
          confettiCtx.save();
          confettiCtx.translate(p.x, p.y);
          confettiCtx.rotate(p.rot);
          confettiCtx.fillStyle = p.color;
          confettiCtx.globalAlpha = Math.max(0, p.life);
          confettiCtx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.6);
          confettiCtx.restore();
        });
        if (confettiPieces.length) {
          confettiAnim = requestAnimationFrame(tick);
        } else {
          cancelAnimationFrame(confettiAnim);
          confettiAnim = null;
        }
      };
      tick();
    }
  }

  // ─── 3D parallax on board ────────────────────────────────
  const boardWrap = $(".board-wrap");
  const boardInner = boardEl;
  let parallaxRaf = null;
  let pointerInside = false;
  boardWrap.addEventListener("mouseenter", () => { pointerInside = true; });
  boardWrap.addEventListener("mouseleave", () => {
    pointerInside = false;
    boardInner.style.transition = "transform 600ms var(--ease, ease)";
    boardInner.style.transform = "rotateX(10deg) rotateY(0deg)";
  });
  boardWrap.addEventListener("mousemove", (e) => {
    if (parallaxRaf) return;
    parallaxRaf = requestAnimationFrame(() => {
      const rect = boardWrap.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const dx = (e.clientX - cx) / rect.width;
      const dy = (e.clientY - cy) / rect.height;
      const rotY = dx * 7;
      const rotX = -dy * 7;
      boardInner.style.transition = "transform 120ms var(--ease, ease)";
      boardInner.style.transform = `rotateX(${10 + rotX}deg) rotateY(${rotY}deg)`;
      parallaxRaf = null;
    });
  });

  // ─── Escape utility ──────────────────────────────────────
  function escape(s) {
    return String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  }

  // ─── Init ────────────────────────────────────────────────
  render();
  // Set initial tilt
  requestAnimationFrame(() => {
    boardInner.style.transform = "rotateX(10deg)";
  });
  // If 1P, X always starts as human. If mode set, we wait for human move.
  if (match.mode === "1p" && state.current === "O") {
    // shouldn't happen, X always starts
  }
})();
