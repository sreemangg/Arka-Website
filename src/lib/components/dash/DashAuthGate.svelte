<script lang="ts">
	interface Props {
		dbConfigured: boolean;
		oauthConfigured: boolean;
		authError: string | null;
	}

	let { dbConfigured, oauthConfigured, authError }: Props = $props();
</script>

{#if !dbConfigured || !oauthConfigured}
	<main class="auth-page">
		<div class="auth-card">
			<h1>Dashboard Setup Required</h1>
			<p>
				Set <code>DATABASE_URL</code>, <code>DISCORD_CLIENT_ID</code>,
				<code>DISCORD_CLIENT_SECRET</code>, and <code>DISCORD_STAFF_ROLE_IDS</code> in your
				environment.
			</p>
		</div>
	</main>
{:else}
	<main class="auth-page">
		<div class="auth-card">
			<h1>Staff Dashboard</h1>
			<p>Sign in with Discord. Only members with the Arka SMP staff role can access this dashboard.</p>

			{#if authError === 'unauthorized'}
				<p class="error-text">Access denied — your Discord account does not have the staff role.</p>
			{:else if authError === 'oauth_failed'}
				<p class="error-text">Discord sign-in failed. Please try again.</p>
			{/if}

			<a class="btn-discord-login" href="/api/dash/discord">Sign in with Discord</a>
		</div>
	</main>
{/if}

<style>
	.auth-page {
		min-height: 100dvh;
		display: grid;
		place-items: center;
		padding: 1.5rem;
		background-color: #000000;
	}

	.auth-card {
		width: 100%;
		max-width: 24rem;
		padding: 1.5rem;
		border-radius: 1rem;
		border: 1px solid rgba(255, 255, 255, 0.08);
		background-color: #141418;
		display: flex;
		flex-direction: column;
		gap: 1rem;
	}

	.auth-card h1 {
		margin: 0;
		font-size: 1.25rem;
		color: #f2f3f5;
	}

	.auth-card p {
		margin: 0;
		font-size: 0.875rem;
		color: #b5bac1;
	}

	.btn-discord-login {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		width: 100%;
		height: 2.5rem;
		border-radius: 0.6rem;
		background-color: #5865f2;
		color: #ffffff;
		font-size: 0.875rem;
		font-weight: 600;
		text-decoration: none;
	}

	.btn-discord-login:hover {
		background-color: #4752c4;
	}

	.error-text {
		margin: 0;
		font-size: 0.8125rem;
		color: #fa777c;
	}
</style>
