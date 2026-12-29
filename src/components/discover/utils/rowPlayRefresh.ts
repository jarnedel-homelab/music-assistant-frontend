// Which Discover rows to refetch after a playback event, so finishing a track
// does not reload rows that playback cannot change.
import type { RecommendationFolder } from "@/plugins/api/interfaces";

// Rows built from the play history, by the item_id the server gives them. The
// catalog does not mark these rows; one that is missing here still refreshes
// when Discover is opened or its provider reports new recommendations.
const PLAY_DEPENDENT_ITEM_IDS: ReadonlySet<string> = new Set([
  // library (streaming providers reuse "recently_played")
  "in_progress",
  "recently_played",
  "recent_artists",
  "recent_tracks",
  "forgotten_tracks",
  "forgotten_albums",
  "forgotten_artists",
  "most_played_tracks",
  "never_played_tracks",
  "favorite_radio", // sorted by play count
  // spotify
  "recently_played_collections",
  // sonic similarity, audiomuse
  "inspired_by_recently_played",
  // The server caches the rows below for 30 minutes or more, so most refetches
  // are cheap and return the same items; they pick up plays once that expires.
  // audiobookshelf
  "continue-listening",
  "continue-series",
  "listen-again",
  // opensubsonic
  "subsonic_most_played",
  // nicovideo
  "nicovideo_history",
]);

/** Whether playing something can change the given row's items. */
export function rowDependsOnPlays(
  folder: Pick<RecommendationFolder, "item_id" | "supports_hide_played">,
): boolean {
  // a row that can hide played items carries their played state
  return (
    folder.supports_hide_played || PLAY_DEPENDENT_ITEM_IDS.has(folder.item_id)
  );
}

/**
 * Whether a shown row should be refetched after a playback event. A row that was
 * never fetched (`undefined`) is loaded too, as it may have just joined the
 * catalog. One that came back empty is not: playback does not fill it, and a row
 * whose provider keeps timing out would otherwise be retried on every track.
 */
export function rowNeedsPlayRefresh(
  folder: Pick<RecommendationFolder, "item_id" | "supports_hide_played">,
  items: unknown[] | undefined,
): boolean {
  return items === undefined || rowDependsOnPlays(folder);
}
