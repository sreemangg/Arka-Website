<script lang="ts">
	import { invalidateAll } from '$app/navigation';
	import { page } from '$app/state';
	import type { BotEntry, StaffUser } from '../../server/db';
	import type { DiscordServerInfo } from '../../discord';

	interface Props {
		discord: DiscordServerInfo | null;
		staffUser: StaffUser;
		isBotOwner?: boolean;
		bots?: BotEntry[];
		botName?: string;
		botAvatarUrl?: string;
		botVerified?: boolean;
		onOpenProfile: () => void;
		onOpenBotProfile?: () => void;
		onAddBot?: () => void;
		onLogout: () => void;
	}

	let {
		discord,
		staffUser,
		isBotOwner = false,
		bots = [],
		botName = 'Arka SMP',
		botAvatarUrl = '',
		botVerified = false,
		onOpenProfile,
		onOpenBotProfile,
		onAddBot,
		onLogout
	}: Props = $props();

	let botMenuOpen: boolean = $state(false);
	let botDropdownOpen: boolean = $state(false);
	let userMenuOpen: boolean = $state(false);
	let mobileExpanded: boolean = $state(false);
	let switchingBotId: number | null = $state(null);

	async function handleSwitchBot(id: number): Promise<void> {
		if (switchingBotId !== null) return;
		switchingBotId = id;
		try {
			const res = await fetch('/api/dash/bot-profile', {
				method: 'PATCH',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ id })
			});
			if (res.ok) {
				botDropdownOpen = false;
				botMenuOpen = false;
				await invalidateAll();
			}
		} finally {
			switchingBotId = null;
		}
	}

	async function handleDeleteBot(id: number): Promise<void> {
		const res = await fetch('/api/dash/bot-profile', {
			method: 'DELETE',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify({ id })
		});
		if (res.ok) {
			await invalidateAll();
		}
	}
</script>

{#if mobileExpanded}
	<div
		class="sidebar-backdrop"
		role="presentation"
		onclick={() => (mobileExpanded = false)}
	></div>
{/if}

<aside class={['sidebar', { 'is-expanded': mobileExpanded }]} aria-label="Dashboard navigation">
	<div class="sidebar-top">
		<div class="sidebar-brand-row">
			<div class="sidebar-brand">
				{#if discord?.avatarUrl}
					<img src={discord.avatarUrl} alt="" width="24" height="24" />
				{/if}
				<span class="brand-text">{discord?.name ?? 'Arka SMP'}</span>
			</div>
			<div class="sidebar-brand-actions">
				{#if isBotOwner && onOpenBotProfile}
					<button
						type="button"
						class="sidebar-bot-cog"
						title="Bot Profile"
						aria-label="Open Bot Profile"
						onclick={() => {
							mobileExpanded = false;
							onOpenBotProfile();
						}}
					>
						<span
							class="sidebar-bot-cog-icon"
							style="mask-image: url('/api/dash/icons/cog.svg'); -webkit-mask-image: url('/api/dash/icons/cog.svg');"
							aria-hidden="true"
						></span>
					</button>
				{/if}
				<button
					type="button"
					class="sidebar-toggle"
					aria-label={mobileExpanded ? 'Collapse sidebar' : 'Expand sidebar'}
					onclick={() => (mobileExpanded = !mobileExpanded)}
				>
					<img
						src="/api/dash/icons/chevron.svg"
						alt=""
						aria-hidden="true"
						class={['toggle-chevron', { flipped: mobileExpanded }]}
					/>
				</button>
			</div>
		</div>
		<nav class="sidebar-nav">
			<div class="nav-category">General</div>
			<a
				href="/dash/applications"
				title="Applications"
				onclick={() => (mobileExpanded = false)}
				class={['nav-item', { active: page.url.pathname === '/dash/applications' }]}
			>
				<span class="nav-icon" style="mask-image: url('/api/dash/icons/chat.svg'); -webkit-mask-image: url('/api/dash/icons/chat.svg');" aria-hidden="true"></span>
				<span class="nav-label">Applications</span>
			</a>

			<div class="nav-category">Automations</div>
			<a
				href="/dash/scheduled"
				title="Scheduled"
				onclick={() => (mobileExpanded = false)}
				class={['nav-item', { active: page.url.pathname === '/dash/scheduled' }]}
			>
				<span class="nav-icon" style="mask-image: url('/api/dash/icons/clock.svg'); -webkit-mask-image: url('/api/dash/icons/clock.svg');" aria-hidden="true"></span>
				<span class="nav-label">Scheduled</span>
			</a>
			<a
				href="/dash/autopublish"
				title="Auto-Publishing"
				onclick={() => (mobileExpanded = false)}
				class={['nav-item', { active: page.url.pathname === '/dash/autopublish' }]}
			>
				<span class="nav-icon" style="mask-image: url('/api/dash/icons/announcement.svg'); -webkit-mask-image: url('/api/dash/icons/announcement.svg');" aria-hidden="true"></span>
				<span class="nav-label">Auto-Publishing</span>
			</a>

			<div class="nav-category">Tracking</div>
			<a
				href="/dash/modstats"
				title="Moderator Statistics"
				onclick={() => (mobileExpanded = false)}
				class={['nav-item', { active: page.url.pathname === '/dash/modstats' }]}
			>
				<span class="nav-icon" style="mask-image: url('/api/dash/icons/statistics.svg'); -webkit-mask-image: url('/api/dash/icons/statistics.svg');" aria-hidden="true"></span>
				<span class="nav-label">Moderator Statistics</span>
			</a>
			<a
				href="/dash/analytics"
				title="Server Analytics"
				onclick={() => (mobileExpanded = false)}
				class={['nav-item', { active: page.url.pathname === '/dash/analytics' }]}
			>
				<span class="nav-icon" style="mask-image: url('/api/dash/icons/chart.svg'); -webkit-mask-image: url('/api/dash/icons/chart.svg');" aria-hidden="true"></span>
				<span class="nav-label">Server Analytics</span>
			</a>
		</nav>
	</div>

	<div class="sidebar-footer">
		<div id="sidebar-identity-card" class="sidebar-identity-card">
			<div id="sidebar-switchers">
				<div class="p-4-sa">
					<div
						id="bot-selector"
						class="identity-menu-host"
						role="presentation"
						onmouseenter={() => {
							if (isBotOwner && !botDropdownOpen) botMenuOpen = true;
						}}
						onmouseleave={() => {
							botMenuOpen = false;
						}}
					>
						<button
							type="button"
							id="bot-display"
							class="identity-row bot-identity-row"
							aria-haspopup="menu"
							aria-expanded={botMenuOpen || botDropdownOpen}
							disabled={!isBotOwner}
							onclick={() => {
								if (!isBotOwner) return;
								botMenuOpen = false;
								botDropdownOpen = !botDropdownOpen;
							}}
						>
							<img
								id="bot-display-avatar"
								class="identity-avatar"
								src={botAvatarUrl || 'https://cdn.discordapp.com/embed/avatars/0.png'}
								alt={botName}
								width="32"
								height="32"
								referrerpolicy="no-referrer"
							/>
							<span id="bot-display-text" class="identity-name-fade">{botName}</span>
							<img
								class="identity-app-badge"
								src={botVerified ? '/api/dash/icons/verified-app.svg' : '/api/dash/icons/app.svg'}
								alt={botVerified ? 'Verified App' : 'App'}
							/>
							{#if isBotOwner}
								<img
									src="/api/dash/icons/chevron.svg"
									alt=""
									aria-hidden="true"
									class="identity-row-chevron identity-menu-chevron"
								/>
							{/if}
						</button>

						{#if isBotOwner && botMenuOpen && !botDropdownOpen}
							<div id="bot-action-menu" class="identity-action-menu" role="menu">
								{#if onAddBot}
									<button
										type="button"
										role="menuitem"
										onclick={() => {
											botMenuOpen = false;
											mobileExpanded = false;
											onAddBot();
										}}
									>
										<span class="menu-plus-icon" aria-hidden="true">+</span>
										<span>Add bot</span>
									</button>
								{/if}
								<button
									type="button"
									role="menuitem"
									onclick={() => {
										botMenuOpen = false;
										botDropdownOpen = true;
									}}
								>
									<img src="/api/dash/icons/role.svg" alt="" aria-hidden="true" />
									<span>Switch bot</span>
								</button>
								{#if onOpenBotProfile}
									<button
										type="button"
										role="menuitem"
										onclick={() => {
											botMenuOpen = false;
											mobileExpanded = false;
											onOpenBotProfile();
										}}
									>
										<img src="/api/dash/icons/cog.svg" alt="" aria-hidden="true" />
										<span>Bot profile</span>
									</button>
								{/if}
							</div>
						{/if}

						{#if isBotOwner && botDropdownOpen}
							<div id="bot-dropdown" class="bot-switcher-dropdown" role="listbox" aria-label="Saved bots">
								{#if bots.length === 0}
									<div class="bot-switcher-empty">Add a bot to get started</div>
								{:else}
									{#each bots as b (b.id)}
										<div class={['bot-switcher-item', { active: b.isActive }]}>
											<button
												type="button"
												class="bot-switcher-select"
												disabled={switchingBotId === b.id}
												onclick={() => void handleSwitchBot(b.id)}
											>
												<img
													src={b.avatarDataUrl && b.avatarDataUrl !== '__remove__'
														? b.avatarDataUrl
														: 'https://cdn.discordapp.com/embed/avatars/0.png'}
													alt=""
													class="bot-switcher-avatar"
													referrerpolicy="no-referrer"
												/>
												<span class="bot-switcher-name">{b.name || 'Bot'}</span>
												<img
													src={b.verified ? '/api/dash/icons/verified-app.svg' : '/api/dash/icons/app.svg'}
													alt={b.verified ? 'Verified App' : 'App'}
													class="identity-app-badge"
												/>
											</button>
											{#if bots.length > 1}
												<button
													type="button"
													class="bot-switcher-remove"
													title="Remove bot"
													aria-label="Remove bot"
													onclick={() => void handleDeleteBot(b.id)}
												>
													<img src="/api/dash/icons/trash.svg" alt="" aria-hidden="true" />
												</button>
											{/if}
										</div>
									{/each}
								{/if}
								<button
									type="button"
									class="bot-switcher-close"
									onclick={() => (botDropdownOpen = false)}
								>
									Close
								</button>
							</div>
						{/if}
					</div>
				</div>
			</div>

			<div
				id="user-profile-bar"
				class="identity-menu-host"
				role="presentation"
				onmouseenter={() => (userMenuOpen = true)}
				onmouseleave={() => (userMenuOpen = false)}
			>
				<button
					type="button"
					class="identity-row user-identity-row"
					aria-haspopup="menu"
					aria-expanded={userMenuOpen}
					onclick={() => {
						userMenuOpen = false;
						onOpenProfile();
					}}
				>
					<img
						class="identity-avatar"
						src={staffUser.avatarUrl}
						alt={staffUser.username}
						width="32"
						height="32"
						referrerpolicy="no-referrer"
					/>
					<span class="identity-name">{staffUser.username}</span>
					<img
						src="/api/dash/icons/chevron.svg"
						alt=""
						aria-hidden="true"
						class="identity-row-chevron"
					/>
				</button>

				{#if userMenuOpen}
					<div class="identity-action-menu" role="menu">
						<button
							type="button"
							role="menuitem"
							onclick={() => {
								userMenuOpen = false;
								onOpenProfile();
							}}
						>
							<img src="/api/dash/icons/user.svg" alt="" aria-hidden="true" />
							<span>User profile</span>
						</button>
						<button
							type="button"
							role="menuitem"
							class="is-danger"
							onclick={() => {
								userMenuOpen = false;
								onLogout();
							}}
						>
							<img src="/api/dash/icons/logout.svg" alt="" aria-hidden="true" />
							<span>Log out</span>
						</button>
					</div>
				{/if}
			</div>
		</div>
	</div>
</aside>

<style>
	.sidebar {
		position: relative;
		z-index: 20;
		border-right: 1px solid rgba(255, 255, 255, 0.08);
		background-color: #0c0c0e;
		padding: 0;
		height: 100dvh;
		overflow: visible;
		display: flex;
		flex-direction: column;
		justify-content: space-between;
	}

	.sidebar-top {
		padding: 0.5rem;
		min-height: 0;
		overflow-y: auto;
		display: flex;
		flex-direction: column;
	}

	.sidebar-brand-row {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 0.4rem;
		padding: 0.5rem 0.625rem 0.75rem;
	}

	.sidebar-brand {
		display: flex;
		align-items: center;
		gap: 0.6rem;
		font-size: 0.95rem;
		font-weight: 700;
		color: #f2f3f5;
		min-width: 0;
	}

	.sidebar-brand img {
		border-radius: 0.45rem;
		flex-shrink: 0;
	}

	.brand-text {
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.sidebar-brand-actions {
		display: inline-flex;
		align-items: center;
		gap: 0.35rem;
		flex-shrink: 0;
	}

	.sidebar-bot-cog {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		width: 1.75rem;
		height: 1.75rem;
		border: 0;
		border-radius: 0.5rem;
		background: transparent;
		color: #949ba4;
		cursor: pointer;
		transition: background-color 0.15s ease, color 0.15s ease;
	}

	.sidebar-bot-cog:hover {
		background: #1e1e22;
		color: #f2f3f5;
	}

	.sidebar-bot-cog-icon {
		display: block;
		width: 1rem;
		height: 1rem;
		background-color: currentColor;
		mask-size: contain;
		-webkit-mask-size: contain;
		mask-repeat: no-repeat;
		-webkit-mask-repeat: no-repeat;
		mask-position: center;
		-webkit-mask-position: center;
	}

	.sidebar-toggle {
		display: none;
		align-items: center;
		justify-content: center;
		width: 1.75rem;
		height: 1.75rem;
		border: 0;
		border-radius: 0.45rem;
		background: #1e1e22;
		color: #dbdee1;
		cursor: pointer;
		flex-shrink: 0;
	}

	.toggle-chevron {
		width: 0.85rem;
		height: 0.85rem;
		transition: transform 0.15s ease;
	}

	.toggle-chevron.flipped {
		transform: rotate(180deg);
	}

	.sidebar-backdrop {
		display: none;
	}

	.sidebar-nav {
		display: flex;
		flex-direction: column;
	}

	.nav-category {
		font-size: 0.7rem;
		font-weight: 600;
		color: #949ba4;
		text-transform: none;
		letter-spacing: normal;
		padding: 0.625rem 0.625rem 0.25rem;
	}

	.nav-category:first-child {
		padding-top: 0.25rem;
	}

	.nav-item {
		display: flex;
		align-items: center;
		gap: 0.75rem;
		width: 100%;
		height: 2.375rem;
		text-align: left;
		padding: 0.5rem 0.75rem;
		margin-bottom: 0.125rem;
		border-radius: 0.7rem;
		color: #dbdee1;
		font-size: 0.875rem;
		font-weight: 500;
		text-decoration: none;
		transition: background-color 0.15s ease, color 0.15s ease;
	}

	.nav-item:hover {
		background-color: #1e1e22;
		color: #dbdee1;
	}

	.nav-item.active {
		background-color: #1e1e22;
		color: #ffffff;
	}

	.nav-item.active:hover {
		background-color: #222328;
	}

	.nav-icon {
		width: 1rem;
		height: 1rem;
		flex-shrink: 0;
		background-color: currentColor;
		mask-repeat: no-repeat;
		mask-position: center;
		mask-size: contain;
		-webkit-mask-repeat: no-repeat;
		-webkit-mask-position: center;
		-webkit-mask-size: contain;
	}

	.sidebar-footer {
		display: flex;
		flex-direction: column;
	}

	.sidebar-identity-card {
		position: relative;
		overflow: visible;
		margin: 0 0.4rem 0.4rem;
		background: #111214;
		border: 0.0625rem solid #2b2d31;
		border-radius: 1rem;
		padding: 0.5rem;
		display: grid;
		gap: 0.65rem;
	}

	#sidebar-switchers {
		display: flex;
		flex-direction: column;
		width: 100%;
		min-width: 0;
	}

	.p-4-sa {
		position: relative;
		padding: 0;
	}

	.p-4-sa::after {
		content: '';
		position: absolute;
		right: 0.45rem;
		bottom: -0.325rem;
		left: 0.45rem;
		height: 0.04rem;
		background: #2b2d31;
		pointer-events: none;
		transition: background-color 0.15s ease;
	}

	.sidebar-identity-card:has(.user-identity-row:hover) .p-4-sa::after {
		background: #111214;
	}

	.bot-identity-row {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		appearance: none;
		-webkit-appearance: none;
		width: 100%;
		height: 2.75rem;
		padding: 0.35rem 0.45rem;
		border: 0;
		border-radius: 0.6rem;
		background: #111214;
		color: #dbdee1;
		font-family: inherit;
		text-align: left;
		cursor: pointer;
		transition: background-color 0.15s ease;
	}

	.bot-identity-row:disabled {
		cursor: default;
	}

	.bot-identity-row:not(:disabled):hover {
		background: #2b2d31;
	}

	.identity-name-fade {
		display: block;
		flex: 0 1 auto;
		min-width: 0;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
		color: #f2f3f5;
		font-size: 0.8125rem;
		font-weight: 400;
	}

	.identity-app-badge {
		width: auto;
		height: 0.875rem;
		flex-shrink: 0;
	}

	.bot-switcher-empty {
		padding: 0.5rem 0.625rem;
		font-size: 0.75rem;
		color: #949ba4;
	}

	.bot-identity-row .identity-row-chevron {
		margin-left: auto;
	}

	.menu-plus-icon {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		width: 1rem;
		height: 1rem;
		font-size: 1.05rem;
		font-weight: 600;
		line-height: 1;
		color: #dbdee1;
	}

	.bot-switcher-dropdown {
		position: absolute;
		bottom: calc(100% + 0.35rem);
		left: 0;
		right: 0;
		z-index: 60;
		background: #18181b;
		border: 1px solid rgba(255, 255, 255, 0.1);
		border-radius: 0.75rem;
		padding: 0.35rem;
		box-shadow: 0 0.5rem 1.25rem rgba(0, 0, 0, 0.55);
		display: flex;
		flex-direction: column;
		gap: 0.2rem;
		max-height: 16rem;
		overflow-y: auto;
	}

	.bot-switcher-item {
		display: flex;
		align-items: center;
		gap: 0.25rem;
		border-radius: 0.5rem;
		padding: 0.15rem 0.25rem;
	}

	.bot-switcher-item:hover {
		background: rgba(255, 255, 255, 0.06);
	}

	.bot-switcher-item.active {
		background: rgba(88, 101, 242, 0.22);
	}

	.bot-switcher-select {
		flex: 1;
		min-width: 0;
		display: flex;
		align-items: center;
		gap: 0.45rem;
		border: 0;
		background: transparent;
		color: #f2f3f5;
		padding: 0.35rem 0.3rem;
		cursor: pointer;
		text-align: left;
		font-family: inherit;
		font-size: 0.8125rem;
	}

	.bot-switcher-avatar {
		width: 1.5rem;
		height: 1.5rem;
		border-radius: 50%;
		object-fit: cover;
		flex-shrink: 0;
	}

	.bot-switcher-name {
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
		flex: 0 1 auto;
		min-width: 0;
	}

	.bot-switcher-remove {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		width: 1.5rem;
		height: 1.5rem;
		border: 0;
		border-radius: 0.35rem;
		background: transparent;
		cursor: pointer;
		opacity: 0.7;
	}

	.bot-switcher-remove:hover {
		opacity: 1;
		background: rgba(237, 66, 69, 0.18);
	}

	.bot-switcher-remove img {
		width: 0.8rem;
		height: 0.8rem;
	}

	.bot-switcher-close {
		margin-top: 0.15rem;
		padding: 0.35rem;
		border: 0;
		border-radius: 0.45rem;
		background: #1e1e22;
		color: #949ba4;
		font-family: inherit;
		font-size: 0.75rem;
		cursor: pointer;
	}

	.bot-switcher-close:hover {
		color: #f2f3f5;
		background: #222328;
	}

	.identity-menu-host {
		position: relative;
		display: block;
		border-radius: 0.75rem;
	}

	.user-identity-row {
		display: flex;
		align-items: center;
		gap: 0.75rem;
		appearance: none;
		-webkit-appearance: none;
		width: 100%;
		height: 2.75rem;
		padding: 0.35rem 0.45rem;
		border: 0;
		border-radius: 0.6rem;
		background: #111214;
		color: #dbdee1;
		font-family: inherit;
		font-size: 1rem;
		text-align: left;
		cursor: pointer;
		transition: background-color 0.15s ease;
	}

	.user-identity-row:hover {
		background: #2b2d31;
	}

	.identity-avatar {
		width: 2rem;
		height: 2rem;
		border-radius: 9999px;
		object-fit: cover;
		flex: 0 0 2rem;
	}

	.identity-name {
		flex: 1;
		min-width: 0;
		font-size: 0.8125rem;
		font-weight: 400;
		color: #f2f3f5;
		overflow: hidden;
		white-space: nowrap;
		text-overflow: ellipsis;
	}

	.identity-row-chevron {
		width: 1.125rem;
		height: 1.125rem;
		flex-shrink: 0;
		filter: brightness(0) invert(1);
	}

	.identity-action-menu {
		position: absolute;
		bottom: 0;
		left: calc(100% + 0.8rem);
		z-index: 100;
		width: max-content;
		max-width: min(20rem, 100vw - 1rem);
		padding: 0.25rem;
		background: #1e1f22;
		border: 0.0625rem solid #2b2d31;
		border-radius: 0.9rem;
		box-shadow: 0 0.5rem 1.5rem rgba(0, 0, 0, 0.35);
		display: flex;
		flex-direction: column;
	}

	.identity-action-menu::before {
		content: '';
		position: absolute;
		top: 0;
		bottom: 0;
		left: -1rem;
		width: 1rem;
	}

	.identity-action-menu button {
		display: flex;
		align-items: center;
		gap: 0.75rem;
		width: 100%;
		min-height: 2rem;
		padding: 0.5rem 0.9rem 0.5rem 0.7rem;
		border: 0;
		border-radius: 0.65rem;
		background: none;
		font-family: inherit;
		font-size: 0.85rem;
		line-height: 1.2;
		color: #f2f3f5;
		text-align: left;
		cursor: pointer;
	}

	.identity-action-menu button.is-danger {
		color: #f23f43;
	}

	.identity-action-menu button:hover {
		background: #2b2d31;
	}

	.identity-action-menu img {
		width: 1rem;
		height: 1rem;
		object-fit: contain;
	}

	@media (max-width: 960px) {
		.sidebar-backdrop {
			display: block;
			position: fixed;
			inset: 0;
			z-index: 25;
			background: rgba(0, 0, 0, 0.5);
		}

		.sidebar {
			position: relative;
			z-index: 30;
			width: 3.5rem;
			height: 100dvh;
			min-width: 0;
			overflow: visible;
			border-right: 1px solid rgba(255, 255, 255, 0.08);
			transition: width 0.18s ease;
		}

		.sidebar.is-expanded {
			position: fixed;
			top: 0;
			left: 0;
			bottom: 0;
			width: 16rem;
			box-shadow: 0.5rem 0 2rem rgba(0, 0, 0, 0.6);
		}

		.sidebar-top {
			min-width: 0;
			padding: 0.5rem 0.375rem;
		}

		.sidebar-brand-row {
			flex-direction: column;
			align-items: center;
			padding: 0.35rem 0 0.5rem;
			gap: 0.5rem;
		}

		.sidebar.is-expanded .sidebar-brand-row {
			flex-direction: row;
			justify-content: space-between;
			padding: 0.5rem 0.5rem 0.75rem;
		}

		.brand-text,
		.nav-category,
		.nav-label,
		.identity-name-fade,
		.identity-app-badge,
		.identity-name,
		.identity-row-chevron {
			display: none;
		}

		.sidebar.is-expanded .brand-text,
		.sidebar.is-expanded .nav-category,
		.sidebar.is-expanded .nav-label,
		.sidebar.is-expanded .identity-name-fade,
		.sidebar.is-expanded .identity-app-badge,
		.sidebar.is-expanded .identity-name,
		.sidebar.is-expanded .identity-row-chevron {
			display: block;
		}

		.sidebar-toggle {
			display: inline-flex;
		}

		.nav-item {
			justify-content: center;
			padding: 0.5rem;
		}

		.sidebar.is-expanded .nav-item {
			justify-content: flex-start;
			padding: 0.5rem 0.75rem;
		}

		.sidebar-identity-card {
			margin: 0 0.25rem 0.4rem;
			padding: 0.25rem;
		}

		.user-identity-row,
		.bot-identity-row {
			justify-content: center;
			padding: 0.25rem;
		}

		.sidebar.is-expanded .user-identity-row,
		.sidebar.is-expanded .bot-identity-row {
			justify-content: flex-start;
			padding: 0.35rem 0.45rem;
		}

		.sidebar.is-expanded .identity-action-menu {
			left: 0;
			right: 0;
			bottom: calc(100% + 0.35rem);
			width: 100%;
		}

		.sidebar.is-expanded .identity-action-menu::before {
			display: none;
		}
	}

	@media (max-height: 700px) and (min-width: 961px) {
		.nav-category {
			padding: 0.45rem 0.625rem 0.2rem;
		}

		.nav-item {
			height: 2.125rem;
			padding: 0.4rem 0.75rem;
		}
	}
</style>
