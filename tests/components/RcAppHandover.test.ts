import RcAppHandover from "@/components/room-correction/RcAppHandover.vue";
import { i18n } from "@/plugins/i18n";
import { mount } from "@vue/test-utils";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/helpers/device", () => ({ IS_MOBILE_UA: true }));

describe("RcAppHandover", () => {
  it("opens the app on this phone instead of showing a QR code", () => {
    const wrapper = mount(RcAppHandover, {
      props: { playerId: "player-1" },
      global: { plugins: [i18n] },
    });

    const open = wrapper
      .findAll("a")
      .find((link) => link.text() === "Open in the app");
    expect(wrapper.find("canvas").exists()).toBe(false);
    expect(open?.attributes("href")).toBe(
      "musicassistant://room-correction?player_id=player-1",
    );
  });
});
