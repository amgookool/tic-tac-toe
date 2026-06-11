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
