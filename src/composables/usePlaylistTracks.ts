import type { PlaylistItem } from "@/components/playlist/playlistData";
import { setFavoriteState, subscribeOwnFavorites } from "@/helpers/favorites";
import { api } from "@/plugins/api";
import { onScopeDispose, ref } from "vue";

interface PlaylistRef {
  itemId: string;
  provider: string;
}

/**
 * The tracks of the playlist a page shows, loaded once for every part of the
 * page that reads them: the hero, the featured artists and the track table.
 * The track table may restore its own tracks from a previous visit without
 * loading, so the page loads them regardless and the table takes its rows from
 * them for as long as they are current.
 */
export function usePlaylistTracks(playlist: () => PlaylistRef) {
  // undefined until the current playlist's tracks have loaded
  const tracks = ref<PlaylistItem[]>();
  let request: Promise<PlaylistItem[]> | undefined;
  let requestKey: string | undefined;
  // the latest request while its tracks are current, also once it has settled
  let current: Promise<PlaylistItem[]> | undefined;

  /** The playlist's tracks, reusing a request in flight unless refreshing. */
  const load = function (refresh = false): Promise<PlaylistItem[]> {
    const { itemId, provider } = playlist();
    const key = `${provider}/${itemId}`;
    if (!refresh && request && requestKey === key) return request;
    const started = api.getPlaylistTracks(
      itemId,
      provider,
      refresh,
      undefined,
      undefined,
      0,
    );
    request = started;
    current = started;
    requestKey = key;
    // only the latest request may set the tracks; a failed one can be retried
    started.then(
      (loaded) => {
        if (request === started) {
          tracks.value = loaded;
          request = undefined;
        }
      },
      () => {
        if (request === started) request = undefined;
        if (current === started) current = undefined;
      },
    );
    return started;
  };

  /** The current tracks, loaded or still loading; undefined when there are none. */
  const currentTracks = () => current;

  /** Stops handing out the tracks as current: the playlist may have changed. */
  const markOutdated = function () {
    current = undefined;
  };

  /** Forgets the tracks, for a page that moves on to another playlist. */
  const reset = function () {
    tracks.value = undefined;
    request = undefined;
    current = undefined;
    requestKey = undefined;
  };

  // the table only keeps the state of the rows it already lists
  const unsubscribe = subscribeOwnFavorites((update) => {
    for (const track of tracks.value ?? []) {
      if (track.uri === update.uri) setFavoriteState(track, update.favorite);
    }
  });
  onScopeDispose(unsubscribe, true);

  return { tracks, load, reset, currentTracks, markOutdated };
}
