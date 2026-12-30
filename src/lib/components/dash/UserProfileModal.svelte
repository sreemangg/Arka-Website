<script lang="ts">
	import type { StaffUser } from '../../server/db';

	interface Props {
		open: boolean;
		staffUser: StaffUser;
		hasServer: boolean;
		onClose: () => void;
	}

	let { open, staffUser, hasServer, onClose }: Props = $props();

	function formatAccountAge(iso: string): string {
		if (!iso) return '—';
		const created = new Date(iso);
		if (Number.isNaN(created.getTime())) return '—';
		const diffMs = Math.max(0, Date.now() - created.getTime());
		const totalMonths = Math.floor(diffMs / (1000 * 60 * 60 * 24 * 30.4375));
		const years = Math.floor(totalMonths / 12);
		const months = totalMonths % 12;
		if (years > 0 && months > 0) {
			return `${years} ${years === 1 ? 'year' : 'years'}, ${months} ${months === 1 ? 'month' : 'months'}`;
		}
		if (years > 0) return `${years} ${years === 1 ? 'year' : 'years'}`;
		if (months > 0) return `${months} ${months === 1 ? 'month' : 'months'}`;
		return 'Less than a month';
	}

	function handleKeydown(e: KeyboardEvent): void {
		if (e.key === 'Escape' && open) {
			onClose();
		}
	}

	function formatMemberSince(iso: string): string {
		if (!iso) return '—';
		const d = new Date(iso);
		return Number.isNaN(d.getTime())
			? '—'
			: d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
	}
</script>

<svelte:window onkeydown={handleKeydown} />

{#if open}
	<div
		class="user-modal-backdrop"
		role="presentation"
		onclick={(e) => {
			if (e.target === e.currentTarget) onClose();
		}}
	>
		<div class="user-settings-shell" role="dialog" aria-modal="true" aria-label="User profile">
			<button
				type="button"
				class="pp-modal-close"
				onclick={onClose}
				aria-label="Close"
			>
				×
			</button>

			<section class="user-settings-profile-pane" aria-label="User profile">
				<div
					class="user-settings-banner-area"
					style="background-color: {staffUser.bannerColor || '#000000'};"
				>
					{#if staffUser.bannerUrl}
						<img
							src={staffUser.bannerUrl}
							alt=""
							class="user-settings-banner-img"
							referrerpolicy="no-referrer"
						/>
					{/if}
				</div>
				<div class="user-settings-profile-content">
					<div class="user-settings-avatar-row">
						<div class="user-settings-avatar-frame">
							<img
								src={staffUser.avatarUrl}
								alt={staffUser.displayName}
								width="96"
								height="96"
								referrerpolicy="no-referrer"
							/>
						</div>
					</div>
					<div class="user-settings-profile-body">
						<h2 class="user-settings-display-name">{staffUser.displayName}</h2>
						<div class="pp-account-name">{staffUser.username}</div>
					</div>
				</div>
			</section>

			<aside class="user-settings-information-pane" aria-label="User information">
				<section class="user-info-section">
					<header class="user-info-header">
						<h2 class="user-info-title">User information</h2>
					</header>
					<dl class="user-information-rows">
						<div class="user-info-row">
							<dt>Display name</dt>
							<dd>{staffUser.displayName}</dd>
						</div>
						<div class="user-info-row">
							<dt>Username</dt>
							<dd>{staffUser.username}</dd>
						</div>
						<div class="user-info-row">
							<dt>User ID</dt>
							<dd class="mono">{staffUser.discordId}</dd>
						</div>
						<div class="user-info-row">
							<dt>Servers</dt>
							<dd>{hasServer ? '1' : '0'}</dd>
						</div>
						<div class="user-info-row">
							<dt>Account age</dt>
							<dd>{formatAccountAge(staffUser.joinedAt)}</dd>
						</div>
						<div class="user-info-row">
							<dt>Member since</dt>
							<dd>{formatMemberSince(staffUser.joinedAt)}</dd>
						</div>
					</dl>
				</section>

				<div class="user-settings-footer">
					<button type="button" class="user-modal-done" onclick={onClose}>
						Done
					</button>
				</div>
			</aside>
		</div>
	</div>
{/if}

<style>
	.user-modal-backdrop {
		position: fixed;
		inset: 0;
		z-index: 120;
		display: flex;
		align-items: center;
		justify-content: center;
		padding: 1.5rem;
		background-color: rgba(0, 0, 0, 0.65);
		backdrop-filter: blur(0.25rem);
	}

	.user-settings-shell {
		position: relative;
		width: 100%;
		max-width: 58rem;
		height: auto;
		max-height: calc(100dvh - 2rem);
		display: grid;
		grid-template-columns: 44% 56%;
		background-color: #141417;
		border-radius: 1.25rem;
		overflow: hidden;
		color: #dbdee1;
	}

	.pp-modal-close {
		display: none;
		position: absolute;
		top: 0.75rem;
		right: 0.75rem;
		z-index: 10;
		width: 2rem;
		height: 2rem;
		border: 0;
		border-radius: 0.5rem;
		background: rgba(255, 255, 255, 0.08);
		color: #ffffff;
		font-size: 1.25rem;
		line-height: 1;
		cursor: pointer;
	}

	.user-settings-profile-pane {
		display: flex;
		flex-direction: column;
		min-width: 0;
		overflow-y: auto;
		background-color: #141417;
		border-right: 1px solid rgba(255, 255, 255, 0.1);
	}

	.user-settings-banner-area {
		width: 100%;
		height: 10.65rem;
		flex-shrink: 0;
		background-color: #000000;
		overflow: hidden;
	}

	.user-settings-banner-img {
		width: 100%;
		height: 100%;
		object-fit: cover;
		display: block;
	}

	.user-settings-profile-content {
		padding: 0 1.5rem 1.5rem;
	}

	.user-settings-avatar-row {
		margin-top: -3.25rem;
		margin-bottom: 0.85rem;
	}

	.user-settings-avatar-frame {
		width: 6.5rem;
		height: 6.5rem;
		border-radius: 9999px;
		border: 0.4rem solid #141417;
		background-color: #141417;
		overflow: hidden;
	}

	.user-settings-avatar-frame img {
		width: 100%;
		height: 100%;
		object-fit: cover;
		display: block;
	}

	.user-settings-display-name {
		margin: 0;
		font-size: 1.45rem;
		font-weight: 700;
		color: #f2f3f5;
	}

	.pp-account-name {
		font-size: 0.875rem;
		color: #949ba4;
		margin-top: 0.15rem;
	}

	.user-settings-information-pane {
		position: relative;
		display: flex;
		flex-direction: column;
		min-width: 0;
		overflow-y: auto;
		padding: 1.75rem 2rem 4.5rem;
	}

	.user-info-title {
		margin: 0;
		font-size: 1.625rem;
		font-weight: 600;
		line-height: 2rem;
		color: #f2f3f5;
	}

	.user-information-rows {
		margin: 0.875rem 0 0;
		padding: 1.0625rem 0;
		display: flex;
		flex-direction: column;
		gap: 0.75rem;
	}

	.user-info-row {
		display: flex;
		justify-content: space-between;
		align-items: center;
		gap: 1.25rem;
		font-size: 1rem;
		line-height: 1.375rem;
	}

	.user-info-row dt {
		color: #f2f3f5;
		font-weight: 400;
	}

	.user-info-row dd {
		margin: 0;
		color: #85858d;
		font-weight: 400;
		text-align: right;
	}

	.user-info-row .mono {
		font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
		font-size: 0.9rem;
	}

	.user-settings-footer {
		position: absolute;
		bottom: 1.25rem;
		right: 1.25rem;
	}

	.user-modal-done {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		min-width: 5rem;
		height: 2.5rem;
		padding: 0 1rem;
		border: 1px solid transparent;
		border-radius: 0.7rem;
		background-color: #5865f2;
		color: #ffffff;
		font-family: inherit;
		font-size: 0.875rem;
		font-weight: 500;
		line-height: 1.3125rem;
		cursor: pointer;
	}

	.user-modal-done:hover {
		background-color: #4752c4;
	}

	@media (max-width: 860px) {
		.user-settings-shell {
			grid-template-columns: 1fr;
			height: auto;
			max-height: calc(100dvh - 2rem);
			overflow-y: auto;
		}

		.pp-modal-close {
			display: inline-flex;
			align-items: center;
			justify-content: center;
		}

		.user-settings-profile-pane {
			border-right: 0;
			border-bottom: 1px solid rgba(255, 255, 255, 0.1);
			overflow-y: visible;
		}

		.user-settings-information-pane {
			overflow-y: visible;
			padding: 1.25rem 1.25rem 4.5rem;
		}
	}
</style>
