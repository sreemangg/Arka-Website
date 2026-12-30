<script lang="ts">
	import { invalidateAll } from '$app/navigation';
	import type { BotSettings } from '../../server/db';
	import { SplashShader } from '../../webgl/splashShader';
	import { readErrorMessage } from './utils';

	interface Props {
		open: boolean;
		mode?: 'edit' | 'add';
		botSettings: BotSettings | null;
		defaultName?: string;
		defaultAvatarUrl?: string;
		verified?: boolean;
		serverName?: string;
		serverIconUrl?: string;
		onClose: () => void;
	}

	let {
		open,
		mode = 'edit',
		botSettings,
		defaultName = 'Arka SMP',
		defaultAvatarUrl = '',
		verified = false,
		serverName = 'Arka SMP',
		serverIconUrl = '',
		onClose
	}: Props = $props();

	let name: string = $state('');
	let avatarDataUrl: string = $state('');
	let botToken: string = $state('');
	let tokenConfigured: boolean = $state(false);
	let editingToken: boolean = $state(false);
	let saving: boolean = $state(false);
	let errorMsg: string = $state('');
	let saveNotice: string = $state('');
	let avatarInput: HTMLInputElement | undefined = $state();
	let shaderCanvas: HTMLCanvasElement | undefined = $state();

	$effect(() => {
		if (!open) return;
		if (mode === 'add') {
			name = '';
			avatarDataUrl = '';
			botToken = '';
			tokenConfigured = false;
			editingToken = true;
		} else {
			name = botSettings?.name || defaultName;
			avatarDataUrl = botSettings?.avatarDataUrl ?? '';
			botToken = '';
			tokenConfigured = Boolean(botSettings?.tokenConfigured);
			editingToken = false;
		}
		errorMsg = '';
		saveNotice = '';
	});

	$effect(() => {
		if (!open || !shaderCanvas) return;
		const shader = new SplashShader(shaderCanvas);
		shader.start();
		return () => {
			shader.destroy();
		};
	});

	const resolvedAvatar = $derived.by(() => {
		if (avatarDataUrl === '__remove__') {
			return defaultAvatarUrl || 'https://cdn.discordapp.com/embed/avatars/0.png';
		}
		if (avatarDataUrl) return avatarDataUrl;
		return defaultAvatarUrl || 'https://cdn.discordapp.com/embed/avatars/0.png';
	});

	const hasCustomAvatar = $derived(
		Boolean(avatarDataUrl && avatarDataUrl !== '__remove__')
	);

	function compressAvatarFile(file: File): Promise<string> {
		return new Promise((resolve) => {
			const reader = new FileReader();
			reader.onload = () => {
				const raw = typeof reader.result === 'string' ? reader.result : '';
				if (!raw || file.type === 'image/gif' || file.size <= 350_000) {
					resolve(raw);
					return;
				}
				const img = new Image();
				img.onload = () => {
					const scale = Math.min(1, 512 / img.width, 512 / img.height);
					const w = Math.max(1, Math.round(img.width * scale));
					const h = Math.max(1, Math.round(img.height * scale));
					const canvas = document.createElement('canvas');
					canvas.width = w;
					canvas.height = h;
					const ctx = canvas.getContext('2d');
					if (!ctx) {
						resolve(raw);
						return;
					}
					ctx.drawImage(img, 0, 0, w, h);
					const mime = file.type === 'image/png' ? 'image/png' : 'image/jpeg';
					const out = canvas.toDataURL(mime, 0.88);
					resolve(out.length < raw.length ? out : raw);
				};
				img.onerror = () => resolve(raw);
				img.src = raw;
			};
			reader.onerror = () => resolve('');
			reader.readAsDataURL(file);
		});
	}

	async function handleAvatarPick(event: Event): Promise<void> {
		const input = event.currentTarget as HTMLInputElement;
		const file = input.files?.[0];
		input.value = '';
		if (!file) return;
		const dataUrl = await compressAvatarFile(file);
		if (dataUrl) avatarDataUrl = dataUrl;
	}

	async function saveBotChanges(): Promise<void> {
		if (saving) return;
		saving = true;
		errorMsg = '';
		saveNotice = '';
		try {
			const res = await fetch('/api/dash/bot-profile', {
				method: 'PUT',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({
					id: mode === 'add' ? undefined : botSettings?.id,
					setActive: mode === 'add',
					name,
					avatarDataUrl,
					botToken: botToken.trim() || undefined
				})
			});
			const json: unknown = await res.json().catch(() => null);
			if (!res.ok) {
				errorMsg = readErrorMessage(json, 'Failed to save bot settings.');
				return;
			}
			const rec = json as {
				settings?: BotSettings;
				discordSynced?: boolean;
				discordError?: string;
				telemetryReady?: boolean;
			} | null;
			if (rec?.settings) {
				tokenConfigured = rec.settings.tokenConfigured;
			}
			botToken = '';
			editingToken = false;
			if (rec?.discordError) {
				saveNotice = `Saved encrypted token (Discord: ${rec.discordError})`;
			} else if (rec?.telemetryReady && rec?.discordSynced) {
				saveNotice = 'Saved, synced & server scanned';
			} else if (rec?.telemetryReady) {
				saveNotice = 'Saved & server scanned';
			} else if (rec?.discordSynced) {
				saveNotice = 'Saved & synced to Discord';
			} else {
				saveNotice = 'Bot settings saved';
			}
			void invalidateAll();
		} catch {
			errorMsg = 'Network error saving bot settings.';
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
		id="bot-profile-modal"
		class="modal-backdrop bp-modal-overlay"
		role="presentation"
		onclick={(e) => {
			if (e.target === e.currentTarget) onClose();
		}}
	>
		<div class="bp-modal-shell" role="dialog" aria-modal="true" aria-label="Bot profile">
			<button type="button" class="pp-modal-close" aria-label="Close" onclick={onClose}>
				×
			</button>

			<div class="bot-profile-backdrop" aria-hidden="true">
				<canvas
					id="bot-profile-shader-canvas"
					class="pp-profile-shader-canvas"
					bind:this={shaderCanvas}
					aria-hidden="true"
				></canvas>
			</div>

			<section class="pp-profile-pane" aria-label="Bot profile editor">
				<div class="pp-scroll pp-profile-stage">
					<div class="pp-avatar-row">
						<div class="pp-avatar-control">
							<div
								class="pp-avatar-wrap"
								role="button"
								tabindex="0"
								aria-label="Change avatar"
								onclick={() => avatarInput?.click()}
								onkeydown={(e) => {
									if (e.key === 'Enter' || e.key === ' ') {
										e.preventDefault();
										avatarInput?.click();
									}
								}}
							>
								<img
									src={resolvedAvatar}
									alt={name || 'Bot avatar'}
									class="pp-avatar-img"
									referrerpolicy="no-referrer"
								/>
								<div class="pp-media-overlay" aria-hidden="true">
									<img src="/api/dash/icons/edit.svg" alt="" class="pp-overlay-edit-icon" />
								</div>
							</div>
							{#if hasCustomAvatar}
								<button
									type="button"
									class="pp-media-remove pp-avatar-remove"
									title="Remove avatar"
									aria-label="Remove avatar"
									onclick={(e) => {
										e.stopPropagation();
										avatarDataUrl = '__remove__';
									}}
								>
									<span class="pp-media-remove-icon" aria-hidden="true"></span>
								</button>
							{/if}
						</div>
					</div>
					<input
						bind:this={avatarInput}
						type="file"
						accept="image/png,image/jpeg,image/gif,image/webp"
						hidden
						onchange={(e) => void handleAvatarPick(e)}
					/>

					<div class="pp-profile-body">
						<label for="pp-bot-name-input" class="sr-only">Name</label>
						<div class="pp-display-name-row">
							<input
								type="text"
								id="pp-bot-name-input"
								class="input-discord"
								maxlength="80"
								placeholder="Bot name"
								bind:value={name}
							/>
							<img
								class="preview-app-badge"
								src={verified ? '/api/dash/icons/verified-app.svg' : '/api/dash/icons/app.svg'}
								alt={verified ? 'Verified App' : 'App'}
							/>
						</div>

						<section
							class="product-settings-panel bot-settings-section bot-profile-settings"
							aria-label="Bot settings"
						>
							<div class="bot-settings-rows">
								<div class="bot-settings-row">
									<span class="bot-settings-label">Server</span>
									<span class="discord-mention discord-channel-mention">
										<span class="discord-channel-mention-part">
											{#if serverIconUrl}
												<img
													src={serverIconUrl}
													alt=""
													class="bot-profile-server-icon"
													aria-hidden="true"
												/>
											{/if}
											<span class="discord-channel-mention-name">{serverName}</span>
										</span>
										<img
											src="/api/dash/icons/chevron.svg"
											alt=""
											aria-hidden="true"
											class="discord-channel-mention-separator"
										/>
										<span class="discord-channel-mention-part">
											<span class="discord-channel-hash" aria-hidden="true">#</span>
											<span class="discord-channel-mention-name">
												{tokenConfigured ? 'connected' : 'not-set'}
											</span>
										</span>
									</span>
								</div>

								<div class="bot-settings-row">
									<span class="bot-settings-label">Bot Token</span>
									<div class="bot-settings-row-end">
										<span class="bot-settings-value">
											{tokenConfigured ? 'Encrypted' : 'Not set'}
										</span>
										<button
											type="button"
											class="btn-discord btn-secondary bot-settings-action"
											onclick={() => (editingToken = !editingToken)}
										>
											<img
												src="/api/dash/icons/edit.svg"
												alt=""
												aria-hidden="true"
												class="bot-settings-action-icon"
											/>
											<span>{editingToken ? 'Done' : 'Edit'}</span>
										</button>
									</div>
								</div>

								{#if editingToken}
									<div class="bot-token-editor">
										<input
											id="wp-bot-token"
											type="password"
											class="input-discord full-w"
											maxlength="256"
											autocomplete="off"
											spellcheck="false"
											placeholder={tokenConfigured
												? 'Enter new bot token to replace...'
												: 'Paste Discord bot token...'}
											aria-label="Discord Bot Token"
											bind:value={botToken}
										/>
									</div>
								{/if}
							</div>
						</section>
					</div>
				</div>

				<div class="pp-footer">
					{#if errorMsg}
						<span class="pp-err">{errorMsg}</span>
					{:else if saveNotice}
						<span class="pp-saved">{saveNotice}</span>
					{/if}
					<button type="button" class="btn-discord btn-secondary pp-footer-close" onclick={onClose}>
						Close
					</button>
					<button
						type="button"
						class="btn-discord"
						disabled={saving}
						onclick={() => void saveBotChanges()}
					>
						{saving ? 'Saving...' : 'Save'}
					</button>
				</div>
			</section>
		</div>
	</div>
{/if}

<style>
	.sr-only {
		position: absolute;
		width: 1px;
		height: 1px;
		padding: 0;
		margin: -1px;
		overflow: hidden;
		clip: rect(0, 0, 0, 0);
		white-space: nowrap;
		border: 0;
	}

	.bp-modal-overlay {
		z-index: 50;
		padding: 1rem;
	}

	.bp-modal-shell {
		position: relative;
		display: flex;
		width: min(30.25rem, calc(100vw - 2rem));
		min-width: 0;
		max-width: 30.25rem;
		max-height: calc(100dvh - 2rem);
		margin: 0;
		padding: 0;
		overflow: hidden;
		border: 0;
		border-radius: 1.25rem;
		background: #141417;
	}

	.bot-profile-backdrop {
		position: absolute;
		inset: 0;
		z-index: 0;
		overflow: hidden;
		pointer-events: none;
		background: #141417;
	}

	.bot-profile-backdrop::after {
		content: '';
		position: absolute;
		inset: 0;
		background: linear-gradient(to bottom, transparent, #141417 13rem);
		opacity: 1;
	}

	.pp-profile-shader-canvas {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		image-rendering: pixelated;
		image-rendering: crisp-edges;
	}

	.pp-modal-close {
		position: absolute;
		top: 0.75rem;
		right: 0.75rem;
		z-index: 30;
		display: flex;
		width: 2.25rem;
		height: 2.25rem;
		align-items: center;
		justify-content: center;
		padding: 0;
		border: 0;
		border-radius: 0.8rem;
		background: rgba(0, 0, 0, 0.55);
		color: #f2f3f5;
		font-size: 1.25rem;
		line-height: 1;
		cursor: pointer;
	}

	.pp-modal-close:hover,
	.pp-modal-close:focus-visible {
		background: #2f303a;
	}

	.pp-profile-pane {
		position: relative;
		z-index: 1;
		display: flex;
		width: 100%;
		min-width: 0;
		min-height: 0;
		flex-direction: column;
		border: 0;
		background: transparent;
	}

	.pp-scroll {
		flex: 1 1 auto;
		min-height: 0;
		overflow-x: hidden;
		overflow-y: auto;
	}

	.pp-profile-stage {
		background: transparent;
	}

	.pp-avatar-row {
		position: relative;
		display: flex;
		align-items: flex-end;
		margin: 0;
		padding: 1.5rem 1.5rem 0;
	}

	.pp-avatar-control {
		position: relative;
	}

	.pp-avatar-wrap {
		position: relative;
		width: 7rem;
		height: 7rem;
		padding: 0;
		overflow: hidden;
		border: 0.375rem solid #141417;
		border-radius: 50%;
		background: #0c0c0e;
		cursor: pointer;
		margin-left: 0.25rem;
		margin-top: 0.25rem;
	}

	.pp-avatar-img {
		width: 100%;
		height: 100%;
		object-fit: cover;
		display: block;
	}

	.pp-media-overlay {
		position: absolute;
		inset: 0;
		display: flex;
		align-items: center;
		justify-content: center;
		z-index: 2;
		background: rgba(0, 0, 0, 0.48);
		color: #ffffff;
		opacity: 0;
		transition: opacity 0.15s ease;
	}

	.pp-overlay-edit-icon {
		width: 1.125rem;
		height: 1.125rem;
	}

	.pp-avatar-wrap:hover .pp-media-overlay,
	.pp-avatar-wrap:focus-within .pp-media-overlay {
		opacity: 1;
	}

	.pp-media-remove {
		position: absolute;
		z-index: 10;
		display: inline-flex;
		width: 1.875rem;
		height: 1.875rem;
		align-items: center;
		justify-content: center;
		border: 0;
		border-radius: 50%;
		background: rgba(12, 12, 14, 0.82);
		color: #ed4245;
		cursor: pointer;
		opacity: 0;
		transition: opacity 0.15s ease, background 0.15s ease;
	}

	.pp-media-remove:hover {
		background: rgba(12, 12, 14, 0.96);
	}

	.pp-media-remove-icon {
		display: block;
		width: 0.875rem;
		height: 0.875rem;
		background-color: currentColor;
		-webkit-mask-image: url('/api/dash/icons/trash.svg');
		mask-image: url('/api/dash/icons/trash.svg');
		-webkit-mask-position: center;
		mask-position: center;
		-webkit-mask-repeat: no-repeat;
		mask-repeat: no-repeat;
		-webkit-mask-size: contain;
		mask-size: contain;
	}

	.pp-avatar-remove {
		top: 0;
		right: -0.25rem;
	}

	.pp-avatar-control:hover .pp-avatar-remove,
	.pp-avatar-remove:hover,
	.pp-media-remove:focus-visible {
		opacity: 1;
	}

	.pp-profile-body {
		padding: 1.125rem 1.6875rem 1.5rem;
	}

	.pp-display-name-row {
		display: flex;
		width: 100%;
		align-items: center;
		gap: 0.375rem;
	}

	#pp-bot-name-input {
		field-sizing: content;
		flex: 0 1 auto;
		width: auto;
		min-width: min(5.5rem, 100%);
		max-width: calc(100% - 3.25rem);
		padding: 0.5rem 0.75rem;
		font-size: 1rem;
		text-overflow: ellipsis;
		background-color: #1c1c20;
		border: 0.0375rem solid #2f303a;
		border-radius: 0.7rem;
		color: #dbdee1;
	}

	.preview-app-badge {
		display: inline-block;
		flex: 0 0 auto;
		width: auto;
		height: 1rem;
		position: relative;
		top: 0;
		margin: 0;
	}

	.bot-profile-settings {
		margin-top: 1.5rem;
		background: transparent;
		border: 0;
	}

	.bot-settings-rows {
		display: flex;
		flex-direction: column;
		gap: 0.875rem;
		margin: 0;
	}

	.bot-settings-row {
		display: flex;
		min-width: 0;
		min-height: 2.25rem;
		align-items: center;
		justify-content: space-between;
		gap: 1.25rem;
		margin: 0;
		border: 0;
	}

	.bot-settings-label {
		min-width: 0;
		color: #f2f3f5;
		font-size: 1rem;
		font-weight: 400;
		line-height: 1.375rem;
		flex-shrink: 0;
	}

	.bot-settings-row-end {
		display: flex;
		flex: 0 0 auto;
		align-items: center;
		gap: 0.75rem;
	}

	.bot-settings-value {
		min-width: 0;
		margin: 0;
		overflow: hidden;
		color: #85858d;
		font-size: 1rem;
		font-weight: 400;
		line-height: 1.375rem;
		text-align: right;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.bot-settings-action {
		display: inline-flex;
		flex: 0 0 auto;
		min-width: 5rem;
		height: 2.25rem;
		align-items: center;
		justify-content: center;
		gap: 0.5rem;
		padding: 0 0.875rem 0.125rem;
		border: 0;
		border-radius: 0.7rem;
		outline: 0;
		background-color: #1e1e22;
		color: #f2f3f5;
		font-size: 0.875rem;
		font-weight: 600;
		line-height: 1.25rem;
		cursor: pointer;
		transition: background-color 0.15s ease;
	}

	.bot-settings-action:hover {
		background-color: #222328;
	}

	.bot-settings-action-icon {
		width: 0.875rem;
		height: 0.875rem;
		flex: 0 0 0.875rem;
		object-fit: contain;
		display: block;
	}

	.discord-channel-mention {
		display: inline-flex;
		flex: 0 1 auto;
		min-width: 0;
		max-width: 100%;
		align-items: center;
		padding: 0.1875rem 0.5rem;
		border-radius: 0.375rem;
		background: rgba(88, 101, 242, 0.25);
		color: #c9cdfb;
		font-size: 1rem;
		font-weight: 500;
		line-height: 1.375rem;
		text-decoration: none;
		white-space: nowrap;
	}

	.discord-channel-mention-part {
		display: inline-flex;
		flex: 0 1 auto;
		align-items: center;
		min-width: 0;
	}

	.discord-channel-mention-name {
		overflow: hidden;
		text-overflow: ellipsis;
	}

	.bot-profile-server-icon {
		width: 1rem;
		height: 1rem;
		flex: 0 0 1rem;
		margin-right: 0.4rem;
		border-radius: 50%;
		object-fit: cover;
	}

	.discord-channel-mention-separator {
		display: inline-block;
		width: 0.75rem;
		height: 0.75rem;
		flex-shrink: 0;
		margin: 0 0.2rem;
		opacity: 0.8;
		transform: rotate(-90deg);
	}

	.discord-channel-hash {
		margin-right: 0.2rem;
		opacity: 0.85;
		font-weight: 600;
	}

	.bot-token-editor {
		padding-top: 0.125rem;
	}

	.pp-footer {
		position: relative;
		z-index: 9;
		display: flex;
		flex: 0 0 auto;
		align-items: center;
		justify-content: flex-end;
		min-height: 4.75rem;
		padding: 1rem 1.3125rem 1.25rem 0.625rem;
		gap: 0.6875rem;
		background: #141417;
	}

	.pp-footer .btn-discord {
		height: 2.5rem;
	}

	.pp-footer-close {
		min-width: 5.0625rem;
	}

	.pp-saved {
		margin-right: auto;
		font-size: 0.8125rem;
		color: #23a55a;
	}

	.pp-err {
		margin-right: auto;
		font-size: 0.8125rem;
		color: #fa777c;
	}
</style>
