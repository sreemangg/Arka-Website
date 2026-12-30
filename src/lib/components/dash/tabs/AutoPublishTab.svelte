<script lang="ts">
	interface AutoPublishRule {
		readonly id: number;
		readonly name: string;
		readonly channels: string;
		readonly paused: boolean;
	}

	interface Props {
		createOpen?: boolean;
	}

	let { createOpen = $bindable(false) }: Props = $props();

	let autoPublishRules: AutoPublishRule[] = $state([]);
	let autoPublishSearch: string = $state('');
	let autoPublishNameInput: string = $state('');
	let autoPublishChannelsInput: string = $state('');
	let autoPublishRolesInput: string = $state('');
	let autoPublishUsersInput: string = $state('');
	let apSettingsOpen: boolean = $state(false);
	let apLogChannel: string = $state('');
	let apGlobalOpen: boolean = $state(false);
	let apGlobalRoles: string = $state('');
	let apGlobalUsers: string = $state('');

	function handleKeydown(e: KeyboardEvent): void {
		if (e.key === 'Escape') {
			createOpen = false;
			apSettingsOpen = false;
			apGlobalOpen = false;
		}
	}
</script>

<svelte:window onkeydown={handleKeydown} />

<div class="max-w-3xl">
	<div class="section-sub-header">
		<div class="toolbar-row">
			<button type="button" class="btn-discord btn-secondary" onclick={() => (apSettingsOpen = true)}>
				<svg viewBox="0 0 512 512" fill="currentColor" width="13" height="13" aria-hidden="true">
					<path d="M495.9 166.6c3.2 8.7 .5 18.4-6.4 24.6l-43.3 39.4c1.1 8.3 1.7 16.8 1.7 25.4s-.6 17.1-1.7 25.4l43.3 39.4c6.9 6.2 9.6 15.9 6.4 24.6c-4.4 11.9-9.7 23.3-15.8 34.3l-4.7 8.1c-6.6 11-14 21.4-22.1 31.2c-5.9 7.2-15.7 9.6-24.5 6.8l-55.7-17.7c-13.4 10.3-28.2 18.9-44 25.4l-12.5 57.1c-2 9.1-9 16.3-18.2 17.8c-13.8 2.3-28 3.5-42.5 3.5s-28.7-1.2-42.5-3.5c-9.2-1.5-16.2-8.7-18.2-17.8l-12.5-57.1c-15.8-6.5-30.6-15.1-44-25.4L83.1 425.9c-8.8 2.8-18.6 .3-24.5-6.8c-8.1-9.8-15.5-20.2-22.1-31.2l-4.7-8.1c-6.1-11-11.4-22.4-15.8-34.3c-3.2-8.7-.5-18.4 6.4-24.6l43.3-39.4C64.6 273.1 64 264.6 64 256s.6-17.1 1.7-25.4L22.4 191.2c-6.9-6.2-9.6-15.9-6.4-24.6c4.4-11.9 9.7-23.3 15.8-34.3l4.7-8.1c6.6-11 14-21.4 22.1-31.2c5.9-7.2 15.7-9.6 24.5-6.8l55.7 17.7c13.4-10.3 28.2-18.9 44-25.4l12.5-57.1c2-9.1 9-16.3 18.2-17.8C227.3 1.2 241.5 0 256 0s28.7 1.2 42.5 3.5c9.2 1.5 16.2 8.7 18.2 17.8l12.5 57.1c15.8 6.5 30.6 15.1 44 25.4l55.7-17.7c8.8-2.8 18.6-.3 24.5 6.8c8.1 9.8 15.5 20.2 22.1 31.2l4.7 8.1c6.1 11 11.4 22.4 15.8 34.3zM256 336a80 80 0 1 0 0-160 80 80 0 1 0 0 160z"/>
				</svg>
				<span>Settings</span>
			</button>
			<button type="button" class="btn-discord btn-secondary" onclick={() => (apGlobalOpen = true)}>
				<span class="toolbar-icon" style="mask-image: url('/api/dash/icons/role.svg'); -webkit-mask-image: url('/api/dash/icons/role.svg');" aria-hidden="true"></span>
				<span>Global Publishers</span>
			</button>
		</div>
		{#if autoPublishRules.length > 0}
			<input
				id="autopublish-search-input"
				name="autopublish-search"
				type="text"
				class="input-discord"
				placeholder="Search rules, channels, or publishers"
				bind:value={autoPublishSearch}
			/>
		{/if}
	</div>

	{#if autoPublishRules.length === 0}
		<div class="empty-center">
			<div class="empty-center-inner">
				<img src="/api/dash/icons/announcement.svg" alt="" width="40" height="40" class="empty-icon" />
				<p class="empty-title">Auto-publishing</p>
				<p class="empty-desc">Create a rule to crosspost announcement messages automatically.</p>
			</div>
		</div>
	{:else}
		<div class="feature-list">
			{#each autoPublishRules.filter((rule) => !autoPublishSearch || rule.name.toLowerCase().includes(autoPublishSearch.toLowerCase()) || rule.channels.toLowerCase().includes(autoPublishSearch.toLowerCase())) as rule (rule.id)}
				<div class="feature-tile">
					<div class="feature-tile-layout">
						<div class="feature-tile-content">
							<span class="feature-tile-title">{rule.name}</span>
							<span class="feature-tile-meta">Channels: #{rule.channels}</span>
						</div>
						<div class="feature-tile-actions">
							<span class={['status-pill', rule.paused ? 'pending' : 'approved']}>
								{rule.paused ? 'Paused' : 'Active'}
							</span>
							<button
								type="button"
								class="btn-discord btn-secondary btn-sm"
								onclick={() => {
									autoPublishRules = autoPublishRules.map((r) =>
										r.id === rule.id ? { ...r, paused: !r.paused } : r
									);
								}}
							>
								{rule.paused ? 'Resume' : 'Pause'}
							</button>
							<button
								type="button"
								class="btn-delete"
								onclick={() => {
									autoPublishRules = autoPublishRules.filter((r) => r.id !== rule.id);
								}}
							>
								Delete
							</button>
						</div>
					</div>
				</div>
			{/each}
		</div>
	{/if}
</div>

{#if createOpen}
	<div
		class="modal-backdrop"
		role="presentation"
		onclick={(e) => {
			if (e.target === e.currentTarget) createOpen = false;
		}}
	>
		<div class="modal-card" role="dialog" aria-modal="true" aria-label="Create Auto-Publish Rule">
			<div class="modal-head">
				<h3>Create Auto-Publish Rule</h3>
				<button type="button" class="modal-close" onclick={() => (createOpen = false)} aria-label="Close">×</button>
			</div>
			<div class="modal-fields">
				<label class="field-label" for="ap-rule-name">Rule name</label>
				<input id="ap-rule-name" type="text" class="input-discord full-w" placeholder="Announcements" bind:value={autoPublishNameInput} />

				<label class="field-label" for="ap-rule-channels">Announcement channels</label>
				<input id="ap-rule-channels" type="text" class="input-discord full-w" placeholder="announcements" bind:value={autoPublishChannelsInput} />

				<label class="field-label" for="ap-rule-roles">Roles</label>
				<input id="ap-rule-roles" type="text" class="input-discord full-w" placeholder="Moderator, Staff" bind:value={autoPublishRolesInput} />

				<label class="field-label" for="ap-rule-users">Users</label>
				<input id="ap-rule-users" type="text" class="input-discord full-w" placeholder="Discord user IDs" bind:value={autoPublishUsersInput} />
			</div>
			<div class="modal-actions">
				<button type="button" class="btn-discord btn-secondary" onclick={() => (createOpen = false)}>Cancel</button>
				<button
					type="button"
					class="btn-discord-create"
					onclick={() => {
						if (!autoPublishNameInput.trim()) return;
						autoPublishRules = [
							...autoPublishRules,
							{
								id: Date.now(),
								name: autoPublishNameInput.trim(),
								channels: autoPublishChannelsInput.trim() || 'announcements',
								paused: false
							}
						];
						autoPublishNameInput = '';
						autoPublishChannelsInput = '';
						autoPublishRolesInput = '';
						autoPublishUsersInput = '';
						createOpen = false;
					}}
				>
					Create
				</button>
			</div>
		</div>
	</div>
{/if}

{#if apSettingsOpen}
	<div
		class="modal-backdrop"
		role="presentation"
		onclick={(e) => {
			if (e.target === e.currentTarget) apSettingsOpen = false;
		}}
	>
		<div class="modal-card" role="dialog" aria-modal="true" aria-label="Auto-Publishing Settings">
			<div class="modal-head">
				<h3>Auto-Publishing Settings</h3>
				<button type="button" class="modal-close" onclick={() => (apSettingsOpen = false)} aria-label="Close">×</button>
			</div>
			<div class="modal-fields">
				<label class="field-label" for="ap-log-channel">Activity log channel</label>
				<input id="ap-log-channel" type="text" class="input-discord full-w" placeholder="Select log channel" bind:value={apLogChannel} />
			</div>
			<div class="modal-actions">
				<button type="button" class="btn-discord btn-secondary" onclick={() => (apSettingsOpen = false)}>Cancel</button>
				<button type="button" class="btn-discord-create" onclick={() => (apSettingsOpen = false)}>Save</button>
			</div>
		</div>
	</div>
{/if}

{#if apGlobalOpen}
	<div
		class="modal-backdrop"
		role="presentation"
		onclick={(e) => {
			if (e.target === e.currentTarget) apGlobalOpen = false;
		}}
	>
		<div class="modal-card" role="dialog" aria-modal="true" aria-label="Global Publishers">
			<div class="modal-head">
				<h3>Global Publishers</h3>
				<button type="button" class="modal-close" onclick={() => (apGlobalOpen = false)} aria-label="Close">×</button>
			</div>
			<div class="modal-fields">
				<label class="field-label" for="ap-global-roles">Roles</label>
				<input id="ap-global-roles" type="text" class="input-discord full-w" placeholder="Select roles" bind:value={apGlobalRoles} />
				<label class="field-label" for="ap-global-users">Users</label>
				<input id="ap-global-users" type="text" class="input-discord full-w" placeholder="Discord user IDs" bind:value={apGlobalUsers} />
			</div>
			<div class="modal-actions">
				<button type="button" class="btn-discord btn-secondary" onclick={() => (apGlobalOpen = false)}>Cancel</button>
				<button type="button" class="btn-discord-create" onclick={() => (apGlobalOpen = false)}>Save</button>
			</div>
		</div>
	</div>
{/if}
