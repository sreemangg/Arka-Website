<script lang="ts">
	import type { LayoutProps } from './$types';

	let { children }: LayoutProps = $props();
</script>

<svelte:window
	oncontextmenu={(e) => {
		const target = e.target as HTMLElement | null;
		if (target && (target.tagName === 'IMG' || target.tagName === 'SVG' || target.closest('svg'))) {
			e.preventDefault();
		}
	}}
	ondragstart={(e) => {
		const target = e.target as HTMLElement | null;
		if (target && (target.tagName === 'IMG' || target.tagName === 'SVG')) {
			e.preventDefault();
		}
	}}
/>

{@render children()}

<style>
	@font-face {
		font-family: 'gg sans';
		font-weight: 100 900;
		font-style: normal;
		font-display: swap;
		src: url('/fonts/ggsansVF.woff') format('woff-variations'), url('/fonts/ggsansVF.woff') format('woff');
	}

	:global(:root) {
		--background: #000000;
		--foreground: #dbdee1;
	}

	:global(*, *::before, *::after) {
		box-sizing: border-box;
		font-family: 'gg sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', Helvetica, Arial, sans-serif;
	}

	:global(button, input, optgroup, select, textarea) {
		font-family: inherit;
		font-feature-settings: inherit;
		font-variation-settings: inherit;
		letter-spacing: inherit;
	}

	:global(img, svg) {
		-webkit-user-drag: none;
		user-select: none;
	}

	:global(button, a) {
		-webkit-tap-highlight-color: transparent;
	}

	:global(html) {
		background-color: #000000;
		scrollbar-width: none;
		-ms-overflow-style: none;
	}

	:global(body) {
		margin: 0;
		padding: 0;
		width: 100%;
		min-height: 100dvh;
		background-color: #000000;
		color: var(--foreground);
		font-family: 'gg sans', 'Noto Sans', 'Helvetica Neue', Helvetica, Arial, sans-serif;
		overflow-x: hidden;
		overflow-y: auto;
		scrollbar-width: none;
		-ms-overflow-style: none;
		-webkit-font-smoothing: antialiased;
		-moz-osx-font-smoothing: grayscale;
	}

	:global(html::-webkit-scrollbar),
	:global(body::-webkit-scrollbar),
	:global(*::-webkit-scrollbar) {
		width: 0;
		height: 0;
		background: transparent;
	}
</style>
