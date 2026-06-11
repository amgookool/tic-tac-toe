<script lang="ts">
	import { onMount } from 'svelte';
	import TopNav from '$lib/components/TopNav.svelte';
	import { loadState } from '$lib/game/store.js';
	import type { GameStats } from '$lib/game/types.js';
	import { resolve } from '$app/paths';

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

{#snippet navLinks()}
	<a href="#how" class="hide-on-phone">How it plays</a>
{/snippet}

<TopNav nav={navLinks} />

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
				<a class="btn btn-primary btn-xl" href={resolve('/menu')}>Start a match →</a>
				<a class="btn btn-secondary btn-xl" href={resolve('/game')}>Jump to board</a>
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
			<a href={resolve('/menu')} class="screen-card">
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

			<a href={resolve('/game')} class="screen-card">
				<div class="label">
					<span class="num">02</span>
					<h3>3D board</h3>
					<span class="arrow">Open →</span>
				</div>
				<div class="preview preview-game">
					<div class="mini-board">
						{#each SAMPLE_BOARD as cell, i (i)}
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
