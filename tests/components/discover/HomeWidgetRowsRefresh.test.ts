import HomeWidgetRows from "@/components/HomeWidgetRows.vue";
import {
  EventType,
  RecommendationFolderType,
  type EventMessage,
  type RecommendationFolder,
} from "@/plugins/api/interfaces";
import {
  enableAutoUnmount,
  flushPromises,
  shallowMount,
} from "@vue/test-utils";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ref } from "vue";

const { api, listeners } = vi.hoisted(() => {
  const listeners = new Map<string, (evt: EventMessage) => void>();
  return {
    listeners,
    api: {
      providers: {},
      getRecommendations: vi.fn(),
      getRecentlyPlayedItems: vi.fn(),
      getPlaysOverTime: vi.fn(),
      getRecommendationItems: vi.fn(),
      getLibraryGenres: vi.fn(),
      getProviderManifest: vi.fn(),
      getProviderName: vi.fn(),
      subscribe: vi.fn((type: string, cb: (evt: EventMessage) => void) => {
        listeners.set(type, cb);
        return () => listeners.delete(type);
      }),
    },
  };
});

vi.mock("@/plugins/api", () => ({ default: api }));
vi.mock("@/plugins/store", () => ({
  store: {
    currentUser: { user_id: "user", preferences: {} },
    enabledPlugins: new Set(),
  },
}));
vi.mock("@/plugins/i18n", () => ({ $t: (key: string) => key }));
vi.mock("@/plugins/breakpoint", () => ({ getBreakpointValue: () => false }));
vi.mock("@/composables/useOrderedPlayers", () => ({
  useOrderedPlayers: () => ref([]),
  useShowActivePlayersFirst: () => ref(true),
  useShowSelectedPlayerFirst: () => ref(true),
}));
vi.mock("@/helpers/navigation", () => ({ returnedByHistory: () => false }));
vi.mock("vue-router", async (importOriginal) => ({
  ...(await importOriginal<typeof import("vue-router")>()),
  useRouter: () => ({}),
}));

const REFRESH_DELAY_MS = 1500;

const folder = (item_id: string, enabled_by_default = true) =>
  ({
    item_id,
    provider: "library",
    uri: `library://folder/${item_id}`,
    name: item_id,
    enabled_by_default,
    type: RecommendationFolderType.DEFAULT,
    supports_provider_filter: false,
    supports_hide_played: false,
  }) as RecommendationFolder;

const emit = (event: EventType, data: unknown) =>
  listeners.get(event)?.({ event, data } as EventMessage);

const trackFinished = () =>
  emit(EventType.MEDIA_ITEM_PLAYED, { is_playing: false });
const playlogUpdated = () =>
  emit(EventType.PLAYLOG_UPDATED, { userid: "user", seconds_played: 30 });
const providerUpdated = () =>
  emit(EventType.PROVIDER_EVENT, { event: "recommendations_updated" });

const fetchedRows = () =>
  api.getRecommendationItems.mock.calls.map(([, itemId]) => itemId).sort();

const settleRefresh = async () => {
  await vi.advanceTimersByTimeAsync(REFRESH_DELAY_MS);
  await flushPromises();
};

enableAutoUnmount(afterEach);

describe("Discover refresh on events", () => {
  beforeEach(async () => {
    vi.useFakeTimers();
    vi.clearAllMocks();
    api.getRecommendations.mockResolvedValue([
      folder("in_progress"),
      folder("recently_added_albums"),
      folder("recent_tracks", false),
    ]);
    api.getRecentlyPlayedItems.mockResolvedValue([]);
    api.getPlaysOverTime.mockResolvedValue([]);
    api.getLibraryGenres.mockResolvedValue([]);
    api.getRecommendationItems.mockImplementation(
      async (_provider: string, itemId: string) => [
        { uri: `library://track/${itemId}`, name: itemId },
      ],
    );
    shallowMount(HomeWidgetRows, {
      global: {
        mocks: { $t: (key: string) => key },
        stubs: { StatisticsTeaserRow: true },
      },
    });
    await flushPromises();
    api.getRecommendationItems.mockClear();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it.each([
    ["a finished track", trackFinished],
    ["a playlog update", playlogUpdated],
  ])("refetches only shown play history rows after %s", async (_n, event) => {
    event();
    await settleRefresh();
    expect(fetchedRows()).toEqual(["in_progress"]);
  });

  it("ignores a track finished by another user", async () => {
    emit(EventType.MEDIA_ITEM_PLAYED, { is_playing: false, userid: "other" });
    await settleRefresh();
    expect(api.getRecommendations).toHaveBeenCalledOnce(); // the page load
    expect(fetchedRows()).toEqual([]);
  });

  it.each(["user", null])(
    "refreshes for a track finished by user %s",
    async (userid) => {
      emit(EventType.MEDIA_ITEM_PLAYED, { is_playing: false, userid });
      await settleRefresh();
      expect(fetchedRows()).toEqual(["in_progress"]);
    },
  );

  it("loads a row that joined the catalog since", async () => {
    api.getRecommendations.mockResolvedValue([
      folder("in_progress"),
      folder("recently_added_albums"),
      folder("new_releases"),
    ]);
    trackFinished();
    await settleRefresh();
    expect(fetchedRows()).toEqual(["in_progress", "new_releases"]);
  });

  it("does not refetch a non-history row that came back empty", async () => {
    api.getRecommendationItems.mockResolvedValue([]);
    providerUpdated();
    await settleRefresh();
    api.getRecommendationItems.mockClear();

    trackFinished();
    await settleRefresh();
    expect(fetchedRows()).toEqual(["in_progress"]);
  });

  it("widens a pending playback refresh when a provider reports in", async () => {
    trackFinished();
    providerUpdated();
    await settleRefresh();
    expect(fetchedRows()).toEqual(["in_progress", "recently_added_albums"]);
  });

  it("refetches every shown row when a provider has new recommendations", async () => {
    providerUpdated();
    await settleRefresh();
    expect(fetchedRows()).toEqual(["in_progress", "recently_added_albums"]);
  });

  it("keeps a pending full refresh when a track finishes meanwhile", async () => {
    providerUpdated();
    trackFinished();
    await settleRefresh();
    expect(fetchedRows()).toEqual(["in_progress", "recently_added_albums"]);

    api.getRecommendationItems.mockClear();
    trackFinished();
    await settleRefresh();
    expect(fetchedRows()).toEqual(["in_progress"]);
  });
});
