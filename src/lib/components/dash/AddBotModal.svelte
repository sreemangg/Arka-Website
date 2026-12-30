<script lang="ts">
	import { invalidateAll } from '$app/navigation';
	import { readErrorMessage } from './utils';

	interface Props {
		open: boolean;
		onClose: () => void;
	}

	let { open, onClose }: Props = $props();

	let botToken: string = $state('');
	let showToken: boolean = $state(false);
	let saving: boolean = $state(false);
	let errorMsg: string = $state('');

	$effect(() => {
		if (!open) return;
		botToken = '';
		showToken = false;
		errorMsg = '';
	});

	async function handleSubmit(event: SubmitEvent): Promise<void> {
		event.preventDefault();
		if (saving) return;
		const clean = botToken.replace(/^Bot\s+/i, '').trim();
		if (!clean) {
			errorMsg = 'Please enter a Discord bot token.';
			return;
		}
		saving = true;
		errorMsg = '';
		try {
			const res = await fetch('/api/dash/bot-profile', {
				method: 'PUT',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({
					setActive: true,
					name: '',
					avatarDataUrl: '',
					botToken: clean
				})
			});
			const json: unknown = await res.json().catch(() => null);
			if (!res.ok) {
				errorMsg = readErrorMessage(json, 'Failed to add bot.');
				return;
			}
			await invalidateAll();
			onClose();
		} catch {
			errorMsg = 'Network error adding bot.';
		} finally {
			saving = false;
		}
	}
</script>

<svelte:window
	onkeydown={(e) => {
		if (e.key === 'Escape' && open) onClose();
	}}
/>

{#if open}
	<div
		id="add-bot-modal"
		class="modal-backdrop add-bot-overlay"
		role="presentation"
		onclick={(e) => {
			if (e.target === e.currentTarget) onClose();
		}}
	>
		<div class="add-bot-content modal-scroll-frame" role="dialog" aria-modal="true" aria-label="Add Bot">
			<div class="add-bot-header">
				<h2 class="add-bot-title">Add Bot</h2>
				<button type="button" class="modal-close-btn" aria-label="Close" onclick={onClose}>
					×
				</button>
			</div>

			<form onsubmit={(e) => void handleSubmit(e)}>
				<div class="modal-scroll-body">
					<p class="add-bot-desc">
						Enter your Discord bot token from the Discord Developer Portal. It is encrypted with AES-256-GCM before being stored and used to scan your server.
					</p>

					<label class="settings-label" for="add-bot-token">Bot Token</label>
					<div class="bot-secret-input">
						<input
							id="add-bot-token"
							type={showToken ? 'text' : 'password'}
							class="input-discord full-w"
							maxlength="256"
							autocomplete="off"
							spellcheck="false"
							placeholder="Paste Discord bot token..."
							bind:value={botToken}
						/>
						<button
							type="button"
							class="modal-secret-toggle"
							aria-label={showToken ? 'Hide token' : 'Show token'}
							onclick={() => (showToken = !showToken)}
						>
							{#if showToken}
								<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
									<path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24" />
									<line x1="1" y1="1" x2="23" y2="23" />
								</svg>
							{:else}
								<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
									<path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
									<circle cx="12" cy="12" r="3" />
								</svg>
							{/if}
						</button>
					</div>

					{#if errorMsg}
						<p class="add-bot-error" role="alert">{errorMsg}</p>
					{/if}
				</div>

				<div class="add-bot-footer">
					<button type="button" class="btn-discord btn-secondary" onclick={onClose}>
						Cancel
					</button>
					<button type="submit" class="btn-discord btn-success" disabled={saving}>
						{saving ? 'Adding...' : 'Add Bot'}
					</button>
				</div>
			</form>
		</div>
	</div>
{/if}

<style>
	.add-bot-overlay {
		z-index: 60;
		padding: 1.5rem;
	}

	.add-bot-content {
		background-color: #141417;
		border-radius: 1.4rem;
		width: min(30rem, calc(100vw - 2rem));
		max-width: 30rem;
		padding: 1.5rem;
		position: relative;
		margin: auto;
		max-height: calc(100dvh - 3rem);
		display: flex;
		flex-direction: column;
	}

	.add-bot-header {
		display: flex;
		align-items: center;
		justify-content: space-between;
		margin-bottom: 0.75rem;
	}

	.add-bot-title {
		margin: 0;
		font-size: 1.25rem;
		font-weight: 600;
		line-height: 1.75rem;
		color: #f2f3f5;
	}

	.modal-close-btn {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		width: 2rem;
		height: 2rem;
		padding: 0;
		border: 0;
		border-radius: 0.375rem;
		background: transparent;
		color: #949ba4;
		font-size: 1.25rem;
		line-height: 1;
		cursor: pointer;
		transition: color 0.15s ease, background-color 0.15s ease;
	}

	.modal-close-btn:hover {
		color: #f2f3f5;
		background: rgba(255, 255, 255, 0.06);
	}

	.modal-scroll-body {
		min-height: 0;
		overflow-y: auto;
		margin: -0.375rem -0.5rem;
		padding: 0.375rem 0.5rem;
	}

	.add-bot-desc {
		margin: 0 0 1rem;
		font-size: 0.875rem;
		line-height: 1.35;
		color: #949ba4;
	}

	.settings-label {
		display: block;
		font-size: 0.8125rem;
		font-weight: 600;
		letter-spacing: 0.01em;
		color: #949ba4;
		margin-bottom: 0.35rem;
		line-height: 1.25rem;
	}

	.bot-secret-input {
		position: relative;
		width: 100%;
	}

	.bot-secret-input .input-discord {
		width: 100%;
		height: 2.375rem;
		padding: 0 2.75rem 0.0625rem 0.8125rem;
		border-color: #282930;
		border-radius: 0.7rem;
		background: #1b1b1e;
		color: #f5f5f7;
		font-size: 0.9rem;
	}

	.bot-secret-input .input-discord::placeholder {
		color: #85858d;
	}

	.modal-secret-toggle {
		position: absolute;
		top: 50%;
		right: 0.5rem;
		transform: translateY(-50%);
		display: inline-flex;
		align-items: center;
		justify-content: center;
		width: 1.75rem;
		height: 1.75rem;
		padding: 0;
		border: 0;
		border-radius: 0.375rem;
		background: transparent;
		color: #949ba4;
		cursor: pointer;
	}

	.modal-secret-toggle:hover {
		color: #f2f3f5;
	}

	.modal-secret-toggle svg {
		width: 1rem;
		height: 1rem;
	}

	.add-bot-error {
		margin: 0.625rem 0 0;
		font-size: 0.8125rem;
		color: #fa777c;
	}

	.add-bot-footer {
		display: flex;
		justify-content: flex-end;
		gap: 0.75rem;
		margin-top: 1.5rem;
	}

	.btn-success {
		background-color: #23a55a;
		color: #ffffff;
	}

	.btn-success:hover {
		background-color: #1a7d44;
	}
</style>
