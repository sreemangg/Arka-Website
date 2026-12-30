<script lang="ts">
	import { invalidateAll } from '$app/navigation';
	import type { LayoutProps } from './$types';
	import '../../lib/components/dash/dash-shared.css';
	import DashAuthGate from '../../lib/components/dash/DashAuthGate.svelte';
	import DashSidebar from '../../lib/components/dash/DashSidebar.svelte';
	import UserProfileModal from '../../lib/components/dash/UserProfileModal.svelte';
	import BotProfileModal from '../../lib/components/dash/BotProfileModal.svelte';
	import AddBotModal from '../../lib/components/dash/AddBotModal.svelte';

	let { data, children }: LayoutProps = $props();
	let userProfileOpen: boolean = $state(false);
	let botProfileOpen: boolean = $state(false);
	let addBotOpen: boolean = $state(false);

	async function handleLogout(): Promise<void> {
		await fetch('/api/dash/logout', { method: 'POST' });
		await invalidateAll();
	}
</script>

<svelte:head>
	<title>Dashboard ∙ Arka SMP</title>
</svelte:head>

{#if !data.dbConfigured || !data.oauthConfigured || !data.staffUser}
	<DashAuthGate
		dbConfigured={data.dbConfigured}
		oauthConfigured={data.oauthConfigured}
		authError={data.authError}
	/>
{:else}
	<div class="dash-layout">
		<DashSidebar
			discord={data.discord}
			staffUser={data.staffUser}
			isBotOwner={data.isBotOwner}
			bots={data.bots}
			botName={data.botSettings?.name || data.botInfo?.name || data.discord?.name || 'Arka SMP'}
			botAvatarUrl={data.botSettings?.avatarDataUrl && data.botSettings.avatarDataUrl !== '__remove__'
				? data.botSettings.avatarDataUrl
				: data.botInfo?.avatarUrl ?? data.discord?.avatarUrl ?? ''}
			botVerified={Boolean(data.botInfo?.verified)}
			onOpenProfile={() => (userProfileOpen = true)}
			onOpenBotProfile={() => (botProfileOpen = true)}
			onAddBot={() => (addBotOpen = true)}
			onLogout={() => void handleLogout()}
		/>

		<main class="dash-main">
			{@render children()}
		</main>
	</div>

	<UserProfileModal
		open={userProfileOpen}
		staffUser={data.staffUser}
		hasServer={Boolean(data.discord)}
		onClose={() => (userProfileOpen = false)}
	/>

	{#if data.isBotOwner}
		<BotProfileModal
			open={botProfileOpen}
			botSettings={data.botSettings}
			defaultName={data.botInfo?.name ?? data.botInfo?.applicationName ?? data.discord?.name ?? 'Arka SMP'}
			defaultAvatarUrl={data.botInfo?.avatarUrl ?? data.discord?.avatarUrl ?? ''}
			verified={Boolean(data.botInfo?.verified)}
			serverName={data.discord?.name ?? 'Arka SMP'}
			serverIconUrl={data.discord?.avatarUrl ?? ''}
			onClose={() => (botProfileOpen = false)}
		/>

		<AddBotModal
			open={addBotOpen}
			onClose={() => (addBotOpen = false)}
		/>
	{/if}
{/if}

<style>
	.dash-layout {
		min-height: 100dvh;
		display: grid;
		grid-template-columns: 17.5rem 1fr;
		background-color: #0c0c0e;
	}

	:global(html:has(.dash-layout)) {
		font-size: calc(15.5px * 1.1);
	}

	.dash-main {
		padding: 0;
		min-width: 0;
		height: 100dvh;
		display: flex;
		flex-direction: column;
		overflow: hidden;
		background-color: #0c0c0e;
	}

	@media (max-width: 1180px) {
		.dash-layout {
			grid-template-columns: 15rem 1fr;
		}
	}

	@media (max-width: 960px) {
		:global(html:has(.dash-layout)) {
			font-size: 15.5px;
		}

		.dash-layout {
			grid-template-columns: 3.5rem 1fr;
		}

		.dash-main {
			height: 100dvh;
			overflow: hidden;
		}
	}
</style>
