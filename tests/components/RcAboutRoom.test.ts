import RcAboutRoom from "@/components/room-correction/RcAboutRoom.vue";
import RcRoomResponse from "@/components/room-correction/RcRoomResponse.vue";
import type { AboutRoomView } from "@/helpers/about_room";
import { AudioChannel } from "@/plugins/api/interfaces";
import { i18n } from "@/plugins/i18n";
import { mount } from "@vue/test-utils";
import { describe, expect, it } from "vitest";
import { nextTick } from "vue";

const VIEW: AboutRoomView = {
  room: {
    freq_hz: [50, 129, 1000],
    channels: { FL: { before_db: [0, 12, 0], after_db: [0, 2, 0] } },
  },
  ringing: [
    { freq_hz: 129, channels: [AudioChannel.FL], before_s: 0.3, after_s: 0.09 },
  ],
  centering: null,
  timing: null,
  summary: { corrected_range_hz: [40, 8000], unchanged_ranges_hz: [] },
  quick: false,
  reflections: [],
  speakerBass: false,
  earlySound: {},
  variant: "parametric",
  phone: true,
  seat: true,
};

describe("RcAboutRoom", () => {
  it("closes a finding tapped open once the pointer reads the graph", async () => {
    const wrapper = mount(RcAboutRoom, {
      props: { view: VIEW },
      global: { plugins: [i18n], stubs: { RcRoomResponse: true } },
      attachTo: document.body,
    });
    const chart = wrapper.findComponent(RcRoomResponse);
    await wrapper.find("button[data-finding]").trigger("click");
    expect(chart.props("openNote")).toBe(1);

    chart.vm.$emit("read");
    await nextTick();

    expect(chart.props("openNote")).toBeNull();
    wrapper.unmount();
  });
});
