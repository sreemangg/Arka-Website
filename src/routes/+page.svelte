<script lang="ts">
	import { onMount } from 'svelte';
	import type { PageProps } from './$types';
	import SplashShaderCanvas from '../lib/components/SplashShaderCanvas.svelte';
	import DiscordServerCard from '../lib/components/home/DiscordServerCard.svelte';
	import ModApplicationModal from '../lib/components/home/ModApplicationModal.svelte';
	import { isDiscordServerInfo, type DiscordServerInfo } from '../lib/discord';

	let { data }: PageProps = $props();

	let liveServer: DiscordServerInfo | null = $state(null);
	const server = $derived(liveServer ?? data.server);
	const roleSettings = $derived(data.applicationSettings);
	const anyRoleOpen = $derived(
		roleSettings.developer || roleSettings.moderator || roleSettings.media
	);

	let modModalOpen: boolean = $state(false);
	let triggerButton: HTMLButtonElement | undefined = $state();

	function openModModal(): void {
		modModalOpen = true;
	}

	function closeModModal(): void {
		modModalOpen = false;
		triggerButton?.focus();
	}

	onMount(() => {
		let activeController: AbortController | null = null;
		let stopped = false;

		const refresh = async (): Promise<void> => {
			if (stopped) {
				return;
			}
			activeController?.abort();
			const controller = new AbortController();
			activeController = controller;

			try {
				const response = await fetch('/api/discord', {
					cache: 'no-store',
					signal: controller.signal
				});
				if (!response.ok || stopped) {
					return;
				}
				const latest: unknown = await response.json();
				if (!stopped && isDiscordServerInfo(latest)) {
					liveServer = latest;
				}
			} catch {
				// Ignore transient network or abort errors between 3s refresh ticks.
			}
		};

		const intervalId = window.setInterval(() => {
			void refresh();
		}, 3000);

		return () => {
			stopped = true;
			window.clearInterval(intervalId);
			activeController?.abort();
		};
	});
</script>

<svelte:head>
	<title>{server ? server.name : 'Arka SMP'}</title>
</svelte:head>

<main class="page">
	<SplashShaderCanvas />

	<div class="center-wrap">
		{#if server}
			<DiscordServerCard
				{server}
				{anyRoleOpen}
				bind:triggerButton
				onApplyClick={openModModal}
			/>
		{/if}
	</div>

	<ModApplicationModal
		open={modModalOpen}
		serverName={server ? server.name : 'this server'}
		roleSettings={roleSettings}
		onClose={closeModModal}
	/>
</main>

<style>
	.page {
		position: relative;
		min-height: 100dvh;
		width: 100%;
		background-color: #000000;
		display: flex;
		flex-direction: column;
	}

	.center-wrap {
		position: relative;
		z-index: 1;
		flex: 1;
		display: flex;
		align-items: center;
		justify-content: center;
		padding: 1.5rem 1.25rem;
	}

	@media (min-width: 640px) {
		.center-wrap {
			padding: 2rem;
		}
	}
</style>
