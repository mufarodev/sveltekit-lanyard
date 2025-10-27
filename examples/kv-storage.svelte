<script lang="ts">
	import { useLanyard } from 'sveltekit-lanyard';

	const lanyard = useLanyard({
		connectionType: 'ws',
		subscriptionScope: { subscribe_to_id: '94490510688792576' }
	});
</script>

{#if lanyard.data?.kv}
	<div class="custom-data">
		{#each Object.entries(lanyard.data.kv) as [key, value]}
			<div class="kv-pair">
				<span class="key">{key}:</span>
				<span class="value">{value}</span>
			</div>
		{/each}
	</div>
{/if}
