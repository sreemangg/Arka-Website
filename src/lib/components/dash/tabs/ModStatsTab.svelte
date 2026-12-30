<script lang="ts">
	import type { StaffUser, StoredApplication } from '../../../server/db';
	import type { GuildTelemetry } from '../../../server/telemetry';
	import { downloadJson, formatShortDate, type ModStatsRange } from '../utils';

	interface Props {
		applications: StoredApplication[];
		staffList: StaffUser[];
		telemetry: GuildTelemetry | null;
	}

	let { applications, staffList, telemetry }: Props = $props();

	let modRange: ModStatsRange = $state('all');
	let modCustomDate: string = $state('');
	let modDropdownOpen: boolean = $state(false);
	let modSearchQuery: string = $state('');
	let modVisibleLimit: number = $state(10);
	let drilldownOpen: boolean = $state(false);

	const cutoffMs = $derived.by(() => {
		const now = Date.now();
		if (modRange === '24h') return now - 24 * 60 * 60 * 1000;
		if (modRange === '7d') return now - 7 * 24 * 60 * 60 * 1000;
		if (modRange === '30d') return now - 30 * 24 * 60 * 60 * 1000;
		if (modRange === 'custom' && modCustomDate) {
			const parsed = Date.parse(modCustomDate);
			if (!Number.isNaN(parsed)) return parsed;
		}
		return 0;
	});

	function inRange(iso: string): boolean {
		if (!cutoffMs) return true;
		const t = Date.parse(iso);
		return !Number.isNaN(t) && t >= cutoffMs;
	}

	const modFilteredApps = $derived(applications.filter((app) => inRange(app.createdAt)));
	const modFilteredAudit = $derived(
		(telemetry?.recentModActions ?? []).filter((a) => inRange(a.createdAt))
	);

	const modApprovedCount = $derived(
		modFilteredApps.filter((app) => app.status === 'approved').length
	);
	const modRejectedCount = $derived(
		modFilteredApps.filter((app) => app.status === 'rejected').length
	);
	const modPendingCount = $derived(
		modFilteredApps.filter((app) => app.status === 'pending').length
	);

	const openTicketCount = 0;
	const claimedTicketCount = 0;
	const closedTicketCount = 0;

	const modTotalCases = $derived(
		modFilteredAudit.length + modApprovedCount + modRejectedCount
	);
	const modTotalTickets = 0;
	const modAvgPerStaff = $derived(
		staffList.length > 0
			? (modTotalCases / staffList.length).toFixed(1)
			: String(modTotalCases)
	);

	const modTopStaff = $derived.by(() => {
		const counts = new Map<string, number>();
		for (const a of modFilteredAudit) {
			if (a.moderator) {
				counts.set(a.moderator, (counts.get(a.moderator) ?? 0) + 1);
			}
		}
		let bestName = '';
		let bestScore = 0;
		for (const [name, score] of counts.entries()) {
			if (score > bestScore) {
				bestName = name;
				bestScore = score;
			}
		}
		return bestName || (staffList[0]?.displayName ?? 'None');
	});

	const modRangeLabel = $derived.by(() => {
		if (modRange === '24h') return 'Last 24 hours';
		if (modRange === '7d') return 'Last 7 days';
		if (modRange === '30d') return 'Last 30 days';
		if (modRange === 'custom' && modCustomDate) return `Since ${modCustomDate}`;
		return 'All time';
	});

	interface UnifiedAction {
		readonly uid: string;
		readonly title: string;
		readonly subtitle: string;
		readonly badge: string;
		readonly tone: 'approved' | 'pending' | 'rejected';
		readonly createdAt: string;
	}

	const unifiedActions = $derived.by((): UnifiedAction[] => {
		const items: UnifiedAction[] = [];

		for (const a of modFilteredAudit) {
			items.push({
				uid: `audit-${a.id}`,
				title: `${a.action} · ${a.target}`,
				subtitle: `By ${a.moderator}${a.reason ? ` · ${a.reason}` : ''} · ${formatShortDate(a.createdAt)}`,
				badge: a.action,
				tone: a.action === 'Unban' ? 'approved' : 'rejected',
				createdAt: a.createdAt
			});
		}

		for (const app of modFilteredApps) {
			items.push({
				uid: `app-${app.id}`,
				title: `App #${app.id} · ${app.minecraftIgn}`,
				subtitle: `@${app.discordUsername} (${app.discordId}) · ${formatShortDate(app.createdAt)}`,
				badge: app.status,
				tone: app.status,
				createdAt: app.createdAt
			});
		}

		items.sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
		return items;
	});

	const modSearchedActions = $derived.by(() => {
		const q = modSearchQuery.trim().toLowerCase();
		if (!q) return unifiedActions;
		return unifiedActions.filter(
			(item) =>
				item.title.toLowerCase().includes(q) ||
				item.subtitle.toLowerCase().includes(q) ||
				item.badge.toLowerCase().includes(q)
		);
	});

	const modVisibleActions = $derived(modSearchedActions.slice(0, modVisibleLimit));

	function exportModStats(): void {
		downloadJson(`moderator-statistics-${modRange}.json`, {
			range: modRangeLabel,
			totalCases: modTotalCases,
			totalTickets: modTotalTickets,
			approvedApps: modApprovedCount,
			rejectedApps: modRejectedCount,
			pendingApps: modPendingCount,
			openTickets: openTicketCount,
			claimedTickets: claimedTicketCount,
			closedTickets: closedTicketCount,
			averagePerModerator: modAvgPerStaff,
			mostActiveModerator: modTopStaff,
			actions: modSearchedActions
		});
	}

	function handleWindowClick(e: MouseEvent): void {
		const target = e.target;
		if (!(target instanceof Element) || !target.closest('.dropdown-wrap')) {
			modDropdownOpen = false;
		}
	}

	function handleKeydown(e: KeyboardEvent): void {
		if (e.key === 'Escape') {
			modDropdownOpen = false;
			drilldownOpen = false;
		}
	}
</script>

<svelte:window onclick={handleWindowClick} onkeydown={handleKeydown} />

<div class="max-w-5xl space-y-6">
	<div class="discord-card">
		<div class="card-header-row">
			<h3 class="card-title">Statistics</h3>
			<div class="toolbar-row">
				<div class="dropdown-wrap">
					<button
						type="button"
						class="sa-pill"
						onclick={() => (modDropdownOpen = !modDropdownOpen)}
					>
						<span class="toolbar-icon" style="mask-image: url('/api/dash/icons/clock.svg'); -webkit-mask-image: url('/api/dash/icons/clock.svg');" aria-hidden="true"></span>
						<span>{modRangeLabel}</span>
					</button>
					{#if modDropdownOpen}
						<div class="custom-dropdown" role="menu">
							{#each [
								{ id: 'all', label: 'All time' },
								{ id: '24h', label: 'Last 24 hours' },
								{ id: '7d', label: 'Last 7 days' },
								{ id: '30d', label: 'Last 30 days' }
							] as opt}
								<button
									type="button"
									class={['dropdown-option', { 'dropdown-selected': modRange === opt.id }]}
									onclick={() => {
										modRange = opt.id as ModStatsRange;
										modDropdownOpen = false;
									}}
								>
									{opt.label}
								</button>
							{/each}
							<div class="menu-divider"></div>
							<label class="menu-date-label" for="modstats-custom-date">Since date</label>
							<input
								id="modstats-custom-date"
								type="date"
								class="menu-date-input"
								bind:value={modCustomDate}
								onchange={() => {
									modRange = 'custom';
									modDropdownOpen = false;
								}}
							/>
						</div>
					{/if}
				</div>

				<button
					type="button"
					class="sa-pill"
					onclick={() => {
						modDropdownOpen = false;
						drilldownOpen = true;
					}}
				>
					<span class="toolbar-icon" style="mask-image: url('/api/dash/icons/graph.svg'); -webkit-mask-image: url('/api/dash/icons/graph.svg');" aria-hidden="true"></span>
					<span>Drilldown</span>
				</button>

				<button
					type="button"
					class="sa-pill"
					onclick={() => {
						modDropdownOpen = false;
						exportModStats();
					}}
				>
					<span class="toolbar-icon" style="mask-image: url('/api/dash/icons/import.svg'); -webkit-mask-image: url('/api/dash/icons/import.svg');" aria-hidden="true"></span>
					<span>Download</span>
				</button>
			</div>
		</div>

		<div class="sa-stats-grid">
			<div class="sa-stat">
				<span>Total cases</span>
				<strong>{modTotalCases}</strong>
			</div>
			<div class="sa-stat">
				<span>Total tickets</span>
				<strong>{modTotalTickets}</strong>
			</div>
			<div class="sa-stat">
				<span>Average activity per moderator</span>
				<strong>{modAvgPerStaff}</strong>
			</div>
			<button
				type="button"
				class="sa-stat sa-stat-btn"
				onclick={() => (drilldownOpen = true)}
			>
				<span>Most active moderator</span>
				<strong class="truncate">{modTopStaff}</strong>
			</button>
		</div>
	</div>

	<div class="discord-card">
		<div class="card-header-row">
			<h3 class="card-title">Recent Actions</h3>
			<input
				id="modstats-search-input"
				name="modstats-search"
				type="text"
				class="input-discord"
				placeholder="Search username, user ID, case type, case ID"
				bind:value={modSearchQuery}
			/>
		</div>

		{#if modVisibleActions.length === 0}
			<p class="muted-msg">No case or ticket activity tracked yet</p>
		{:else}
			<div class="actions-list">
				{#each modVisibleActions as item (item.uid)}
					<div class="action-item">
						<div class="action-item-left">
							<strong>{item.title}</strong>
							<span class="action-sub">{item.subtitle}</span>
						</div>
						<span class={['status-pill', item.tone]}>{item.badge}</span>
					</div>
				{/each}
			</div>
			{#if modSearchedActions.length > modVisibleLimit}
				<div class="load-more-wrap">
					<button
						type="button"
						class="sa-pill"
						onclick={() => (modVisibleLimit += 10)}
					>
						Load more
					</button>
				</div>
			{/if}
		{/if}
	</div>
</div>

{#if drilldownOpen}
	<div
		class="modal-backdrop"
		role="presentation"
		onclick={(e) => {
			if (e.target === e.currentTarget) drilldownOpen = false;
		}}
	>
		<div class="modal-card" role="dialog" aria-modal="true" aria-label="Moderator Drilldown">
			<div class="modal-head">
				<h3>Moderator Drilldown</h3>
				<button type="button" class="modal-close" onclick={() => (drilldownOpen = false)} aria-label="Close">×</button>
			</div>
			<div class="sa-stats-grid three-col">
				<div class="sa-stat">
					<span>Total cases</span>
					<strong>{modTotalCases}</strong>
				</div>
				<div class="sa-stat">
					<span>Total tickets</span>
					<strong>{modTotalTickets}</strong>
				</div>
				<div class="sa-stat">
					<span>Average per moderator</span>
					<strong>{modAvgPerStaff}</strong>
				</div>
			</div>
			<div class="drilldown-staff">
				<h4>Active Staff ({staffList.length})</h4>
				{#if staffList.length === 0}
					<p class="muted-msg">No staff recorded yet.</p>
				{:else}
					{#each staffList as member (member.id)}
						<div class="drilldown-row">
							<span>{member.displayName}</span>
							<span class="stat-mono">{member.discordId}</span>
						</div>
					{/each}
				{/if}
			</div>
		</div>
	</div>
{/if}

<style>
	.actions-list {
		display: flex;
		flex-direction: column;
		gap: 0.5rem;
	}

	.action-item {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 1rem;
		padding: 0.65rem 0.85rem;
		border-radius: 0.5rem;
		background: #1c1c20;
	}

	.action-item-left {
		display: flex;
		flex-direction: column;
		gap: 0.15rem;
		min-width: 0;
	}

	.action-item-left strong {
		font-size: 0.875rem;
		color: #f2f3f5;
	}

	.action-sub {
		font-size: 0.75rem;
		color: #949ba4;
	}

	.load-more-wrap {
		margin-top: 0.75rem;
		display: flex;
		justify-content: center;
	}

	.stat-mono {
		font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
		font-size: 0.8125rem;
	}
</style>
