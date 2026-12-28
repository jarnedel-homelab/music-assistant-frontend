import type { LoadDataParams } from "@/components/ItemsListing.vue";
import { ALBUM_GROUPS, type AlbumGroupId } from "@/helpers/album_groups";
import LibraryAlbums from "@/views/LibraryAlbums.vue";
import { flushPromises, shallowMount } from "@vue/test-utils";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { apiMock } = vi.hoisted(() => ({
  apiMock: {
    getLibraryAlbums: vi.fn().mockResolvedValue([]),
    getLibraryAlbumsCount: vi.fn().mockResolvedValue(12),
    getLibraryLetterIndex: vi.fn().mockResolvedValue([]),
    subscribe: vi.fn(() => () => {}),
  },
}));

vi.mock("@/plugins/api", () => ({ default: apiMock, api: apiMock }));
vi.mock("@/components/LibraryEmptyState.vue", () => ({
  default: { name: "LibraryEmptyState", template: "<div />" },
}));
// the page as it hands its loading and count to the listing
vi.mock("@/components/ItemsListing.vue", () => ({
  default: {
    name: "ItemsListing",
    props: [
      "loadPagedData",
      "loadLetterIndex",
      "total",
      "path",
      "title",
      "showAlbumTypeFilter",
      "albumTypeFilterOptions",
    ],
    template: "<div />",
  },
}));
vi.mock("@/composables/useLibrarySync", () => ({
  onLibrarySyncCompleted: () => () => {},
}));

type Loader = (params: LoadDataParams) => Promise<unknown>;

const page = (overrides: Partial<LoadDataParams> = {}): LoadDataParams => ({
  offset: 0,
  limit: 50,
  sortBy: "name",
  search: "",
  ...overrides,
});

const mountPage = (group?: AlbumGroupId) =>
  shallowMount(LibraryAlbums, {
    props: { group },
    global: { mocks: { $t: (key: string) => key } },
  });

const listingOf = (view: ReturnType<typeof mountPage>) =>
  view.findComponent({ name: "ItemsListing" });

describe("LibraryAlbums", () => {
  beforeEach(() => vi.clearAllMocks());

  it.each([
    [undefined, ALBUM_GROUPS.albums.types, false],
    ["eps", ["ep"], false],
    ["singles", ["single"], true],
  ] as const)(
    "requests the rows, count and letters of the %s page alike",
    async (group, types, standaloneOnly) => {
      const listing = listingOf(mountPage(group));

      await (listing.props("loadPagedData") as Loader)(page());
      await (listing.props("loadLetterIndex") as Loader)(page());
      await flushPromises();

      const rows = apiMock.getLibraryAlbums.mock.calls[0];
      expect(rows[6]).toEqual(types);
      expect(rows[10]).toBe(standaloneOnly);
      expect(apiMock.getLibraryAlbumsCount).toHaveBeenCalledWith(
        undefined,
        types,
        standaloneOnly,
      );
      const letters = apiMock.getLibraryLetterIndex.mock.calls[0][1];
      expect(letters.album_types).toEqual(types);
      expect(letters.standalone_only ?? false).toBe(standaloneOnly);
      expect(listing.props("total")).toBe(12);
    },
  );

  it("offers the album type filter only where there is a choice", () => {
    const albums = listingOf(mountPage("albums"));
    expect(albums.props("showAlbumTypeFilter")).toBe(true);
    expect(albums.props("albumTypeFilterOptions")).not.toContain("ep");
    expect(listingOf(mountPage("eps")).props("showAlbumTypeFilter")).toBe(
      false,
    );
  });

  it("starts a fresh listing when the router reuses the view", async () => {
    const view = mountPage("eps");
    const before = listingOf(view).vm;

    await view.setProps({ group: "singles" });

    expect(listingOf(view).vm).not.toBe(before);
    expect(listingOf(view).props("path")).toBe("librarysingles");
  });

  it("loads albums without waiting for the total and reuses it while scrolling", async () => {
    const count = Promise.withResolvers<number>();
    apiMock.getLibraryAlbumsCount.mockReturnValueOnce(count.promise);
    const view = shallowMount(LibraryAlbums, {
      global: { mocks: { $t: (key: string) => key } },
    });
    const listing = view.findComponent({ name: "ItemsListing" });
    const loadItems = listing.props("loadPagedData") as (
      params: LoadDataParams,
    ) => Promise<unknown>;
    const page: LoadDataParams = {
      offset: 0,
      limit: 50,
      sortBy: "name",
      search: "",
    };
    await loadItems(page);
    expect(listing.props("total")).toBeUndefined();
    count.resolve(80);
    await flushPromises();
    await loadItems({ ...page, offset: 50 });
    expect(listing.props("total")).toBe(80);
    expect(apiMock.getLibraryAlbumsCount).toHaveBeenCalledOnce();
    view.unmount();
  });
});
