<script lang="ts">
	import { useLanyard } from 'sveltekit-lanyard';

	const lanyard = useLanyard({
		connectionType: 'ws',
		subscriptionScope: { subscribe_to_id: '94490510688792576' }
	});

	let progress = $state(0);

	$effect(() => {
		if (lanyard.data?.listening_to_spotify) {
			const { start, end } = lanyard.data.spotify.timestamps;
			const duration = end - start;
			const elapsed = Date.now() - start;
			progress = (elapsed / duration) * 100;

			const interval = setInterval(() => {
				const newElapsed = Date.now() - start;
				progress = Math.min((newElapsed / duration) * 100, 100);
			}, 1000);

			return () => clearInterval(interval);
		}
	});
</script>

{#if lanyard.data?.listening_to_spotify}
	<div class="spotify-player">
		<img src={lanyard.data.spotify.album_art_url} alt="Album" />
		<div class="track-info">
			<h3>{lanyard.data.spotify.song}</h3>
			<p>{lanyard.data.spotify.artist}</p>
		</div>
		<div class="progress-bar">
			<div class="progress" style="width: {progress}%"></div>
		</div>
	</div>
{/if}
