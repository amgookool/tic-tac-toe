/* ============================================================
   tic-tac-toe — menu screen logic
   ============================================================ */

(function () {
  "use strict";
  const { loadState, saveState, stashMatch, newMatch, formatRelative, difficultyLabel } = window.TTT;

  // ─── State ───────────────────────────────────────────────
  const persisted = loadState();
  const settings = persisted.settings;

  let mode = settings.lastMode || "1p";        // "1p" | "2p"
  let difficulty = settings.lastDifficulty || "medium"; // "easy" | "medium" | "hard"
  let rounds = settings.lastRounds || 5;       // 1, 3, 5, 7, 9
  let names = {
    x: settings.lastNames?.x || "Player 1",
    o: settings.lastNames?.o || "Player 2",
  };

  // ─── DOM refs ────────────────────────────────────────────
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

  const modeButtons = $$(".segmented button[data-mode]");
  const nameX = $("#name-x");
  const nameO = $("#name-o");
  const nameOWrap = $("#name-o-wrap");
  const nameXLabel = $("#name-x-label");
  const difficultyGroup = $("#difficulty-group");
  const difficultyChips = $$("#difficulty-chips .chip");
  const roundsChips = $$("#rounds-chips .chip");
  const startBtn = $("#start-btn");
  const historyList = $("#history-list");
  const historyEmpty = $("#history-empty");
  const clearHistoryBtn = $("#clear-history");

  // ─── Renderers ───────────────────────────────────────────
  function applyMode() {
    modeButtons.forEach((b) => {
      b.classList.toggle("is-active", b.dataset.mode === mode);
      b.setAttribute("aria-pressed", b.dataset.mode === mode ? "true" : "false");
    });
    if (mode === "1p") {
      difficultyGroup.style.display = "";
      nameOWrap.style.display = "none";
      nameO.value = "Computer";
      nameO.disabled = true;
      nameXLabel.textContent = "Your name";
    } else {
      difficultyGroup.style.display = "none";
      nameOWrap.style.display = "";
      nameO.value = names.o === "Computer" ? "Player 2" : names.o;
      nameO.disabled = false;
      nameXLabel.textContent = "Player 1 name";
    }
  }

  function applyDifficulty() {
    difficultyChips.forEach((c) => {
      c.classList.toggle("is-active", c.dataset.difficulty === difficulty);
      c.setAttribute("aria-pressed", c.dataset.difficulty === difficulty ? "true" : "false");
    });
  }

  function applyRounds() {
    roundsChips.forEach((c) => {
      c.classList.toggle("is-active", String(c.dataset.rounds) === String(rounds));
      c.setAttribute("aria-pressed", String(c.dataset.rounds) === String(rounds) ? "true" : "false");
    });
  }

  function renderHistory() {
    const state = loadState();
    if (!state.history.length) {
      historyList.innerHTML = "";
      historyEmpty.style.display = "";
      return;
    }
    historyEmpty.style.display = "none";
    historyList.innerHTML = state.history
      .map((h) => {
        const winnerText = h.winner === "draw" ? "Draw" : h.winner === "X" ? `${escape(h.names.x)} won` : `${escape(h.names.o)} won`;
        const winnerClass = h.winner === "draw" ? "draw" : "";
        const meta = `${escape(difficultyLabel(h.difficulty))} · ${h.rounds} ${h.rounds === 1 ? "round" : "rounds"} · ${formatRelative(h.ts)}`;
        return `
          <div class="history-row">
            <span class="versus">
              <span class="x">${escape(h.names.x.slice(0, 8))}</span>
              <span style="color: var(--muted);">vs</span>
              <span class="o">${escape(h.names.o.slice(0, 8))}</span>
            </span>
            <span class="meta">${meta}</span>
            <span class="winner-badge ${winnerClass}">${winnerText}</span>
          </div>`;
      })
      .join("");
  }

  function escape(s) {
    return String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  }

  // ─── Event wiring ────────────────────────────────────────
  modeButtons.forEach((b) => {
    b.addEventListener("click", () => {
      mode = b.dataset.mode;
      applyMode();
      persistDraft();
    });
  });

  difficultyChips.forEach((c) => {
    c.addEventListener("click", () => {
      difficulty = c.dataset.difficulty;
      applyDifficulty();
      persistDraft();
    });
  });

  roundsChips.forEach((c) => {
    c.addEventListener("click", () => {
      rounds = Number(c.dataset.rounds);
      applyRounds();
      persistDraft();
    });
  });

  nameX.addEventListener("input", () => { names.x = nameX.value || "Player 1"; persistDraft(); });
  nameO.addEventListener("input", () => { names.o = nameO.value || "Player 2"; persistDraft(); });

  function persistDraft() {
    const s = loadState();
    s.settings.lastMode = mode;
    s.settings.lastDifficulty = difficulty;
    s.settings.lastRounds = rounds;
    s.settings.lastNames = { x: nameX.value || "Player 1", o: nameO.value || "Player 2" };
    saveState(s);
  }

  startBtn.addEventListener("click", () => {
    // capture latest input values
    names = {
      x: (nameX.value || "Player 1").trim() || "Player 1",
      o: mode === "1p" ? "Computer" : ((nameO.value || "Player 2").trim() || "Player 2"),
    };
    const match = newMatch({ mode, difficulty, rounds, names });
    stashMatch(match);
    // brief preload affordance: button state
    startBtn.disabled = true;
    startBtn.textContent = "Loading…";
    setTimeout(() => { window.location.href = "game.html"; }, 140);
  });

  clearHistoryBtn?.addEventListener("click", () => {
    const s = loadState();
    s.history = [];
    s.stats = { played: 0, xWins: 0, oWins: 0, draws: 0 };
    saveState(s);
    renderHistory();
  });

  // ─── Init ────────────────────────────────────────────────
  nameX.value = names.x;
  nameO.value = names.o === "Computer" ? "Player 2" : names.o;
  applyMode();
  applyDifficulty();
  applyRounds();
  renderHistory();
})();
