import { usePlaylistTracks } from "@/composables/usePlaylistTracks";
import type { FavoriteUpdate } from "@/plugins/api/interfaces";
import { flushPromises } from "@vue/test-utils";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { track } from "../fixtures/track";

const { apiMock, favoriteUpdates } = vi.hoisted(() => {
  const favoriteUpdates: ((update: FavoriteUpdate) => void)[] = [];
  return { apiMock: { getPlaylistTracks: vi.fn() }, favoriteUpdates };
});
vi.mock("@/plugins/api", () => ({ api: apiMock, default: apiMock }));
vi.mock("@/helpers/favorites", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/helpers/favorites")>()),
  subscribeOwnFavorites: (onUpdate: (update: FavoriteUpdate) => void) => {
    favoriteUpdates.push(onUpdate);
    return () => {};
  },
}));

/** A request the test settles itself, to order responses. */
function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((r) => (resolve = r));
  return { promise, resolve };
}

describe("usePlaylistTracks", () => {
  const playlist = { itemId: "1", provider: "library" };

  beforeEach(() => {
    apiMock.getPlaylistTracks.mockReset();
    playlist.itemId = "1";
    favoriteUpdates.length = 0;
  });

  it("shares one request between the page and the listing", async () => {
    const tracks = [track()];
    apiMock.getPlaylistTracks.mockResolvedValue(tracks);
    const { tracks: loaded, load } = usePlaylistTracks(() => playlist);

    const first = load();
    expect(load()).toBe(first);
    await flushPromises();

    expect(apiMock.getPlaylistTracks).toHaveBeenCalledTimes(1);
    expect(loaded.value).toEqual(tracks);
  });

  it("asks again on a refresh", async () => {
    apiMock.getPlaylistTracks.mockResolvedValue([]);
    const { load } = usePlaylistTracks(() => playlist);

    load();
    load(true);
    await flushPromises();

    expect(apiMock.getPlaylistTracks).toHaveBeenLastCalledWith(
      "1",
      "library",
      true,
      undefined,
      undefined,
      0,
    );
    expect(apiMock.getPlaylistTracks).toHaveBeenCalledTimes(2);
  });

  it("keeps the tracks of the latest request when an older one lands last", async () => {
    const older = deferred<ReturnType<typeof track>[]>();
    const newer = [track({ name: "newer" })];
    apiMock.getPlaylistTracks
      .mockReturnValueOnce(older.promise)
      .mockResolvedValueOnce(newer);
    const { tracks: loaded, load } = usePlaylistTracks(() => playlist);

    load();
    load(true);
    await flushPromises();
    older.resolve([track({ name: "older" })]);
    await flushPromises();

    expect(loaded.value).toEqual(newer);
  });

  it("drops a response for a playlist the page has moved away from", async () => {
    const previous = deferred<ReturnType<typeof track>[]>();
    apiMock.getPlaylistTracks.mockReturnValueOnce(previous.promise);
    const { tracks: loaded, load, reset } = usePlaylistTracks(() => playlist);

    load();
    playlist.itemId = "2";
    reset();
    previous.resolve([track()]);
    await flushPromises();

    expect(loaded.value).toBeUndefined();
  });

  it("asks again after a failed request", async () => {
    apiMock.getPlaylistTracks
      .mockRejectedValueOnce(new Error("offline"))
      .mockResolvedValueOnce([]);
    const { load } = usePlaylistTracks(() => playlist);

    await expect(load()).rejects.toThrow("offline");
    await load();

    expect(apiMock.getPlaylistTracks).toHaveBeenCalledTimes(2);
  });

  it("hands out the loaded tracks until they are outdated", async () => {
    const tracks = [track()];
    apiMock.getPlaylistTracks.mockResolvedValue(tracks);
    const { load, currentTracks, markOutdated } = usePlaylistTracks(
      () => playlist,
    );
    expect(currentTracks()).toBeUndefined();

    await load();
    expect(await currentTracks()).toEqual(tracks);

    markOutdated();
    expect(currentTracks()).toBeUndefined();

    await load(true);
    expect(await currentTracks()).toEqual(tracks);
  });

  it("does not hand out a request that was outdated while it ran", async () => {
    const outdated = deferred<ReturnType<typeof track>[]>();
    apiMock.getPlaylistTracks.mockReturnValueOnce(outdated.promise);
    const { load, currentTracks, markOutdated } = usePlaylistTracks(
      () => playlist,
    );

    load();
    markOutdated();
    outdated.resolve([track()]);
    await flushPromises();

    expect(currentTracks()).toBeUndefined();
  });

  it("does not hand out a failed request", async () => {
    apiMock.getPlaylistTracks.mockRejectedValueOnce(new Error("offline"));
    const { load, currentTracks } = usePlaylistTracks(() => playlist);

    await expect(load()).rejects.toThrow("offline");

    expect(currentTracks()).toBeUndefined();
  });

  it("keeps the user's own likes on the tracks it hands out", async () => {
    const liked = track({ uri: "library://track/7", favorite: null });
    apiMock.getPlaylistTracks.mockResolvedValue([liked]);
    const { load, currentTracks } = usePlaylistTracks(() => playlist);
    await load();

    favoriteUpdates.forEach((onUpdate) =>
      onUpdate({ uri: liked.uri, favorite: true } as FavoriteUpdate),
    );

    expect((await currentTracks())![0].favorite).toBe(true);
  });
});
