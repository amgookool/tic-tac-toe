<script lang="ts">
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import TopNav from '$lib/components/TopNav.svelte';
	import { loadState, saveState, stashMatch } from '$lib/game/store.js';
	import { newMatch, difficultyLabel, formatRelative } from '$lib/game/core.js';
	import type { Difficulty, GameMode, HistoryEntry } from '$lib/game/types.js';
	import { resolve } from '$app/paths';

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
		setTimeout(() => goto(resolve('/game')), 140);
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
				<div class="segmented" role="radiogroup" aria-label="Game mode" style="margin-top: 12px;">
					{#each [{ value: '1p', label: '1 Player' }, { value: '2p', label: '2 Players' }] as opt (opt.value)}
						<button
							type="button"
							role="radio"
							class:is-active={mode === opt.value}
							aria-checked={mode === opt.value}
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
							<label for="name-o-cpu">Computer</label>
							<input id="name-o-cpu" class="input" type="text" value="Computer" disabled style="opacity: 0.5;" />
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
									aria-checked={difficulty === d}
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
								aria-checked={rounds === r}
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
