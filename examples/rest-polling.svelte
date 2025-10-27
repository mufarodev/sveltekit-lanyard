<script lang="ts">
	import { useLanyard } from 'sveltekit-lanyard';

	// REST connection with polling enabled
	const lanyard = useLanyard({
		connectionType: 'rest',
		userId: '94490510688792576', // Replace with your Discord user ID
		polling: true, // Enable automatic polling
		pollingInterval: 3000 // Poll every 3 seconds (default is 5000ms)
	});

	// Manual refetch function is still available if you need it
	function handleRefresh() {
		lanyard.refetch();
	}
</script>

<div>
	<h1>REST with Automatic Polling</h1>

	<button onclick={handleRefresh} disabled={lanyard.loading}>
		{lanyard.loading ? 'Refreshing...' : 'Manual Refresh'}
	</button>

	{#if lanyard.loading}
		<div>
			<h2>Loading...</h2>
			<p>Fetching presence data...</p>
		</div>
	{:else if lanyard.error}
		<div>
			<h2>Error</h2>
			<p>{lanyard.error.message} ({lanyard.error.code})</p>
		</div>
	{:else if lanyard.data}
		<div>
			<h2>Data Loaded</h2>
			<p>Automatically polling every 3 seconds</p>
		</div>

		<div>
			<h3>User: {lanyard.data.discord_user.username}</h3>
			<p>ID: {lanyard.data.discord_user.id}</p>
			<p>Status: {lanyard.data.discord_status} /span></p>
		</div>
	{/if}
</div>
