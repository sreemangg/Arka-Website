<script lang="ts">
	import { onMount } from 'svelte';
	import type { PageProps } from './$types';
	import { isDiscordServerInfo, type DiscordServerInfo } from '../../../lib/discord';
	import type { ServerSnapshot } from '../../../lib/server/db';
	import type { GuildTelemetry } from '../../../lib/server/telemetry';
	import { ANALYTICS_TABS, type AnalyticsTab as AnalyticsTabId } from '../../../lib/analytics-spec';
	import type { ApplicationStatus } from '../../../lib/server/db';
	import ApplicationsTab from '../../../lib/components/dash/tabs/ApplicationsTab.svelte';
	import ScheduledTab from '../../../lib/components/dash/tabs/ScheduledTab.svelte';
	import AutoPublishTab from '../../../lib/components/dash/tabs/AutoPublishTab.svelte';
	import ModStatsTab from '../../../lib/components/dash/tabs/ModStatsTab.svelte';
	import AnalyticsTab from '../../../lib/components/dash/tabs/AnalyticsTab.svelte';

	let { data }: PageProps = $props();

	let statusFilter: 'all' | ApplicationStatus = $state('all');
	let analyticsTab: AnalyticsTabId = $state('overview');
	let scheduleModalOpen: boolean = $state(false);
	let autoPublishModalOpen: boolean = $state(false);

	let liveDiscord: DiscordServerInfo | null = $state(null);
	let liveSnapshots: ServerSnapshot[] | null = $state(null);
	let liveTelemetry: GuildTelemetry | null = $state(null);
	const discord = $derived(liveDiscord ?? data.discord);
	const snapshots = $derived(liveSnapshots ?? data.snapshots);
	const telemetry = $derived(liveTelemetry ?? data.telemetry);
	let analyticsRefreshing: boolean = $state(false);

	$effect(() => {
		void data.tab;
		scheduleModalOpen = false;
		autoPublishModalOpen = false;
	});

	async function refreshDiscordNow(days = 28): Promise<void> {
		if (analyticsRefreshing) return;
		analyticsRefreshing = true;
		try {
			const res = await fetch(`/api/dash/analytics?days=${encodeURIComponent(String(days))}`, {
				cache: 'no-store'
			});
			if (res.ok) {
				const parsed = (await res.json()) as {
					discord?: unknown;
					snapshots?: ServerSnapshot[];
					telemetry?: GuildTelemetry | null;
				};
				if (isDiscordServerInfo(parsed.discord)) {
					liveDiscord = parsed.discord;
				}
				if (Array.isArray(parsed.snapshots)) {
					liveSnapshots = parsed.snapshots;
				}
				if (parsed.telemetry) {
					liveTelemetry = parsed.telemetry;
				}
			}
		} finally {
			analyticsRefreshing = false;
		}
	}

	onMount(() => {
		if (!data.staffUser) {
			return;
		}

		let stopped = false;
		let controller: AbortController | null = null;

		const pollDiscord = async (): Promise<void> => {
			if (stopped || document.hidden) return;
			controller?.abort();
			controller = new AbortController();
			try {
				const res = await fetch('/api/discord', {
					cache: 'no-store',
					signal: controller.signal
				});
				if (!res.ok || stopped) return;
				const parsed: unknown = await res.json();
				if (!stopped && isDiscordServerInfo(parsed)) {
					liveDiscord = parsed;
				}
			} catch {
				// Ignore transient polling errors.
			}
		};

		const discordId = window.setInterval(() => {
			void pollDiscord();
		}, 3000);

		return () => {
			stopped = true;
			window.clearInterval(discordId);
			controller?.abort();
		};
	});
</script>

<header class="dashboard-section-header">
	<div class="header-title-wrap">
		<h1 class="section-title">
			{#if data.tab === 'applications'}
				Applications
			{:else if data.tab === 'scheduled'}
				Scheduled
			{:else if data.tab === 'autopublish'}
				Auto-Publishing
			{:else if data.tab === 'modstats'}
				Moderator Statistics
			{:else}
				Server Analytics
			{/if}
		</h1>

		{#if data.tab === 'applications'}
			<div class="sa-header-nav">
				<img src="/api/dash/icons/chevron.svg" alt="" aria-hidden="true" class="header-chevron" />
				<div class="editor-tab-group sa-header-tabs" role="tablist" aria-label="Application status filter">
					{#each [
						{ id: 'all', label: 'All' },
						{ id: 'pending', label: 'Pending' },
						{ id: 'approved', label: 'Approved' },
						{ id: 'rejected', label: 'Rejected' }
					] as status}
						<button
							type="button"
							role="tab"
							aria-selected={statusFilter === status.id}
							class={['editor-tab', { 'tab-active': statusFilter === status.id }]}
							onclick={() => (statusFilter = status.id as 'all' | ApplicationStatus)}
						>
							{status.label}
						</button>
					{/each}
				</div>
			</div>
		{:else if data.tab === 'analytics'}
			<div class="sa-header-nav">
				<img src="/api/dash/icons/chevron.svg" alt="" aria-hidden="true" class="header-chevron" />
				<div class="editor-tab-group sa-header-tabs" role="tablist" aria-label="Analytics categories">
					{#each ANALYTICS_TABS as item}
						<button
							type="button"
							role="tab"
							aria-selected={analyticsTab === item.id}
							class={['editor-tab', { 'tab-active': analyticsTab === item.id }]}
							onclick={() => (analyticsTab = item.id)}
						>
							{item.label}
						</button>
					{/each}
				</div>
			</div>
		{/if}
	</div>

	{#if data.tab === 'scheduled'}
		<button type="button" class="btn-discord-create" onclick={() => (scheduleModalOpen = true)}>
			Create
		</button>
	{:else if data.tab === 'autopublish'}
		<button type="button" class="btn-discord-create" onclick={() => (autoPublishModalOpen = true)}>
			Create
		</button>
	{/if}
</header>

<div class="section-scroll">
	{#if data.tab === 'applications'}
		<ApplicationsTab
			applications={data.applications}
			roleSettings={data.applicationSettings}
			guildRoles={telemetry?.guildRoles ?? []}
			{statusFilter}
		/>
	{:else if data.tab === 'scheduled'}
		<ScheduledTab bind:createOpen={scheduleModalOpen} />
	{:else if data.tab === 'autopublish'}
		<AutoPublishTab bind:createOpen={autoPublishModalOpen} />
	{:else if data.tab === 'modstats'}
		<ModStatsTab
			applications={data.applications}
			staffList={data.staffList}
			{telemetry}
		/>
	{:else}
		<AnalyticsTab
			{analyticsTab}
			{discord}
			{snapshots}
			{telemetry}
			applications={data.applications}
			staffCount={data.staffList.length}
			refreshing={analyticsRefreshing}
			onRefresh={(days) => void refreshDiscordNow(days)}
		/>
	{/if}
</div>

<style>
	.dashboard-section-header {
		box-sizing: border-box;
		flex: 0 0 3.75rem;
		height: 3.75rem;
		margin: 0.5rem 0.625rem 0;
		padding: 0 0.6rem 0 1.25rem;
		border: 1px solid rgba(255, 255, 255, 0.1);
		border-radius: 1.125rem;
		background-color: #0c0c0e;
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 1rem;
	}

	.header-title-wrap {
		display: flex;
		align-items: center;
		gap: 0.75rem;
		min-width: 0;
	}

	.section-title {
		margin: 0;
		font-size: 1rem;
		line-height: 1.75rem;
		font-weight: 600;
		color: #dbdee1;
		white-space: nowrap;
	}

	.sa-header-nav {
		display: flex;
		align-items: center;
		gap: 0.625rem;
		min-width: 0;
	}

	.header-chevron {
		width: 0.85rem;
		height: 0.85rem;
		flex-shrink: 0;
	}

	.section-scroll {
		flex: 1 1 auto;
		min-height: 0;
		overflow-y: auto;
		padding: 1.5rem;
		position: relative;
	}

	@media (max-width: 960px) {
		.dashboard-section-header {
			height: auto;
			min-height: 3.5rem;
			margin: 0.5rem 0.75rem 0;
			padding: 0.65rem 0.85rem;
			flex-wrap: wrap;
		}

		.header-title-wrap {
			flex-wrap: wrap;
			width: 100%;
		}

		.sa-header-nav {
			max-width: 100%;
			overflow-x: auto;
		}

		.section-scroll {
			padding: 1rem 0.75rem 1.5rem;
		}
	}
</style>
