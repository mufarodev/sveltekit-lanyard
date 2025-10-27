<script lang="ts">
	import { useLanyard } from 'sveltekit-lanyard';

	const lanyard = useLanyard({
		connectionType: 'rest',
		userId: '94490510688792576'
	});

	// Filter out Spotify activities (type 2)
	const nonSpotifyActivities = $derived(lanyard.data?.activities.filter((a) => a.type !== 2) || []);
</script>

{#if nonSpotifyActivities.length > 0}
	<div class="activities">
		{#each nonSpotifyActivities as activity}
			<div class="activity-card">
				<h4>{activity.name}</h4>
				{#if activity.details}
					<p>{activity.details}</p>
				{/if}
			</div>
		{/each}
	</div>
{/if}
