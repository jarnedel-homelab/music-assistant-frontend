import { AlbumType } from "@/plugins/api/interfaces";

/** The library pages the albums are split over. */
export type AlbumGroupId = "albums" | "eps" | "singles";

export interface AlbumGroup {
  /** The album types on the page. */
  types: readonly AlbumType[];
  /** Leave out singles that are also on an album or EP in the library. */
  standaloneOnly: boolean;
  /** The key the page's sort, filters and view are saved under. */
  listingPath: string;
  titleKey: string;
}

export const ALBUM_GROUPS: Readonly<Record<AlbumGroupId, AlbumGroup>> = {
  albums: {
    types: [
      AlbumType.ALBUM,
      AlbumType.COMPILATION,
      AlbumType.LIVE,
      AlbumType.SOUNDTRACK,
      AlbumType.UNKNOWN,
    ],
    standaloneOnly: false,
    listingPath: "libraryalbums",
    titleKey: "albums",
  },
  eps: {
    types: [AlbumType.EP],
    standaloneOnly: false,
    listingPath: "libraryeps",
    titleKey: "album_type_plural.ep",
  },
  singles: {
    types: [AlbumType.SINGLE],
    standaloneOnly: true,
    listingPath: "librarysingles",
    titleKey: "album_type_plural.single",
  },
};

/**
 * The album types to request for a page: the picked ones it holds, or all of
 * its types when none of them is picked.
 *
 * @param group - The library page.
 * @param picked - The album types picked in the filter.
 */
export function requestedAlbumTypes(
  group: AlbumGroup,
  picked: readonly string[] = [],
): AlbumType[] {
  const narrowed = group.types.filter((type) => picked.includes(type));
  return narrowed.length ? narrowed : [...group.types];
}
