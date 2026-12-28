import { afterEach, describe, expect, it, vi } from "vitest";
import { api } from "@/plugins/api";
import { track } from "../../fixtures/track";

describe("getTrackLyrics", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("asks the server to include the word lyrics", async () => {
    const answer = ["plain", "[00:01.00]line", [{ lines: [] }]];
    const spy = vi.spyOn(api, "sendCommand").mockResolvedValue(answer as never);
    const lyricsTrack = track();

    expect(await api.getTrackLyrics(lyricsTrack)).toEqual(answer);
    expect(spy).toHaveBeenCalledWith("metadata/get_track_lyrics", {
      track: lyricsTrack,
      include_word_lyrics: true,
    });
  });
});
