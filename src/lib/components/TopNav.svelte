<script lang="ts">
	import type { Snippet } from 'svelte';

	interface Props {
		rightHref?: string;
		rightLabel?: string;
		rightVariant?: 'primary' | 'secondary';
		showNav?: boolean;
		nav?: Snippet;
	}
	let {
		rightHref = '/menu',
		rightLabel = 'Play →',
		rightVariant = 'primary',
		showNav = true,
		nav,
	}: Props = $props();
</script>

<header class="topnav">
	<div class="container topnav-inner">
		<a href="/" class="brand">
			<span class="brand-mark">XO</span>
			<span>Tic&nbsp;Tac&nbsp;Toe</span>
		</a>
		{#if showNav && nav}
			<nav style="display: flex; gap: 20px; font-size: 14px; font-weight: 500; color: var(--muted);">
				{@render nav()}
			</nav>
		{/if}
		<a class="btn btn-{rightVariant}" href={rightHref}>{rightLabel}</a>
	</div>
</header>
