import { describe, expect, it } from "vitest";
import { rowDependsOnPlays, rowNeedsPlayRefresh } from "./rowPlayRefresh";

const folder = (item_id: string, supports_hide_played = false) => ({
  item_id,
  supports_hide_played,
});

describe("rowDependsOnPlays", () => {
  it.each(["in_progress", "recently_played", "continue-listening"])(
    "is true for the play history row %s",
    (id) => {
      expect(rowDependsOnPlays(folder(id))).toBe(true);
    },
  );

  it.each(["recently_added_albums", "random_albums", "new_releases"])(
    "is false for %s",
    (id) => {
      expect(rowDependsOnPlays(folder(id))).toBe(false);
    },
  );

  it("is true for a row that can hide played items", () => {
    expect(rowDependsOnPlays(folder("latest_episodes", true))).toBe(true);
  });
});

describe("rowNeedsPlayRefresh", () => {
  it("skips a loaded row that playback cannot change", () => {
    expect(rowNeedsPlayRefresh(folder("new_releases"), [{}])).toBe(false);
  });

  it("refreshes a loaded play history row", () => {
    expect(rowNeedsPlayRefresh(folder("in_progress"), [{}])).toBe(true);
  });

  it("loads a row that was never fetched", () => {
    expect(rowNeedsPlayRefresh(folder("new_releases"), undefined)).toBe(true);
  });

  it("does not retry a row that came back empty", () => {
    expect(rowNeedsPlayRefresh(folder("new_releases"), [])).toBe(false);
  });

  it("refreshes an empty play history row", () => {
    expect(rowNeedsPlayRefresh(folder("in_progress"), [])).toBe(true);
  });
});
