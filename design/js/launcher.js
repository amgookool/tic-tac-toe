/* ============================================================
   tic-tac-toe — launcher (index.html) logic
   ============================================================ */

(function () {
  "use strict";
  const { loadState } = window.TTT;

  // Pre-fill mini-boards with sample game state
  const previewMenu = document.querySelector(".preview-menu");
  const previewGame = document.querySelector(".preview-game");

  if (previewMenu) {
    previewMenu.innerHTML = `
      <div class="bar x">X</div>
      <div class="bar o">O</div>
      <div class="bar accent">Best of 5</div>
      <div class="bar">Player 1</div>
      <div class="bar">Player 2</div>
      <div class="bar full">Start Game →</div>
    `;
  }

  if (previewGame) {
    // show an animated mini game state
    const cells = Array.from({ length: 9 }, (_, i) => i);
    const sample = ["X", null, "O", null, "X", null, null, "O", "X"];
    previewGame.innerHTML = `<div class="mini-board">${cells.map((i) => {
      const v = sample[i];
      return `<div class="mini-cell ${v ? v.toLowerCase() : ""}">${v || ""}</div>`;
    }).join("")}</div>`;
  }

  // Show stats summary if any history
  const stats = loadState().stats;
  const statsRow = document.getElementById("launcher-stats");
  if (statsRow && stats.played > 0) {
    statsRow.style.display = "";
    statsRow.innerHTML = `
      <div class="launcher-stat">
        <span class="num">${stats.played}</span>
        <span class="label">matches played</span>
      </div>
      <div class="launcher-stat">
        <span class="num" style="color: var(--player-x);">${stats.xWins}</span>
        <span class="label">X wins</span>
      </div>
      <div class="launcher-stat">
        <span class="num" style="color: var(--player-o);">${stats.oWins}</span>
        <span class="label">O wins</span>
      </div>
      <div class="launcher-stat">
        <span class="num" style="color: var(--warn);">${stats.draws}</span>
        <span class="label">draws</span>
      </div>
    `;
  } else if (statsRow) {
    statsRow.style.display = "none";
  }
})();
