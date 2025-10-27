<script lang="ts">
	import { useLanyard } from 'sveltekit-lanyard';

	// WebSocket connection with custom reconnection settings
	const lanyard = useLanyard({
		connectionType: 'ws',
		subscriptionScope: {
			subscribe_to_id: '94490510688792576' // Replace with your Discord user ID
		},
		maxReconnectAttempts: 5, // Try to reconnect up to 5 times
		reconnectDelay: 2000 // Wait 2 seconds between reconnection attempts
	});
</script>

<div>
	<h1>WebSocket with Heartbeat & Reconnection</h1>

	{#if lanyard.connected}
		<div>
			<h2>Connected</h2>
			<p>The connection will automatically send heartbeats to stay alive.</p>
			<p>If disconnected, it will attempt to reconnect up to 5 times.</p>
		</div>

		{#if lanyard.data}
			<div>
				<h3>User: {lanyard.data.discord_user.username}</h3>
			</div>
		{/if}

		{#if lanyard.lastUpdate}
			<div>
				<h4>Last Update</h4>
				<p>Received presence update for user: {lanyard.lastUpdate.d.discord_user.username}</p>
			</div>
		{/if}
	{:else if lanyard.error}
		<div>
			<h2>Error</h2>
			<p>{lanyard.error}</p>
		</div>
	{:else}
		<div>
			<h2>Connecting...</h2>
			<p>Establishing WebSocket connection.</p>
		</div>
	{/if}
</div>
