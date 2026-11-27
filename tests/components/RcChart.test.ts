import RcChart from "@/components/room-correction/RcChart.vue";
import { i18n } from "@/plugins/i18n";
import { shallowMount } from "@vue/test-utils";
import { describe, expect, it } from "vitest";

function mountChart() {
  const wrapper = shallowMount(RcChart, {
    props: {
      label: "Level",
      unit: "dB",
      height: 270,
      channels: ["FL", "FR"],
      points: [100, 200, 400].map((x, index) => ({
        x,
        values: { FL: index, FR: -index },
      })),
      xDomain: [30, 20000],
      yDomain: [-10, 10],
      xTicks: [100],
      yTicks: [0],
      formatX: String,
      formatY: String,
      tipLabel: (x: number) => `${x} Hz`,
      tipValue: (value: number) => `${value} dB`,
      markers: [],
      openNote: null,
    },
    global: { plugins: [i18n] },
  });
  const spoken = () => wrapper.find('[aria-live="polite"]').text();
  return { wrapper, spoken };
}

describe("RcChart", () => {
  it("reads the values with the arrow keys, for a user without a pointer", async () => {
    const { wrapper, spoken } = mountChart();

    await wrapper.trigger("keydown", { key: "ArrowRight" });
    expect(spoken()).toBe("100 Hz: Left speaker 0 dB, Right speaker 0 dB");

    await wrapper.trigger("keydown", { key: "ArrowRight" });
    await wrapper.trigger("keydown", { key: "ArrowRight" });
    await wrapper.trigger("keydown", { key: "ArrowRight" });
    expect(spoken()).toBe("400 Hz: Left speaker 2 dB, Right speaker -2 dB");

    await wrapper.trigger("keydown", { key: "ArrowLeft" });
    expect(spoken()).toBe("200 Hz: Left speaker 1 dB, Right speaker -1 dB");
    expect(wrapper.emitted("read")).toHaveLength(5);
  });

  it("stops reading once the graph loses the focus", async () => {
    const { wrapper, spoken } = mountChart();
    await wrapper.trigger("keydown", { key: "ArrowLeft" });
    expect(spoken()).toContain("400 Hz");

    await wrapper.trigger("blur");

    expect(spoken()).toBe("");
  });
});
