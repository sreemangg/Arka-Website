<script lang="ts">
	import type { DiscordServerInfo } from '../../discord';

	interface Props {
		server: DiscordServerInfo;
		anyRoleOpen?: boolean;
		triggerButton?: HTMLButtonElement;
		onApplyClick: () => void;
	}

	let {
		server,
		anyRoleOpen = true,
		triggerButton = $bindable(),
		onApplyClick
	}: Props = $props();
</script>

<section class="server-card" aria-label="{server.name} Discord server">
	{#if server.bannerUrl}
		<div class="banner-wrap">
			<img class="cover-img" src={server.bannerUrl} alt="{server.name} banner" />
		</div>
	{/if}

	{#if server.avatarUrl}
		<div class={['avatar-row', { 'no-banner': !server.bannerUrl }]}>
			<div class="avatar-wrap">
				<img class="cover-img" src={server.avatarUrl} alt="{server.name} avatar" />
			</div>
		</div>
	{/if}

	<div class="card-body">
		<div class="title-row">
			<h1 class="server-title">{server.name}</h1>
			{#if server.verified}
				<svg
					class="verified-badge"
					width="18"
					height="18"
					viewBox="0 0 80 77"
					fill="none"
					aria-label="Verified Discord server"
					role="img"
				>
					<path fill-rule="evenodd" clip-rule="evenodd" d="M80 38.2264C80 42.1764 73.6 45.1264 72.4 48.6764C71.2 52.2264 74.6 58.6764 72.4 61.6264C70.2 64.5764 63.2 63.3764 60.1 65.6264C57 67.8764 56.15 74.8264 52.4 76.0764C48.65 77.3264 44.05 72.0764 40.05 72.0764C36.05 72.0764 31.3 77.0764 27.7 76.0764C24.1 75.0764 23.1 67.8764 20 65.6264C16.9 63.3764 10 64.7264 7.7 61.6264C5.4 58.5264 8.85 52.4264 7.7 48.6764C6.55 44.9264 0 42.1764 0 38.2264C0 34.2764 6.4 31.3264 7.6 27.7764C8.8 24.2264 5.4 17.7764 7.6 14.8264C9.8 11.8764 16.85 13.0764 20 10.8264C23.15 8.57642 23.9 1.62642 27.65 0.226419C31.4 -1.17358 36 4.37642 40 4.37642C44 4.37642 48.75 -0.623581 52.35 0.376419C55.95 1.37642 56.9 8.57642 60 10.8264C63.1 13.0764 70 11.7264 72.3 14.8264C74.6 17.9264 71.15 24.0264 72.3 27.7764C73.45 31.5264 80 34.2764 80 38.2264Z" fill="#23A758" />
					<path fill-rule="evenodd" clip-rule="evenodd" d="M57.9451 27.0022C58.429 27.4958 58.7 28.1596 58.7 28.8508C58.7 29.5421 58.429 30.2058 57.9451 30.6995L36.8175 51.8271C36.3238 52.311 35.6601 52.582 34.9688 52.582C34.2776 52.582 33.6138 52.311 33.1202 51.8271L22.5564 41.2633C22.2537 41.0363 22.0033 40.7468 21.8222 40.4146C21.6411 40.0824 21.5335 39.7152 21.5066 39.3377C21.4798 38.9603 21.5344 38.5815 21.6667 38.2271C21.799 37.8726 22.006 37.5506 22.2735 37.2831C22.5411 37.0155 22.863 36.8086 23.2175 36.6763C23.572 36.544 23.9507 36.4894 24.3282 36.5162C24.7056 36.543 25.0728 36.6507 25.405 36.8318C25.7373 37.0129 26.0267 37.2633 26.2537 37.566L34.9688 46.2547L54.2477 26.9758C54.7414 26.4919 55.4051 26.2208 56.0964 26.2208C56.7877 26.2208 57.4514 26.4919 57.9451 26.9758V27.0022Z" fill="white" />
				</svg>
			{/if}
		</div>

		<div class="stats-row">
			<span class="stat-item">
				<svg class="stat-icon" width="9" height="9" viewBox="0 0 80 80" fill="none" aria-hidden="true">
					<circle cx="40" cy="40" r="40" fill="#23A559" />
				</svg>
				<span><span class="stat-count">{server.onlineCount.toLocaleString()}</span> Online</span>
			</span>
			<span class="stat-item">
				<svg class="stat-icon" width="9" height="9" viewBox="0 0 80 80" fill="none" aria-hidden="true">
					<circle cx="40" cy="40" r="40" fill="#979AA1" />
				</svg>
				<span><span class="stat-count">{server.memberCount.toLocaleString()}</span> Members</span>
			</span>
		</div>

		{#if server.description}
			<p class="server-description">{server.description}</p>
		{/if}

		<div class="actions">
			<a
				class="btn btn-join"
				href={server.inviteUrl}
				target="_blank"
				rel="noopener noreferrer"
			>
				Join
			</a>
			<button
				type="button"
				class="btn btn-secondary"
				bind:this={triggerButton}
				onclick={onApplyClick}
			>
				<span>{anyRoleOpen ? 'Apply for Team' : 'Applications Closed'}</span>
				<svg class="ext-icon" viewBox="0 0 24 24" fill="none" aria-hidden="true">
					<path
						d="M15 3h6v6M10 14 21 3M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"
						stroke="currentColor"
						stroke-width="2"
						stroke-linecap="round"
						stroke-linejoin="round"
					/>
				</svg>
			</button>
		</div>
	</div>
</section>

<style>
	.server-card {
		width: 100%;
		max-width: 26rem;
		border-radius: 1rem;
		border: 1px solid rgba(255, 255, 255, 0.08);
		background-color: rgba(17, 18, 20, 0.92);
		padding: 0.75rem;
		box-shadow: 0 24px 48px -12px rgba(0, 0, 0, 0.65);
		backdrop-filter: blur(24px);
		-webkit-backdrop-filter: blur(24px);
	}

	.banner-wrap {
		position: relative;
		height: 7.25rem;
		width: 100%;
		overflow: hidden;
		border-radius: 0.625rem;
	}

	.cover-img {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		object-fit: cover;
		display: block;
	}

	.avatar-row {
		position: relative;
		z-index: 2;
		margin-top: -2.25rem;
		padding-inline: 0.5rem;
	}

	.avatar-row.no-banner {
		margin-top: 0.25rem;
	}

	.avatar-wrap {
		position: relative;
		width: 4.5rem;
		height: 4.5rem;
		overflow: hidden;
		border-radius: 1rem;
		border: 5px solid #111214;
		background-color: #111214;
	}

	.card-body {
		padding: 0.75rem 0.5rem 0.375rem;
	}

	.title-row {
		display: flex;
		align-items: center;
		gap: 0.45rem;
	}

	.server-title {
		margin: 0;
		font-size: 1.25rem;
		font-weight: 700;
		letter-spacing: -0.015em;
		line-height: 1.25;
		color: #f2f3f5;
	}

	.verified-badge {
		width: 1.125rem;
		height: 1.125rem;
		flex-shrink: 0;
		display: block;
	}

	.stats-row {
		margin-top: 0.5rem;
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.375rem 1rem;
		font-size: 0.8125rem;
		font-weight: 500;
		color: #b5bac1;
	}

	.stat-item {
		display: inline-flex;
		align-items: center;
		gap: 0.375rem;
	}

	.stat-icon {
		width: 0.5625rem;
		height: 0.5625rem;
		flex-shrink: 0;
		display: block;
	}

	.stat-count {
		font-weight: 600;
		color: #f2f3f5;
	}

	.server-description {
		margin: 0.75rem 0 0;
		font-size: 0.875rem;
		font-weight: 400;
		line-height: 1.375;
		color: #dbdee1;
		white-space: pre-line;
		word-break: break-word;
	}

	.actions {
		margin-top: 1.125rem;
		display: flex;
		flex-direction: column;
		gap: 0.5rem;
	}

	.btn {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		width: 100%;
		height: 2.375rem;
		padding: 0 1rem;
		border-radius: 0.7rem;
		border: 0.0625rem solid transparent;
		font-family: inherit;
		font-size: 0.875rem;
		font-weight: 600;
		line-height: 1.25rem;
		letter-spacing: normal;
		text-decoration: none;
		white-space: nowrap;
		cursor: pointer;
		transition: background-color 0.15s ease, box-shadow 0.15s ease, opacity 0.15s ease;
	}

	.btn-join {
		background-color: #23a55a;
		color: #ffffff;
	}

	.btn-join:hover {
		background-color: #1a7d44;
	}

	.btn-secondary {
		gap: 0.45rem;
		background-color: #1e1e22;
		color: #dbdee1;
		box-shadow: 0 0.0625rem 0.125rem rgba(0, 0, 0, 0.05);
	}

	.btn-secondary:hover {
		background-color: #27272c;
	}

	.btn:focus-visible {
		outline: 2px solid #23a55a;
		outline-offset: 2px;
	}

	.ext-icon {
		width: 0.9375rem;
		height: 0.9375rem;
		flex-shrink: 0;
	}

	@media (min-width: 640px) {
		.server-card {
			padding: 0.875rem;
		}

		.banner-wrap {
			height: 8rem;
		}

		.avatar-row {
			margin-top: -2.5rem;
		}

		.avatar-row.no-banner {
			margin-top: 0.25rem;
		}

		.avatar-wrap {
			width: 5rem;
			height: 5rem;
			border-radius: 1.125rem;
		}
	}
</style>
