<script lang="ts">
	import {
		ANALYTICS_PANELS,
		type AnalyticsTab,
		type StatMetricSpec
	} from '../../../analytics-spec';
	import type { DiscordServerInfo } from '../../../discord';
	import type { ServerSnapshot, StoredApplication } from '../../../server/db';
	import type { GuildTelemetry, TelemetryRankItem } from '../../../server/telemetry';
	import { downloadJson, type AnalyticsInterval } from '../utils';

	interface Props {
		analyticsTab: AnalyticsTab;
		discord: DiscordServerInfo | null;
		snapshots: ServerSnapshot[];
		telemetry: GuildTelemetry | null;
		applications: StoredApplication[];
		staffCount: number;
		refreshing: boolean;
		onRefresh: (days: number) => void;
	}

	let {
		analyticsTab,
		discord,
		snapshots,
		telemetry,
		applications,
		staffCount,
		refreshing,
		onRefresh
	}: Props = $props();

	let analyticsInterval: AnalyticsInterval = $state('daily');
	let analyticsRangeDays: number | 'custom' = $state(28);
	let analyticsCustomStart: string = $state('');
	let analyticsCustomEnd: string = $state('');
	let intervalDropdownOpen: boolean = $state(false);
	let rangeDropdownOpen: boolean = $state(false);
	let panelViews: Record<string, string> = $state({});
	let panelModes: Record<string, string> = $state({});

	$effect(() => {
		void analyticsTab;
		intervalDropdownOpen = false;
		rangeDropdownOpen = false;
	});

	const filteredSnapshots = $derived.by(() => {
		if (snapshots.length === 0) return [];
		if (analyticsRangeDays === 'custom') {
			const startMs = analyticsCustomStart ? Date.parse(analyticsCustomStart) : 0;
			const endMs = analyticsCustomEnd ? Date.parse(analyticsCustomEnd) + 86400000 : Infinity;
			return snapshots.filter((s) => {
				const t = Date.parse(s.recordedAt);
				return !Number.isNaN(t) && t >= startMs && t <= endMs;
			});
		}
		const cutoff = Date.now() - analyticsRangeDays * 24 * 60 * 60 * 1000;
		const sliced = snapshots.filter((s) => {
			const t = Date.parse(s.recordedAt);
			return !Number.isNaN(t) && t >= cutoff;
		});
		return sliced.length > 0 ? sliced : snapshots;
	});

	const bucketedSnapshots = $derived.by(() => {
		if (filteredSnapshots.length === 0) return [];
		const buckets = new Map<string, ServerSnapshot>();
		for (const s of filteredSnapshots) {
			const d = new Date(s.recordedAt);
			if (Number.isNaN(d.getTime())) continue;
			let key = '';
			if (analyticsInterval === 'hourly') {
				key = `${d.getUTCFullYear()}-${d.getUTCMonth()}-${d.getUTCDate()}-${d.getUTCHours()}`;
			} else if (analyticsInterval === 'weekly') {
				const week = Math.floor(d.getTime() / (7 * 24 * 60 * 60 * 1000));
				key = `w-${week}`;
			} else if (analyticsInterval === 'monthly') {
				key = `${d.getUTCFullYear()}-${d.getUTCMonth()}`;
			} else {
				key = `${d.getUTCFullYear()}-${d.getUTCMonth()}-${d.getUTCDate()}`;
			}
			buckets.set(key, s);
		}
		return Array.from(buckets.values());
	});

	const offlineMembers = $derived(
		discord ? Math.max(0, discord.memberCount - discord.onlineCount) : 0
	);

	const activationRate = $derived(
		discord && discord.memberCount > 0
			? ((discord.onlineCount / discord.memberCount) * 100).toFixed(1)
			: '0.0'
	);

	const peakOnline = $derived.by(() => {
		let max = discord?.onlineCount ?? 0;
		for (const s of filteredSnapshots) {
			if (s.onlineCount > max) max = s.onlineCount;
		}
		return max;
	});

	const peakMembers = $derived.by(() => {
		let max = discord?.memberCount ?? 0;
		for (const s of filteredSnapshots) {
			if (s.memberCount > max) max = s.memberCount;
		}
		return max;
	});

	const netGrowth = $derived.by(() => {
		if (filteredSnapshots.length < 2) return 0;
		const first = filteredSnapshots[0].memberCount;
		const latest = discord?.memberCount ?? filteredSnapshots[filteredSnapshots.length - 1].memberCount;
		return latest - first;
	});

	const VERIFICATION_LABELS = ['None', 'Low', 'Medium', 'High', 'Highest'] as const;

	function resolveMetricValue(spec: StatMetricSpec): string {
		if (!spec.valueKey) return spec.defaultValue ?? '0';
		if (spec.valueKey === 'staffCount') return String(staffCount);
		if (spec.valueKey === 'totalTickets' || spec.valueKey === 'openTickets' || spec.valueKey === 'closedTickets') {
			return '0';
		}
		if (spec.valueKey === 'pendingApps') {
			return String(applications.filter((a) => a.status === 'pending').length);
		}
		if (spec.valueKey === 'approvedApps') {
			return String(applications.filter((a) => a.status === 'approved').length);
		}
		if (spec.valueKey === 'peakOnline') return peakOnline.toLocaleString();
		if (spec.valueKey === 'netGrowth') {
			return netGrowth > 0 ? `+${netGrowth.toLocaleString()}` : netGrowth.toLocaleString();
		}
		if (spec.valueKey === 'textChannels') return String(telemetry?.textChannelCount ?? 0);
		if (spec.valueKey === 'voiceChannels') return String(telemetry?.voiceChannelCount ?? 0);
		if (spec.valueKey === 'announcementChannels') {
			return String(telemetry?.announcementChannelCount ?? 0);
		}
		if (spec.valueKey === 'roleCount') return String(telemetry?.roleCount ?? 0);
		if (spec.valueKey === 'inviteCount') return String(telemetry?.inviteCount ?? 0);
		if (spec.valueKey === 'eventCount') return String(telemetry?.eventCount ?? 0);
		if (spec.valueKey === 'bans') return String(telemetry?.bansCount ?? 0);
		if (spec.valueKey === 'kicks') return String(telemetry?.kicksCount ?? 0);
		if (spec.valueKey === 'timeouts') return String(telemetry?.timeoutsCount ?? 0);
		if (!discord) return '—';
		if (spec.valueKey === 'members') return discord.memberCount.toLocaleString();
		if (spec.valueKey === 'online') return discord.onlineCount.toLocaleString();
		if (spec.valueKey === 'offline') return offlineMembers.toLocaleString();
		if (spec.valueKey === 'activationRate') return `${activationRate}%`;
		if (spec.valueKey === 'boosts') return String(discord.boostCount);
		if (spec.valueKey === 'boostTier') return `Tier ${discord.boostTier}`;
		if (spec.valueKey === 'verification') {
			return VERIFICATION_LABELS[discord.verificationLevel] ?? String(discord.verificationLevel);
		}
		return '—';
	}

	function resolveMetricNote(spec: StatMetricSpec): string {
		if (spec.noteKey === 'onlineNote') {
			return discord ? `${discord.onlineCount.toLocaleString()} online` : '—';
		}
		return spec.defaultNote ?? '';
	}

	function buildChartPoints(values: number[]): { line: string; area: string; min: number; max: number } {
		const w = 640;
		const h = 140;
		const padX = 8;
		const padY = 12;
		const min = Math.min(...values);
		const max = Math.max(...values);
		const span = Math.max(1, max - min);
		const coords = values.map((v, idx) => {
			const x =
				values.length === 1
					? w / 2
					: padX + (idx / (values.length - 1)) * (w - padX * 2);
			const y = h - padY - ((v - min) / span) * (h - padY * 2);
			return `${x.toFixed(1)},${y.toFixed(1)}`;
		});
		const line = coords.join(' ');
		const firstX = values.length === 1 ? w / 2 : padX;
		const lastX = values.length === 1 ? w / 2 : w - padX;
		const area = `${firstX},${h} ${line} ${lastX},${h}`;
		return { line, area, min, max };
	}

	const membershipChart = $derived.by(() => {
		const source = bucketedSnapshots;
		if (source.length === 0) return null;
		const vals = source.map((s) => s.memberCount);
		return {
			...buildChartPoints(vals),
			labels: source.map((s) =>
				new Date(s.recordedAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
			)
		};
	});

	const onlineChart = $derived.by(() => {
		const source = bucketedSnapshots;
		if (source.length === 0) return null;
		const vals = source.map((s) => s.onlineCount);
		return {
			...buildChartPoints(vals),
			labels: source.map((s) =>
				new Date(s.recordedAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
			)
		};
	});

	const heatmapGrid = $derived.by(() => {
		if (filteredSnapshots.length === 0) return null;
		const sums = Array.from({ length: 7 }, () => Array<number>(24).fill(0));
		const counts = Array.from({ length: 7 }, () => Array<number>(24).fill(0));
		let maxAvg = 1;
		for (const s of filteredSnapshots) {
			const d = new Date(s.recordedAt);
			if (Number.isNaN(d.getTime())) continue;
			const day = d.getDay();
			const hr = d.getHours();
			sums[day][hr] += s.onlineCount;
			counts[day][hr] += 1;
			const avg = sums[day][hr] / counts[day][hr];
			if (avg > maxAvg) maxAvg = avg;
		}
		const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;
		return dayNames.map((label, dayIdx) => ({
			label,
			cells: Array.from({ length: 24 }, (_, hr) => {
				const cnt = counts[dayIdx][hr];
				const avg = cnt > 0 ? sums[dayIdx][hr] / cnt : 0;
				const alpha = (cnt > 0 ? Math.max(0.2, avg / maxAvg) : 0.05).toFixed(2);
				const title = `${label} ${String(hr).padStart(2, '0')}:00 — ${
					cnt > 0 ? `${Math.round(avg)} online` : 'No data'
				}`;
				return { alpha, title };
			})
		}));
	});

	function resolveRankItems(panelId: string): readonly TelemetryRankItem[] {
		if (!telemetry) return [];
		if (panelId === 'leaders-text-channels') return telemetry.topTextChannels;
		if (panelId === 'leaders-voice-channels') return telemetry.topVoiceChannels;
		if (panelId === 'leaders-roles') return telemetry.topRoles;
		if (panelId === 'leaders-invites') return telemetry.topInvites;
		if (panelId === 'leaders-events') return telemetry.topEvents;
		if (panelId === 'engagement-moderation') {
			return telemetry.recentModActions.slice(0, 10).map((a) => ({
				name: `${a.action} · ${a.target}`,
				value: `by ${a.moderator}`
			}));
		}
		return [];
	}

	const analyticsRangeLabel = $derived.by(() => {
		if (analyticsRangeDays === 1) return 'Last 24 hours';
		if (analyticsRangeDays === 7) return 'Last 7 days';
		if (analyticsRangeDays === 28) return 'Last 28 days';
		if (analyticsRangeDays === 90) return 'Last 90 days';
		if (analyticsRangeDays === 120) return 'Last 120 days';
		if (analyticsRangeDays === 'custom' && analyticsCustomStart && analyticsCustomEnd) {
			return `${analyticsCustomStart} – ${analyticsCustomEnd}`;
		}
		return 'Custom range';
	});

	const analyticsIntervalLabel = $derived(
		analyticsInterval.charAt(0).toUpperCase() + analyticsInterval.slice(1)
	);

	function exportAnalytics(): void {
		downloadJson(`server-analytics-${analyticsTab}.json`, {
			tab: analyticsTab,
			interval: analyticsInterval,
			range: analyticsRangeLabel,
			discord,
			offlineMembers,
			activationRate,
			peakOnline,
			peakMembers,
			netGrowth,
			telemetry,
			snapshots: bucketedSnapshots
		});
	}

	function handleWindowClick(e: MouseEvent): void {
		const target = e.target;
		if (!(target instanceof Element) || !target.closest('.dropdown-wrap')) {
			intervalDropdownOpen = false;
			rangeDropdownOpen = false;
		}
	}

	function handleKeydown(e: KeyboardEvent): void {
		if (e.key === 'Escape') {
			intervalDropdownOpen = false;
			rangeDropdownOpen = false;
		}
	}
</script>

<svelte:window onclick={handleWindowClick} onkeydown={handleKeydown} />

<div class="sa-toolbar-row max-w-5xl">
	{#if !telemetry?.botConnected}
		<span class="sa-sync-note">
			Live Discord snapshot active · Add your Bot Token in Bot Profile to unlock channel, role, invite &amp; moderation logs.
		</span>
	{/if}
	<div class="sa-toolbar-group">
		<div class="dropdown-wrap">
			<button
				type="button"
				class="sa-pill"
				onclick={() => {
					intervalDropdownOpen = !intervalDropdownOpen;
					rangeDropdownOpen = false;
				}}
			>
				<svg viewBox="0 0 576 512" fill="currentColor" width="12" height="12" aria-hidden="true">
					<path d="M264.5 5.2c14.9-6.9 32.1-6.9 47 0l218.6 101c8.5 3.9 13.9 12.4 13.9 21.8s-5.4 17.9-13.9 21.8l-218.6 101c-14.9 6.9-32.1 6.9-47 0L45.9 149.8C37.4 145.8 32 137.3 32 128s5.4-17.9 13.9-21.8L264.5 5.2zM476.9 209.6l53.2 24.6c8.5 3.9 13.9 12.4 13.9 21.8s-5.4 17.9-13.9 21.8l-218.6 101c-14.9 6.9-32.1 6.9-47 0L45.9 277.8C37.4 273.8 32 265.3 32 256s5.4-17.9 13.9-21.8l53.2-24.6 152 70.2c23.4 10.8 50.4 10.8 73.8 0l152-70.2zm-152 198.2l152-70.2 53.2 24.6c8.5 3.9 13.9 12.4 13.9 21.8s-5.4 17.9-13.9 21.8l-218.6 101c-14.9 6.9-32.1 6.9-47 0L45.9 405.8C37.4 401.8 32 393.3 32 384s5.4-17.9 13.9-21.8l53.2-24.6 152 70.2c23.4 10.8 50.4 10.8 73.8 0z"/>
				</svg>
				<span>{analyticsIntervalLabel}</span>
			</button>
			{#if intervalDropdownOpen}
				<div class="custom-dropdown" role="menu">
					{#each [
						{ id: 'hourly', label: 'Hourly' },
						{ id: 'daily', label: 'Daily' },
						{ id: 'weekly', label: 'Weekly' },
						{ id: 'monthly', label: 'Monthly' }
					] as opt}
						<button
							type="button"
							class={['dropdown-option', { 'dropdown-selected': analyticsInterval === opt.id }]}
							onclick={() => {
								analyticsInterval = opt.id as AnalyticsInterval;
								intervalDropdownOpen = false;
							}}
						>
							{opt.label}
						</button>
					{/each}
				</div>
			{/if}
		</div>

		<div class="dropdown-wrap">
			<button
				type="button"
				class="sa-pill"
				onclick={() => {
					rangeDropdownOpen = !rangeDropdownOpen;
					intervalDropdownOpen = false;
				}}
			>
				<svg viewBox="0 0 448 512" fill="currentColor" width="12" height="12" aria-hidden="true">
					<path d="M128 0c17.7 0 32 14.3 32 32l0 32 128 0 0-32c0-17.7 14.3-32 32-32s32 14.3 32 32l0 32 48 0c26.5 0 48 21.5 48 48l0 48L0 160l0-48C0 85.5 21.5 64 48 64l48 0 0-32c0-17.7 14.3-32 32-32zM0 192l448 0 0 272c0 26.5-21.5 48-48 48L48 512c-26.5 0-48-21.5-48-48L0 192zm64 80l0 32c0 8.8 7.2 16 16 16l32 0c8.8 0 16-7.2 16-16l0-32c0-8.8-7.2-16-16-16l-32 0c-8.8 0-16 7.2-16 16zm128 0l0 32c0 8.8 7.2 16 16 16l32 0c8.8 0 16-7.2 16-16l0-32c0-8.8-7.2-16-16-16l-32 0c-8.8 0-16 7.2-16 16zm144-16c-8.8 0-16 7.2-16 16l0 32c0 8.8 7.2 16 16 16l32 0c8.8 0 16-7.2 16-16l0-32c0-8.8-7.2-16-16-16l-32 0zM64 400l0 32c0 8.8 7.2 16 16 16l32 0c8.8 0 16-7.2 16-16l0-32c0-8.8-7.2-16-16-16l-32 0c-8.8 0-16 7.2-16 16zm144-16c-8.8 0-16 7.2-16 16l0 32c0 8.8 7.2 16 16 16l32 0c8.8 0 16-7.2 16-16l0-32c0-8.8-7.2-16-16-16l-32 0zm112 16l0 32c0 8.8 7.2 16 16 16l32 0c8.8 0 16-7.2 16-16l0-32c0-8.8-7.2-16-16-16l-32 0c-8.8 0-16 7.2-16 16z"/>
				</svg>
				<span>{analyticsRangeLabel}</span>
			</button>
			{#if rangeDropdownOpen}
				<div class="custom-dropdown range-dropdown" role="menu">
					{#each [
						{ days: 1, label: 'Last 24 hours' },
						{ days: 7, label: 'Last 7 days' },
						{ days: 28, label: 'Last 28 days' },
						{ days: 90, label: 'Last 90 days' },
						{ days: 120, label: 'Last 120 days' }
					] as opt}
						<button
							type="button"
							class={['dropdown-option', { 'dropdown-selected': analyticsRangeDays === opt.days }]}
							onclick={() => {
								analyticsRangeDays = opt.days;
								rangeDropdownOpen = false;
							}}
						>
							{opt.label}
						</button>
					{/each}
					<div class="menu-divider"></div>
					<div class="sa-menu-dates">
						<label class="menu-date-label" for="sa-start-date">From</label>
						<input id="sa-start-date" name="sa-start-date" type="date" class="menu-date-input" bind:value={analyticsCustomStart} />
						<label class="menu-date-label" for="sa-end-date">To</label>
						<input id="sa-end-date" name="sa-end-date" type="date" class="menu-date-input" bind:value={analyticsCustomEnd} />
						<button
							type="button"
							class="btn-apply-range"
							onclick={() => {
								analyticsRangeDays = 'custom';
								rangeDropdownOpen = false;
							}}
						>
							Apply
						</button>
					</div>
				</div>
			{/if}
		</div>

		<button
			type="button"
			class="sa-pill"
			onclick={() => {
				intervalDropdownOpen = false;
				rangeDropdownOpen = false;
				exportAnalytics();
			}}
		>
			<span class="toolbar-icon" style="mask-image: url('/api/dash/icons/import.svg'); -webkit-mask-image: url('/api/dash/icons/import.svg');" aria-hidden="true"></span>
			<span>Download</span>
		</button>
		<button
			type="button"
			class="sa-pill sa-pill-icon"
			aria-label="Refresh"
			onclick={() => {
				intervalDropdownOpen = false;
				rangeDropdownOpen = false;
				onRefresh(typeof analyticsRangeDays === 'number' ? analyticsRangeDays : 120);
			}}
		>
			<svg class={['refresh-svg', { spinning: refreshing }]} viewBox="0 0 512 512" fill="currentColor" width="12" height="12" aria-hidden="true">
				<path d="M142.9 142.9c-17.5 17.5-30.1 38-37.8 59.8c-5.9 16.7-24.2 25.4-40.8 19.5s-25.4-24.2-19.5-40.8C55.6 150.7 73.2 122 97.6 97.6c87.2-87.2 228.3-87.5 315.8-1L455 55c6.9-6.9 17.2-8.9 26.2-5.2s14.8 12.5 14.8 22.2l0 128c0 13.3-10.7 24-24 24l-8.4 0c0 0 0 0 0 0L344 224c-9.7 0-18.5-5.8-22.2-14.8s-1.7-19.3 5.2-26.2l41.1-41.1c-62.6-61.5-163.1-61.2-225.3 1zM16 312c0-13.3 10.7-24 24-24l7.6 0 .7 0L168 288c9.7 0 18.5 5.8 22.2 14.8s1.7 19.3-5.2 26.2l-41.1 41.1c62.6 61.5 163.1 61.2 225.3-1c17.5-17.5 30.1-38 37.8-59.8c5.9-16.7 24.2-25.4 40.8-19.5s25.4 24.2 19.5 40.8c-10.8 30.6-28.4 59.3-52.9 83.8c-87.2 87.2-228.3 87.5-315.8 1L57 457c-6.9 6.9-17.2 8.9-26.2 5.2S16 449.7 16 440l0-119.6-.7-.7 0-7.7z"/>
			</svg>
		</button>
	</div>
</div>

<div class="sa-workspace max-w-5xl" role="tabpanel">
	<div class="sa-layout">
		{#each ANALYTICS_PANELS[analyticsTab] as panel (panel.id)}
			<section class={['sa-panel', 'sa-tile', panel.width === 'full' ? 'is-full' : 'is-half']}>
				<div class="sa-panel-head">
					<div class="sa-panel-title-wrap">
						<h3 class="sa-panel-title">{panel.title}</h3>
						{#if panel.meta}
							<span class="sa-panel-meta">{panel.meta}</span>
						{/if}
					</div>
					<div class="sa-panel-controls">
						{#if panel.views && panel.views.length > 0}
							<div class="sa-mini-pills">
								{#each panel.views as view}
									<button
										type="button"
										class={['sa-mini-pill', { active: (panelViews[panel.id] ?? panel.views[0]) === view }]}
										onclick={() => (panelViews = { ...panelViews, [panel.id]: view })}
									>
										{view}
									</button>
								{/each}
							</div>
						{/if}
						{#if panel.modes && panel.modes.length > 0}
							<div class="sa-mini-pills">
								{#each panel.modes as mode}
									<button
										type="button"
										class={['sa-mini-pill', { active: (panelModes[panel.id] ?? panel.modes[0]) === mode }]}
										onclick={() => (panelModes = { ...panelModes, [panel.id]: mode })}
									>
										{mode}
									</button>
								{/each}
							</div>
						{/if}
					</div>
				</div>

				{#if panel.id === 'overview-records'}
					<div class="sa-stats-grid">
						<div class="sa-stat">
							<span>Peak members</span>
							<strong>{peakMembers.toLocaleString()}</strong>
						</div>
						<div class="sa-stat">
							<span>Peak online</span>
							<strong>{peakOnline.toLocaleString()}</strong>
						</div>
						<div class="sa-stat">
							<span>Net growth</span>
							<strong>{netGrowth > 0 ? `+${netGrowth.toLocaleString()}` : netGrowth.toLocaleString()}</strong>
						</div>
						<div class="sa-stat">
							<span>Snapshots tracked</span>
							<strong>{filteredSnapshots.length}</strong>
						</div>
					</div>
				{:else if (panel.id === 'overview-membership' || panel.id === 'growth-membership') && membershipChart}
					<div class="sa-legend">
						<span class="sa-legend-item">
							<span class="sa-legend-dot"></span>
							<span>Members ({membershipChart.min.toLocaleString()} – {membershipChart.max.toLocaleString()})</span>
						</span>
					</div>
					<div class="chart-box">
						<svg viewBox="0 0 640 140" class="chart-svg" preserveAspectRatio="none" aria-label="Membership over time">
							<polygon points={membershipChart.area} fill="rgba(88, 101, 242, 0.16)" />
							<polyline points={membershipChart.line} fill="none" stroke="#5865f2" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round" />
						</svg>
						<div class="chart-labels">
							<span>{membershipChart.labels[0]}</span>
							<span>{membershipChart.labels[membershipChart.labels.length - 1]}</span>
						</div>
					</div>
				{:else if panel.id === 'activity-heatmap' && heatmapGrid}
					<div class="heatmap-grid" aria-label="7 by 24 activity heatmap">
						{#each heatmapGrid as row}
							<div class="heatmap-row">
								<span class="heatmap-day">{row.label}</span>
								<div class="heatmap-cells">
									{#each row.cells as cell}
										<span
											class="heatmap-cell"
											style="background-color: rgba(88, 101, 242, {cell.alpha});"
											title={cell.title}
										></span>
									{/each}
								</div>
							</div>
						{/each}
					</div>
				{:else if (panel.id === 'activity-forecast' || panel.id === 'activity-members-online' || panel.id === 'audience-online-time') && onlineChart}
					<div class="sa-legend">
						<span class="sa-legend-item">
							<span class="sa-legend-dot" style="background: #23a55a;"></span>
							<span>Online ({onlineChart.min.toLocaleString()} – {onlineChart.max.toLocaleString()})</span>
						</span>
					</div>
					<div class="chart-box">
						<svg viewBox="0 0 640 140" class="chart-svg" preserveAspectRatio="none" aria-label="Online members over time">
							<polygon points={onlineChart.area} fill="rgba(35, 165, 90, 0.16)" />
							<polyline points={onlineChart.line} fill="none" stroke="#23a55a" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round" />
						</svg>
						<div class="chart-labels">
							<span>{onlineChart.labels[0]}</span>
							<span>{onlineChart.labels[onlineChart.labels.length - 1]}</span>
						</div>
					</div>
				{:else if panel.kind === 'stats' && panel.metrics && panel.metrics.length > 0}
					<div class={['sa-stats-grid', { 'two-col': panel.width === 'half' && panel.metrics.length <= 4 }]}>
						{#each panel.metrics as metric}
							<div class="sa-stat">
								<span>{metric.label}</span>
								<strong>{resolveMetricValue(metric)}</strong>
								{#if resolveMetricNote(metric)}
									<small class="sa-stat-note">{resolveMetricNote(metric)}</small>
								{/if}
							</div>
						{/each}
					</div>
				{:else if resolveRankItems(panel.id).length > 0}
					<div class="rank-list">
						{#each resolveRankItems(panel.id) as row, idx}
							<div class="rank-row">
								<span class="rank-name">{idx + 1}. {row.name}</span>
								<span class="rank-val">{row.value}</span>
							</div>
						{/each}
					</div>
				{:else}
					{#if panel.series && panel.series.length > 0}
						<div class="sa-legend">
							{#each panel.series as s}
								<span class="sa-legend-item">
									<span class="sa-legend-dot"></span>
									<span>{s}</span>
								</span>
							{/each}
						</div>
					{/if}
					<div class="sa-empty">{panel.emptyText ?? 'No data recorded for this range yet'}</div>
				{/if}
			</section>
		{/each}
	</div>
</div>

<style>
	.sa-toolbar-row {
		display: flex;
		justify-content: space-between;
		align-items: center;
		flex-wrap: wrap;
		gap: 0.75rem;
		margin-bottom: 1rem;
	}

	.sa-sync-note {
		font-size: 0.75rem;
		color: #949ba4;
	}

	.sa-toolbar-group {
		display: flex;
		align-items: center;
		flex-wrap: wrap;
		gap: 0.5rem;
		margin-left: auto;
	}

	.refresh-svg.spinning {
		animation: spin 0.7s linear infinite;
	}

	@keyframes spin {
		to {
			transform: rotate(360deg);
		}
	}

	.sa-menu-dates {
		display: flex;
		flex-direction: column;
		gap: 0.35rem;
		padding: 0.25rem 0.35rem;
	}

	.btn-apply-range {
		margin-top: 0.2rem;
		height: 1.85rem;
		border: 0;
		border-radius: 0.4rem;
		background: #5865f2;
		color: #ffffff;
		font-family: inherit;
		font-size: 0.75rem;
		font-weight: 500;
		cursor: pointer;
	}

	.sa-workspace {
		padding-top: 0;
	}

	.sa-layout {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 1.5rem;
		align-items: stretch;
	}

	.sa-panel {
		display: flex;
		flex-direction: column;
		min-width: 0;
		background-color: #141417;
		padding: 1rem;
		border-radius: 0.8rem;
	}

	.sa-panel > .sa-empty {
		flex: 1 1 auto;
		height: auto;
	}

	.sa-tile.is-full {
		grid-column: 1 / -1;
	}

	.sa-tile.is-half {
		grid-column: span 1;
	}

	.sa-panel-head {
		display: flex;
		align-items: flex-start;
		justify-content: space-between;
		gap: 0.75rem;
		margin-bottom: 0.875rem;
	}

	.sa-panel-title-wrap {
		min-width: 0;
	}

	.sa-panel-title {
		margin: 0;
		font-size: 0.95rem;
		font-weight: 500;
		line-height: 1.5rem;
		color: #dbdee1;
	}

	.sa-panel-meta {
		display: block;
		margin-top: 0.125rem;
		font-size: 0.75rem;
		line-height: 1.125rem;
		color: #949ba4;
	}

	.sa-panel-controls {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: flex-end;
		gap: 0.5rem;
		margin-left: auto;
	}

	.sa-mini-pills {
		display: flex;
		align-items: center;
		background: #1e1e22;
		border-radius: 0.7rem;
		padding: 0.1875rem;
		gap: 0.1875rem;
	}

	.sa-mini-pill {
		padding: 0.25rem 0.5rem;
		font-size: 0.6875rem;
		font-weight: 500;
		border: 0;
		border-radius: calc(0.7rem - 0.25rem);
		background: transparent;
		color: #949ba4;
		font-family: inherit;
		cursor: pointer;
	}

	.sa-mini-pill.active {
		background: #141417;
		color: #ffffff;
	}

	.sa-stat-note {
		font-size: 0.6875rem;
		color: #949ba4;
	}

	.sa-legend {
		display: flex;
		flex-wrap: wrap;
		gap: 0.125rem 0.375rem;
		margin: -0.25rem 0 0.5rem -0.375rem;
	}

	.sa-legend-item {
		display: inline-flex;
		align-items: center;
		gap: 0.4375rem;
		padding: 0.1875rem 0.375rem;
		font-size: 0.75rem;
		color: #dbdee1;
	}

	.sa-legend-dot {
		width: 0.5rem;
		height: 0.5rem;
		border-radius: 0.125rem;
		flex-shrink: 0;
		background: #5865f2;
	}

	.chart-box {
		display: flex;
		flex-direction: column;
		gap: 0.35rem;
		padding: 0.75rem;
		border-radius: 0.5rem;
		background: #1c1c20;
	}

	.chart-svg {
		width: 100%;
		height: 8.75rem;
		display: block;
	}

	.chart-labels {
		display: flex;
		justify-content: space-between;
		font-size: 0.6875rem;
		color: #949ba4;
	}

	.heatmap-grid {
		display: flex;
		flex-direction: column;
		gap: 0.25rem;
		padding: 0.75rem;
		border-radius: 0.5rem;
		background: #1c1c20;
	}

	.heatmap-row {
		display: grid;
		grid-template-columns: 2.25rem 1fr;
		align-items: center;
		gap: 0.5rem;
	}

	.heatmap-day {
		font-size: 0.6875rem;
		color: #949ba4;
	}

	.heatmap-cells {
		display: grid;
		grid-template-columns: repeat(24, minmax(0, 1fr));
		gap: 0.1875rem;
	}

	.heatmap-cell {
		height: 0.85rem;
		border-radius: 0.1875rem;
	}

	.rank-list {
		display: flex;
		flex-direction: column;
		gap: 0.4rem;
	}

	.rank-row {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 0.75rem;
		padding: 0.5rem 0.75rem;
		border-radius: 0.45rem;
		background: #1c1c20;
		font-size: 0.8125rem;
	}

	.rank-name {
		color: #f2f3f5;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.rank-val {
		color: #949ba4;
		flex-shrink: 0;
	}

	.sa-empty {
		display: flex;
		align-items: center;
		justify-content: center;
		height: 100%;
		min-height: 8rem;
		padding: 1rem;
		border-radius: 0.5rem;
		background: #1c1c20;
		color: #949ba4;
		font-size: 0.8125rem;
		text-align: center;
	}

	@media (max-width: 960px) {
		.sa-layout {
			grid-template-columns: 1fr;
		}

		.sa-tile.is-full,
		.sa-tile.is-half {
			grid-column: auto;
		}
	}

	@media (max-width: 640px) {
		.sa-panel-head {
			flex-wrap: wrap;
		}

		.sa-panel-controls {
			margin-left: 0;
			justify-content: flex-start;
		}

		.sa-toolbar-row {
			justify-content: flex-start;
		}
	}
</style>
