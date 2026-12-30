<script lang="ts">
	import { invalidateAll } from '$app/navigation';
	import type {
		ApplicationRole,
		ApplicationRoleSettings,
		ApplicationStatus,
		StoredApplication
	} from '../../../server/db';
	import { readErrorMessage } from '../utils';

	interface GuildRoleOption {
		readonly id: string;
		readonly name: string;
	}

	interface Props {
		applications: StoredApplication[];
		roleSettings: ApplicationRoleSettings;
		guildRoles?: readonly GuildRoleOption[];
		statusFilter: 'all' | ApplicationStatus;
	}

	let { applications, roleSettings, guildRoles = [], statusFilter }: Props = $props();

	let selectedAppId: number | null = $state(null);
	let actionError: string = $state('');
	let actionNotice: string = $state('');
	let busy: boolean = $state(false);
	let savingSettings: boolean = $state(false);

	const ROLE_LABELS: Record<ApplicationRole, string> = {
		developer: 'Developer',
		moderator: 'Moderator',
		media: 'Media'
	};

	const filteredApplications = $derived(
		statusFilter === 'all'
			? applications
			: applications.filter((app) => app.status === statusFilter)
	);

	const selectedApp: StoredApplication | null = $derived(
		filteredApplications.find((app) => app.id === selectedAppId) ?? filteredApplications[0] ?? null
	);

	function detailStr(app: StoredApplication, key: string): string {
		const val = app.details?.[key];
		return typeof val === 'string' ? val : '';
	}

	function detailNum(app: StoredApplication, key: string): number {
		const val = Number(app.details?.[key]);
		return Number.isFinite(val) ? val : 0;
	}

	async function toggleRoleSetting(role: ApplicationRole): Promise<void> {
		if (savingSettings) return;
		savingSettings = true;
		actionError = '';
		try {
			const next: ApplicationRoleSettings = {
				developer: role === 'developer' ? !roleSettings.developer : roleSettings.developer,
				moderator: role === 'moderator' ? !roleSettings.moderator : roleSettings.moderator,
				media: role === 'media' ? !roleSettings.media : roleSettings.media,
				developerRoleId: roleSettings.developerRoleId ?? '',
				moderatorRoleId: roleSettings.moderatorRoleId ?? '',
				mediaRoleId: roleSettings.mediaRoleId ?? ''
			};
			const res = await fetch('/api/applications/settings', {
				method: 'PUT',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify(next)
			});
			if (!res.ok) {
				actionError = readErrorMessage(
					await res.json().catch(() => null),
					'Failed to update application settings.'
				);
				return;
			}
			await invalidateAll();
		} catch {
			actionError = 'Network error while updating application settings.';
		} finally {
			savingSettings = false;
		}
	}

	async function updateRoleMapping(role: ApplicationRole, discordRoleId: string): Promise<void> {
		if (savingSettings) return;
		savingSettings = true;
		actionError = '';
		try {
			const next: ApplicationRoleSettings = {
				developer: roleSettings.developer,
				moderator: roleSettings.moderator,
				media: roleSettings.media,
				developerRoleId: role === 'developer' ? discordRoleId : roleSettings.developerRoleId ?? '',
				moderatorRoleId: role === 'moderator' ? discordRoleId : roleSettings.moderatorRoleId ?? '',
				mediaRoleId: role === 'media' ? discordRoleId : roleSettings.mediaRoleId ?? ''
			};
			const res = await fetch('/api/applications/settings', {
				method: 'PUT',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify(next)
			});
			if (!res.ok) {
				actionError = readErrorMessage(
					await res.json().catch(() => null),
					'Failed to save role mapping.'
				);
				return;
			}
			await invalidateAll();
		} catch {
			actionError = 'Network error while saving role mapping.';
		} finally {
			savingSettings = false;
		}
	}

	async function setApplicationStatus(id: number, status: ApplicationStatus): Promise<void> {
		if (busy) return;
		busy = true;
		actionError = '';
		actionNotice = '';
		try {
			const res = await fetch('/api/applications', {
				method: 'PATCH',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ id, status })
			});
			const json = (await res.json().catch(() => null)) as Record<string, unknown> | null;
			if (!res.ok) {
				actionError = readErrorMessage(json, 'Failed to update status.');
				return;
			}
			const parts: string[] = [status === 'approved' ? 'Approved' : 'Rejected'];
			if (status === 'approved') {
				if (json?.roleAssigned === true) parts.push('Role assigned');
				else if (typeof json?.roleError === 'string' && json.roleError) {
					parts.push(`Role: ${json.roleError}`);
				}
			}
			if (json?.dmSent === true) parts.push('Components V2 DM sent');
			else if (typeof json?.dmError === 'string' && json.dmError) {
				parts.push(`DM: ${json.dmError}`);
			}
			actionNotice = parts.join(' · ');
			await invalidateAll();
		} catch {
			actionError = 'Network error while updating application.';
		} finally {
			busy = false;
		}
	}

	async function removeApplication(id: number): Promise<void> {
		if (busy) return;
		busy = true;
		actionError = '';
		try {
			const res = await fetch('/api/applications', {
				method: 'DELETE',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ id })
			});
			if (!res.ok) {
				actionError = readErrorMessage(
					await res.json().catch(() => null),
					'Failed to delete application.'
				);
				return;
			}
			if (selectedAppId === id) {
				selectedAppId = null;
			}
			await invalidateAll();
		} catch {
			actionError = 'Network error while deleting application.';
		} finally {
			busy = false;
		}
	}
</script>

<section class="role-toggles-bar" aria-label="Application role availability">
	<div class="role-toggles-copy">
		<span class="role-toggles-title">Open Application Roles</span>
		<span class="role-toggles-sub">Disable any role to close submissions on the home page.</span>
	</div>
	<div class="role-toggles-group">
		{#each (['developer', 'moderator', 'media'] as const) as role (role)}
			<div class="role-config-item">
				<button
					type="button"
					class={['role-toggle-pill', { enabled: roleSettings[role] }]}
					disabled={savingSettings}
					aria-pressed={roleSettings[role]}
					onclick={() => void toggleRoleSetting(role)}
				>
					<span class="role-dot" aria-hidden="true"></span>
					<span>{ROLE_LABELS[role]}</span>
					<span class="role-state">{roleSettings[role] ? 'Open' : 'Closed'}</span>
				</button>
				{#if guildRoles.length > 0}
					<select
						class="role-map-select"
						aria-label="{ROLE_LABELS[role]} auto-assign Discord role"
						value={role === 'developer'
							? roleSettings.developerRoleId ?? ''
							: role === 'moderator'
								? roleSettings.moderatorRoleId ?? ''
								: roleSettings.mediaRoleId ?? ''}
						disabled={savingSettings}
						onchange={(e) => void updateRoleMapping(role, e.currentTarget.value)}
					>
						<option value="">Auto-match {ROLE_LABELS[role]} role</option>
						{#each guildRoles as gr (gr.id)}
							<option value={gr.id}>@{gr.name}</option>
						{/each}
					</select>
				{/if}
			</div>
		{/each}
	</div>
</section>

{#if actionError}
	<p class="error-text banner-err">{actionError}</p>
{:else if actionNotice}
	<p class="notice-text banner-err">{actionNotice}</p>
{/if}

{#if filteredApplications.length === 0}
	<div class="empty-center">
		<div class="empty-center-inner">
			<img src="/api/dash/icons/chat.svg" alt="" width="40" height="40" class="empty-icon" />
			<p class="empty-title">Applications</p>
			<p class="empty-desc">No applications in this view yet.</p>
		</div>
	</div>
{:else}
	<div class="apps-grid">
		<div class="apps-list">
			{#each filteredApplications as app (app.id)}
				<button
					type="button"
					class={['app-row', { selected: selectedApp?.id === app.id }]}
					onclick={() => (selectedAppId = app.id)}
				>
					<div class="app-row-top">
						<div class="app-row-title">
							<strong>{app.minecraftIgn}</strong>
							<span class={['role-pill', app.role]}>{ROLE_LABELS[app.role]}</span>
						</div>
						<span class={['status-pill', app.status]}>{app.status}</span>
					</div>
					<span class="app-sub">@{app.discordUsername} · {app.age} yrs · {app.timezone}</span>
				</button>
			{/each}
		</div>

		{#if selectedApp}
			<div class="app-detail">
				<div class="detail-head">
					<div>
						<div class="detail-title-row">
							<h2>{selectedApp.minecraftIgn}</h2>
							<span class={['role-pill', selectedApp.role]}>{ROLE_LABELS[selectedApp.role]}</span>
						</div>
						<p>
							Discord: {selectedApp.discordUsername} ({selectedApp.discordId})
						</p>
					</div>
					<span class={['status-pill', selectedApp.status]}>{selectedApp.status}</span>
				</div>

				<div class="detail-actions">
					<button
						type="button"
						class="btn-approve"
						disabled={busy}
						onclick={() => setApplicationStatus(selectedApp.id, 'approved')}
					>
						Approve
					</button>
					<button
						type="button"
						class="btn-reject"
						disabled={busy}
						onclick={() => setApplicationStatus(selectedApp.id, 'rejected')}
					>
						Reject
					</button>
					<button
						type="button"
						class="btn-delete"
						disabled={busy}
						onclick={() => removeApplication(selectedApp.id)}
					>
						Delete
					</button>
				</div>

				<dl class="detail-fields">
					<div><dt>Age / 18+</dt><dd>{selectedApp.age} ({selectedApp.is18Plus})</dd></div>
					<div><dt>Time Zone</dt><dd>{selectedApp.timezone}</dd></div>

					{#if selectedApp.role === 'media'}
						<div>
							<dt>YouTube Channel</dt>
							<dd>
								{#if detailStr(selectedApp, 'youtubeUrl')}
									<a
										class="detail-link"
										href={detailStr(selectedApp, 'youtubeUrl')}
										target="_blank"
										rel="noopener noreferrer"
									>
										{detailStr(selectedApp, 'channelTitle')
											? `${detailStr(selectedApp, 'channelTitle')} (${detailStr(selectedApp, 'youtubeUrl')})`
											: detailStr(selectedApp, 'youtubeUrl')}
									</a>
								{:else}
									—
								{/if}
							</dd>
						</div>
						<div>
							<dt>Verified Channel</dt>
							<dd>
								{detailNum(selectedApp, 'detectedSubscribers') > 0
									? `${detailNum(selectedApp, 'detectedSubscribers').toLocaleString()} subscribers detected`
									: 'YouTube channel verified'}
							</dd>
						</div>
						<div><dt>Content Style</dt><dd>{detailStr(selectedApp, 'contentStyle') || '—'}</dd></div>
						<div><dt>Upload Frequency</dt><dd>{detailStr(selectedApp, 'uploadFrequency') || '—'}</dd></div>
						{#if detailStr(selectedApp, 'sampleVideoUrl')}
							<div>
								<dt>Sample Video</dt>
								<dd>
									<a
										class="detail-link"
										href={detailStr(selectedApp, 'sampleVideoUrl')}
										target="_blank"
										rel="noopener noreferrer"
									>
										{detailStr(selectedApp, 'sampleVideoUrl')}
									</a>
								</dd>
							</div>
						{/if}
						<div><dt>Why Arka SMP</dt><dd>{selectedApp.motivation}</dd></div>
					{:else if selectedApp.role === 'developer'}
						<div><dt>Languages</dt><dd>{selectedApp.languages}</dd></div>
						<div><dt>Tech Stack / Skills</dt><dd>{detailStr(selectedApp, 'techStack') || '—'}</dd></div>
						<div><dt>Experience</dt><dd>{detailStr(selectedApp, 'experienceYears') || '—'}</dd></div>
						{#if detailStr(selectedApp, 'githubUrl')}
							<div>
								<dt>GitHub</dt>
								<dd>
									<a
										class="detail-link"
										href={detailStr(selectedApp, 'githubUrl')}
										target="_blank"
										rel="noopener noreferrer"
									>
										{detailStr(selectedApp, 'githubUrl')}
									</a>
								</dd>
							</div>
						{/if}
						{#if detailStr(selectedApp, 'websiteUrl')}
							<div>
								<dt>Website</dt>
								<dd>
									<a
										class="detail-link"
										href={detailStr(selectedApp, 'websiteUrl')}
										target="_blank"
										rel="noopener noreferrer"
									>
										{detailStr(selectedApp, 'websiteUrl')}
									</a>
								</dd>
							</div>
						{/if}
						<div><dt>Past Projects & Plugins</dt><dd>{detailStr(selectedApp, 'pastProjects') || '—'}</dd></div>
						<div><dt>Availability</dt><dd>{selectedApp.activeTimesUtc} ({selectedApp.dailyHours})</dd></div>
						<div><dt>Motivation</dt><dd>{selectedApp.motivation}</dd></div>
					{:else}
						<div><dt>Languages</dt><dd>{selectedApp.languages}</dd></div>
						<div><dt>Discord Bots</dt><dd>{selectedApp.usedBots} {selectedApp.botList ? `— ${selectedApp.botList}` : ''}</dd></div>
						<div><dt>Active Times (UTC)</dt><dd>{selectedApp.activeTimesUtc} ({selectedApp.dailyHours})</dd></div>
						<div><dt>2FA Willing</dt><dd>{selectedApp.willing2fa}</dd></div>
						<div><dt>Discord Mod History</dt><dd>{selectedApp.modDiscordBefore} {selectedApp.modDiscordDetails ? `— ${selectedApp.modDiscordDetails}` : ''}</dd></div>
						{#if selectedApp.modOutsideDetails}
							<div><dt>Outside Mod History</dt><dd>{selectedApp.modOutsideDetails}</dd></div>
						{/if}
						<div><dt>Motivation</dt><dd>{selectedApp.motivation}</dd></div>
						<div><dt>Moderation Approach</dt><dd>{selectedApp.modThoughtProcess}</dd></div>
						<div><dt>Server State</dt><dd>{selectedApp.serverStateFeeling}</dd></div>
						<div><dt>Moderation State</dt><dd>{selectedApp.modStateFeeling}</dd></div>
						<div><dt>Minecraft Hours</dt><dd>{selectedApp.minecraftHours}</dd></div>
						<div><dt>Server Opinion</dt><dd>{selectedApp.serverOpinion}</dd></div>
						<div><dt>Case 1 (Spam)</dt><dd>{selectedApp.caseSpam}</dd></div>
						<div><dt>Case 2 (Modmail DM)</dt><dd>{selectedApp.caseDm}</dd></div>
						<div><dt>Case 3 (E-date)</dt><dd>{selectedApp.caseEdate}</dd></div>
					{/if}
				</dl>
			</div>
		{/if}
	</div>
{/if}

<style>
	.role-toggles-bar {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 1rem;
		flex-wrap: wrap;
		padding: 0.85rem 1rem;
		margin-bottom: 1rem;
		border-radius: 0.8rem;
		background-color: #141417;
		border: 1px solid rgba(255, 255, 255, 0.08);
	}

	.role-toggles-copy {
		display: flex;
		flex-direction: column;
		gap: 0.15rem;
	}

	.role-toggles-title {
		font-size: 0.9375rem;
		font-weight: 700;
		color: #f2f3f5;
	}

	.role-toggles-sub {
		font-size: 0.8125rem;
		font-weight: 500;
		color: #949ba4;
	}

	.role-toggles-group {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		flex-wrap: wrap;
	}

	.role-config-item {
		display: flex;
		align-items: center;
		gap: 0.35rem;
	}

	.role-map-select {
		height: 2.15rem;
		max-width: 11.5rem;
		padding: 0 0.55rem;
		border-radius: 0.55rem;
		border: 1px solid rgba(255, 255, 255, 0.1);
		background-color: #1c1c20;
		color: #dbdee1;
		font-family: inherit;
		font-size: 0.75rem;
		font-weight: 500;
		outline: none;
		cursor: pointer;
	}

	.notice-text {
		margin: 0;
		font-size: 0.8125rem;
		font-weight: 600;
		color: #7ee3a8;
	}

	.role-toggle-pill {
		display: inline-flex;
		align-items: center;
		gap: 0.45rem;
		padding: 0.45rem 0.85rem;
		border-radius: 0.6rem;
		border: 1px solid rgba(255, 255, 255, 0.1);
		background-color: #1c1c20;
		color: #949ba4;
		font-family: inherit;
		font-size: 0.875rem;
		font-weight: 600;
		cursor: pointer;
		transition: background-color 0.15s ease, border-color 0.15s ease, color 0.15s ease;
	}

	.role-toggle-pill:hover {
		background-color: #222328;
		color: #dbdee1;
	}

	.role-toggle-pill.enabled {
		border-color: rgba(35, 165, 90, 0.45);
		background-color: rgba(35, 165, 90, 0.12);
		color: #f2f3f5;
	}

	.role-dot {
		width: 0.45rem;
		height: 0.45rem;
		border-radius: 9999px;
		background-color: #ed4245;
	}

	.role-toggle-pill.enabled .role-dot {
		background-color: #23a55a;
	}

	.role-state {
		font-size: 0.75rem;
		font-weight: 600;
		opacity: 0.85;
	}

	.apps-grid {
		display: grid;
		grid-template-columns: minmax(15rem, 20rem) 1fr;
		gap: 1rem;
		align-items: start;
	}

	.apps-list {
		display: flex;
		flex-direction: column;
		gap: 0.5rem;
	}

	.app-row {
		width: 100%;
		text-align: left;
		padding: 0.85rem;
		border-radius: 0.7rem;
		border: 1px solid rgba(255, 255, 255, 0.06);
		background-color: #141417;
		color: #f2f3f5;
		font-family: inherit;
		cursor: pointer;
		display: flex;
		flex-direction: column;
		gap: 0.35rem;
	}

	.app-row.selected {
		border-color: #5865f2;
		background-color: #181a24;
	}

	.app-row-top {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 0.5rem;
	}

	.app-row-title,
	.detail-title-row {
		display: flex;
		align-items: center;
		gap: 0.45rem;
		min-width: 0;
	}

	.role-pill {
		font-size: 0.75rem;
		font-weight: 700;
		padding: 0.15rem 0.5rem;
		border-radius: 0.375rem;
		text-transform: uppercase;
		letter-spacing: 0.02em;
	}

	.role-pill.developer {
		background: rgba(88, 101, 242, 0.22);
		color: #c9cdfb;
	}

	.role-pill.moderator {
		background: rgba(35, 165, 90, 0.2);
		color: #7ee3a8;
	}

	.role-pill.media {
		background: rgba(237, 66, 69, 0.2);
		color: #ff9c9e;
	}

	.app-sub {
		font-size: 0.8125rem;
		font-weight: 500;
		color: #949ba4;
	}

	.app-detail {
		padding: 1.25rem;
		border-radius: 0.8rem;
		background-color: #141417;
		border: 1px solid rgba(255, 255, 255, 0.06);
	}

	.detail-head {
		display: flex;
		justify-content: space-between;
		align-items: flex-start;
		gap: 1rem;
		margin-bottom: 1rem;
	}

	.detail-head h2 {
		margin: 0;
		font-size: 1.05rem;
		color: #f2f3f5;
	}

	.detail-head p {
		margin: 0.2rem 0 0;
		font-size: 0.85rem;
		color: #949ba4;
	}

	.detail-actions {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem;
		margin-bottom: 1.25rem;
	}

	.detail-fields {
		margin: 0;
		display: grid;
		gap: 0.85rem;
	}

	.detail-fields dt {
		font-size: 0.8125rem;
		font-weight: 700;
		color: #949ba4;
		margin-bottom: 0.15rem;
	}

	.detail-fields dd {
		margin: 0;
		font-size: 0.9375rem;
		font-weight: 500;
		color: #dbdee1;
		white-space: pre-wrap;
	}

	.detail-link {
		color: #8ea1ff;
		text-decoration: underline;
		word-break: break-all;
	}

	.btn-approve,
	.btn-reject {
		border: 0;
		border-radius: 0.5rem;
		font-family: inherit;
		font-size: 0.875rem;
		font-weight: 600;
		padding: 0.5rem 0.95rem;
		cursor: pointer;
	}

	.btn-approve {
		background-color: #23a55a;
		color: #ffffff;
	}

	.btn-reject {
		background-color: #d83a42;
		color: #ffffff;
	}

	.error-text {
		margin: 0;
		font-size: 0.8125rem;
		color: #fa777c;
	}

	.banner-err {
		margin-bottom: 0.75rem;
	}

	@media (max-width: 960px) {
		.apps-grid {
			grid-template-columns: 1fr;
		}
	}

	@media (max-width: 640px) {
		.role-toggles-bar {
			padding: 0.75rem;
		}

		.role-toggles-group {
			width: 100%;
		}

		.role-toggle-pill {
			flex: 1 1 auto;
			justify-content: center;
		}

		.app-detail {
			padding: 1rem;
		}
	}
</style>
