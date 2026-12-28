import {
  ALBUM_GROUPS,
  albumDetailRouteName,
  requestedAlbumTypes,
} from "@/helpers/album_groups";
import {
  AlbumType,
  MediaType,
  type MediaItemTypeOrItemMapping,
} from "@/plugins/api/interfaces";
import { describe, expect, it } from "vitest";

describe("ALBUM_GROUPS", () => {
  it("lists every album type on exactly one page", () => {
    const listed = Object.values(ALBUM_GROUPS).flatMap((group) => group.types);

    expect([...listed].sort()).toEqual(Object.values(AlbumType).sort());
  });

  it("saves the settings of each page apart", () => {
    const paths = Object.values(ALBUM_GROUPS).map((group) => group.listingPath);

    expect(new Set(paths).size).toBe(paths.length);
  });
});

describe("requestedAlbumTypes", () => {
  it("requests all types of the page when none is picked", () => {
    expect(requestedAlbumTypes(ALBUM_GROUPS.albums)).toEqual(
      ALBUM_GROUPS.albums.types,
    );
    expect(requestedAlbumTypes(ALBUM_GROUPS.eps, [])).toEqual([AlbumType.EP]);
  });

  it("narrows to the picked types", () => {
    expect(requestedAlbumTypes(ALBUM_GROUPS.albums, ["live"])).toEqual([
      AlbumType.LIVE,
    ]);
  });

  it("ignores picked types of another page", () => {
    expect(requestedAlbumTypes(ALBUM_GROUPS.albums, ["single", "ep"])).toEqual(
      ALBUM_GROUPS.albums.types,
    );
  });
});

describe("albumDetailRouteName", () => {
  it.each([
    [AlbumType.EP, "ep"],
    [AlbumType.SINGLE, "single"],
    [AlbumType.ALBUM, "album"],
    [AlbumType.COMPILATION, "album"],
    [AlbumType.LIVE, "album"],
    [AlbumType.SOUNDTRACK, "album"],
    [AlbumType.UNKNOWN, "album"],
    // a type a newer server may add
    ["bootleg", "album"],
  ])("opens the type %s on the route %s", (album_type, expected) => {
    expect(
      albumDetailRouteName({ album_type } as MediaItemTypeOrItemMapping),
    ).toBe(expected);
  });

  it("opens a mapping without an album type as a plain album", () => {
    expect(
      albumDetailRouteName({
        media_type: MediaType.ALBUM,
      } as MediaItemTypeOrItemMapping),
    ).toBe("album");
  });
});
