<script lang="ts">
	interface ScheduledItem {
		readonly id: number;
		readonly name: string;
		readonly channel: string;
		readonly schedule: string;
		readonly paused: boolean;
	}

	interface Props {
		createOpen?: boolean;
	}

	let { createOpen = $bindable(false) }: Props = $props();

	let scheduledItems: ScheduledItem[] = $state([]);
	let scheduledSearch: string = $state('');
	let scheduleNameInput: string = $state('');
	let scheduleChannelInput: string = $state('');
	let scheduleTriggerMode: 'interval' | 'count' | 'once' = $state('interval');
	let scheduleIntervalVal: string = $state('1');
	let scheduleIntervalUnit: 'minutes' | 'hours' | 'days' = $state('hours');
	let scheduleCountVal: string = $state('50');
	let scheduleOnceAt: string = $state('');
	let schedulePingRoles: boolean = $state(false);
	let scheduleReplyTo: string = $state('');
	let scheduledSettingsOpen: boolean = $state(false);
	let scheduledLogChannel: string = $state('');

	function handleKeydown(e: KeyboardEvent): void {
		if (e.key === 'Escape') {
			createOpen = false;
			scheduledSettingsOpen = false;
		}
	}
</script>

<svelte:window onkeydown={handleKeydown} />

<div class="max-w-3xl">
	<div class="section-sub-header">
		<button type="button" class="btn-discord btn-secondary" onclick={() => (scheduledSettingsOpen = true)}>
			<svg viewBox="0 0 512 512" fill="currentColor" width="13" height="13" aria-hidden="true">
				<path d="M495.9 166.6c3.2 8.7 .5 18.4-6.4 24.6l-43.3 39.4c1.1 8.3 1.7 16.8 1.7 25.4s-.6 17.1-1.7 25.4l43.3 39.4c6.9 6.2 9.6 15.9 6.4 24.6c-4.4 11.9-9.7 23.3-15.8 34.3l-4.7 8.1c-6.6 11-14 21.4-22.1 31.2c-5.9 7.2-15.7 9.6-24.5 6.8l-55.7-17.7c-13.4 10.3-28.2 18.9-44 25.4l-12.5 57.1c-2 9.1-9 16.3-18.2 17.8c-13.8 2.3-28 3.5-42.5 3.5s-28.7-1.2-42.5-3.5c-9.2-1.5-16.2-8.7-18.2-17.8l-12.5-57.1c-15.8-6.5-30.6-15.1-44-25.4L83.1 425.9c-8.8 2.8-18.6 .3-24.5-6.8c-8.1-9.8-15.5-20.2-22.1-31.2l-4.7-8.1c-6.1-11-11.4-22.4-15.8-34.3c-3.2-8.7-.5-18.4 6.4-24.6l43.3-39.4C64.6 273.1 64 264.6 64 256s.6-17.1 1.7-25.4L22.4 191.2c-6.9-6.2-9.6-15.9-6.4-24.6c4.4-11.9 9.7-23.3 15.8-34.3l4.7-8.1c6.6-11 14-21.4 22.1-31.2c5.9-7.2 15.7-9.6 24.5-6.8l55.7 17.7c13.4-10.3 28.2-18.9 44-25.4l12.5-57.1c2-9.1 9-16.3 18.2-17.8C227.3 1.2 241.5 0 256 0s28.7 1.2 42.5 3.5c9.2 1.5 16.2 8.7 18.2 17.8l12.5 57.1c15.8 6.5 30.6 15.1 44 25.4l55.7-17.7c8.8-2.8 18.6-.3 24.5 6.8c8.1 9.8 15.5 20.2 22.1 31.2l4.7 8.1c6.1 11 11.4 22.4 15.8 34.3zM256 336a80 80 0 1 0 0-160 80 80 0 1 0 0 160z"/>
			</svg>
			<span>Settings</span>
		</button>
		{#if scheduledItems.length > 0}
			<input
				id="scheduled-search-input"
				name="scheduled-search"
				type="text"
				class="input-discord"
				placeholder="Search by name or channel"
				bind:value={scheduledSearch}
			/>
		{/if}
	</div>

	{#if scheduledItems.length === 0}
		<div class="empty-center">
			<div class="empty-center-inner">
				<img src="/api/dash/icons/clock.svg" alt="" width="40" height="40" class="empty-icon" />
				<p class="empty-title">Scheduled messages</p>
				<p class="empty-desc">
					Schedule messages to send them at a later time or in regular intervals (every X messages/time)
				</p>
			</div>
		</div>
	{:else}
		<div class="feature-list">
			{#each scheduledItems.filter((item) => !scheduledSearch || item.name.toLowerCase().includes(scheduledSearch.toLowerCase()) || item.channel.toLowerCase().includes(scheduledSearch.toLowerCase())) as item (item.id)}
				<div class="feature-tile">
					<div class="feature-tile-layout">
						<div class="feature-tile-content">
							<span class="feature-tile-title">{item.name}</span>
							<span class="feature-tile-meta">#{item.channel} · {item.schedule}</span>
						</div>
						<div class="feature-tile-actions">
							<span class={['status-pill', item.paused ? 'pending' : 'approved']}>
								{item.paused ? 'Paused' : 'Active'}
							</span>
							<button
								type="button"
								class="btn-discord btn-secondary btn-sm"
								onclick={() => {
									scheduledItems = scheduledItems.map((s) =>
										s.id === item.id ? { ...s, paused: !s.paused } : s
									);
								}}
							>
								{item.paused ? 'Resume' : 'Pause'}
							</button>
							<button
								type="button"
								class="btn-delete"
								onclick={() => {
									scheduledItems = scheduledItems.filter((s) => s.id !== item.id);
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
		<div class="modal-card" role="dialog" aria-modal="true" aria-label="Create Scheduled Message">
			<div class="modal-head">
				<h3>Create Scheduled Message</h3>
				<button type="button" class="modal-close" onclick={() => (createOpen = false)} aria-label="Close">×</button>
			</div>
			<div class="modal-fields">
				<label class="field-label" for="schedule-msg-name">Message</label>
				<input id="schedule-msg-name" type="text" class="input-discord full-w" placeholder="Message name" bind:value={scheduleNameInput} />

				<label class="field-label" for="schedule-msg-channel">Channel</label>
				<input id="schedule-msg-channel" type="text" class="input-discord full-w" placeholder="general" bind:value={scheduleChannelInput} />

				<span class="field-label">Trigger</span>
				<div class="editor-tab-group">
					{#each [
						{ id: 'interval', label: 'Time interval' },
						{ id: 'count', label: 'Message count' },
						{ id: 'once', label: 'Send once' }
					] as mode}
						<button
							type="button"
							class={['editor-tab flex-1', { 'tab-active': scheduleTriggerMode === mode.id }]}
							onclick={() => (scheduleTriggerMode = mode.id as 'interval' | 'count' | 'once')}
						>
							{mode.label}
						</button>
					{/each}
				</div>

				{#if scheduleTriggerMode === 'interval'}
					<div class="cmd-fields">
						<div class="cmd-field">
							<label class="field-label" for="sched-interval-val">Every</label>
							<input id="sched-interval-val" type="number" min="1" class="input-discord full-w" bind:value={scheduleIntervalVal} />
						</div>
						<div class="cmd-field">
							<label class="field-label" for="sched-interval-unit">Unit</label>
							<select id="sched-interval-unit" class="input-discord full-w" bind:value={scheduleIntervalUnit}>
								<option value="minutes">Minutes</option>
								<option value="hours">Hours</option>
								<option value="days">Days</option>
							</select>
						</div>
					</div>
				{:else if scheduleTriggerMode === 'count'}
					<label class="field-label" for="sched-count-val">After X messages</label>
					<input id="sched-count-val" type="number" min="1" class="input-discord full-w" bind:value={scheduleCountVal} />
				{:else}
					<label class="field-label" for="sched-once-at">Date &amp; time</label>
					<input id="sched-once-at" type="datetime-local" class="input-discord full-w menu-date-input" bind:value={scheduleOnceAt} />
				{/if}

				<div class="cmd-head-row">
					<span class="field-label">Ping mentioned roles &amp; users</span>
					<button
						type="button"
						role="switch"
						aria-checked={schedulePingRoles}
						aria-label="Ping mentioned roles and users"
						class={['toggle-switch', { active: schedulePingRoles }]}
						onclick={() => (schedulePingRoles = !schedulePingRoles)}
					>
						<span class="toggle-knob"></span>
					</button>
				</div>

				<label class="field-label" for="sched-reply-to">Reply to a message</label>
				<input id="sched-reply-to" type="text" class="input-discord full-w" placeholder="Message link or ID" bind:value={scheduleReplyTo} />
			</div>
			<div class="modal-actions">
				<button type="button" class="btn-discord btn-secondary" onclick={() => (createOpen = false)}>Cancel</button>
				<button
					type="button"
					class="btn-discord-create"
					onclick={() => {
						if (!scheduleNameInput.trim()) return;
						const scheduleText =
							scheduleTriggerMode === 'once'
								? scheduleOnceAt
									? `Once (${scheduleOnceAt.replace('T', ' ')})`
									: 'Send once'
								: scheduleTriggerMode === 'count'
									? `Every ${scheduleCountVal || '50'} messages`
									: `Every ${scheduleIntervalVal || '1'} ${scheduleIntervalUnit}`;
						scheduledItems = [
							...scheduledItems,
							{
								id: Date.now(),
								name: scheduleNameInput.trim(),
								channel: scheduleChannelInput.trim() || 'general',
								schedule: scheduleText,
								paused: false
							}
						];
						scheduleNameInput = '';
						scheduleChannelInput = '';
						scheduleReplyTo = '';
						createOpen = false;
					}}
				>
					Create
				</button>
			</div>
		</div>
	</div>
{/if}

{#if scheduledSettingsOpen}
	<div
		class="modal-backdrop"
		role="presentation"
		onclick={(e) => {
			if (e.target === e.currentTarget) scheduledSettingsOpen = false;
		}}
	>
		<div class="modal-card" role="dialog" aria-modal="true" aria-label="Scheduled Settings">
			<div class="modal-head">
				<h3>Settings</h3>
				<button type="button" class="modal-close" onclick={() => (scheduledSettingsOpen = false)} aria-label="Close">×</button>
			</div>
			<div class="modal-fields">
				<label class="field-label" for="sched-log-channel">Channel</label>
				<input id="sched-log-channel" type="text" class="input-discord full-w" placeholder="Select log channel" bind:value={scheduledLogChannel} />
			</div>
			<div class="modal-actions">
				<button type="button" class="btn-discord btn-secondary" onclick={() => (scheduledSettingsOpen = false)}>Cancel</button>
				<button type="button" class="btn-discord-create" onclick={() => (scheduledSettingsOpen = false)}>Save</button>
			</div>
		</div>
	</div>
{/if}
