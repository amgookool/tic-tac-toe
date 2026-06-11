
<script lang="ts">
	import { onMount, tick } from 'svelte';
	import { goto } from '$app/navigation';
	import { readMatch, loadState, recordMatch } from '$lib/game/store.js';
	import { emptyBoard, getWinner, pickAIMove, decideMatchWinner, newMatch } from '$lib/game/core.js';
	import ConfettiCanvas from '$lib/components/ConfettiCanvas.svelte';
	import type { Board, Match, Player, RoundOutcome } from '$lib/game/types.js';
	import { resolve } from '$app/paths';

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

	let turnMeta = $derived(
		roundOver ? 'Round over' :
		isAIThinking ? 'thinking' :
		match?.mode === '1p' && current === 'O' ? "computer's move" :
		current === 'X' ? 'your move' : `${match?.names.o ?? ''}'s move`
	);

	// ── init ─────────────────────────────────────────────────
	onMount(() => {
		// A match is normally stashed by the setup menu. When the board is opened
		// directly (e.g. the launcher's "Jump to board" / "3D board" links), start a
		// quick match using the player's last-used settings instead of bouncing to setup.
		let m = readMatch();
		if (!m) {
			const { settings } = loadState();
			m = newMatch({
				mode: settings.lastMode,
				difficulty: settings.lastDifficulty,
				rounds: settings.lastRounds,
				names: {
					x: settings.lastNames.x,
					o: settings.lastMode === '1p' ? 'Computer' : settings.lastNames.o,
				},
			});
		}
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
		// eslint-disable-next-line svelte/no-dom-manipulating
		if (winLineSvg) winLineSvg.replaceChildren();
	}

	function playAgain() {
		if (!match) return;
		// Reset in place — navigating to /game while already on /game does not
		// remount the component, so onMount (the only reader of a stashed match)
		// never re-runs. Mirror advanceRound and rebuild state directly instead.
		match = newMatch({
			mode: match.mode,
			difficulty: match.difficulty,
			rounds: match.rounds,
			names: match.names,
		});
		overlayType = null;
		board = emptyBoard();
		current = 'X';
		roundOver = false;
		roundResult = null;
		winningLine = null;
		locked = false;
		// eslint-disable-next-line svelte/no-dom-manipulating
		if (winLineSvg) winLineSvg.replaceChildren();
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
		const ns = 'http://www.w3.org/2000/svg';

		winLineSvg.setAttribute('viewBox', `0 0 ${br.width} ${br.height}`);
		winLineSvg.setAttribute('preserveAspectRatio', 'none');

		// Build filter with DOM APIs (avoids innerHTML with interpolated values)
		const defs = document.createElementNS(ns, 'defs');
		const filter = document.createElementNS(ns, 'filter');
		filter.setAttribute('id', 'winGlow');
		filter.setAttribute('x', '-50%'); filter.setAttribute('y', '-50%');
		filter.setAttribute('width', '200%'); filter.setAttribute('height', '200%');
		const blur = document.createElementNS(ns, 'feGaussianBlur');
		blur.setAttribute('stdDeviation', '6'); blur.setAttribute('result', 'b');
		const merge = document.createElementNS(ns, 'feMerge');
		const n1 = document.createElementNS(ns, 'feMergeNode'); n1.setAttribute('in', 'b');
		const n2 = document.createElementNS(ns, 'feMergeNode'); n2.setAttribute('in', 'SourceGraphic');
		merge.append(n1, n2);
		filter.append(blur, merge);
		defs.append(filter);

		const line = document.createElementNS(ns, 'line');
		line.setAttribute('class', 'line');
		line.setAttribute('x1', String(x1)); line.setAttribute('y1', String(y1));
		line.setAttribute('x2', String(x2)); line.setAttribute('y2', String(y2));
		line.setAttribute('stroke', stroke);
		line.setAttribute('stroke-width', '10');
		line.setAttribute('stroke-linecap', 'round');
		line.setAttribute('filter', 'url(#winGlow)');

		// eslint-disable-next-line svelte/no-dom-manipulating
		winLineSvg.replaceChildren(defs, line);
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
			onclick={() => { if (confirm('Quit the current match?')) goto(resolve('/menu')); }}>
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
				<!--  eslint-disable-next-line svelte/no-at-html-tags -->
				<div class="glyph">{@html ICON_X}</div>
				<div class="info">
					<span class="name">{match.names.x}</span>
					<span class="score-num">{match.scores.x}</span>
				</div>
			</div>
			<div class="score-card is-o" class:is-turn={current === 'O' && !roundOver}>
				<!--  eslint-disable-next-line svelte/no-at-html-tags -->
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
		<!--  eslint-disable-next-line svelte/no-at-html-tags -->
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
				{turnMeta}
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
						<!--  eslint-disable-next-line svelte/no-at-html-tags -->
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
						<!--  eslint-disable-next-line svelte/no-at-html-tags -->
						{@html roundResult === 'X' ? GLYPH_X : GLYPH_O}
					{/if}
				</div>
				<h2 class="result-title {isDraw ? '' : roundResult === 'X' ? 'is-x' : 'is-o'}">
					{isDraw ? "It's a draw" : `${winnerName} wins`}
				</h2>
				<p class="result-sub">{isDraw ? 'No one takes this round.' : `Round ${match.round} goes to ${winnerName}.`}</p>
				<div class="modal-actions">
					<button class="btn btn-secondary" onclick={() => goto(resolve('/menu'))}>Back to menu</button>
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
					<button class="btn btn-secondary" onclick={() => goto(resolve('/menu'))}>Main menu</button>
					<button class="btn btn-primary" onclick={playAgain}>Play again</button>
				</div>
			{/if}
		</div>
	</div>
{/if}

<ConfettiCanvas bind:this={confettiRef} />
{/if}
