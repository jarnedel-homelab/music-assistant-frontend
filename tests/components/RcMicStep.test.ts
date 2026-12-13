import RcMicStep from "@/components/room-correction/RcMicStep.vue";
import { i18n } from "@/plugins/i18n";
import { mount } from "@vue/test-utils";
import { describe, expect, it } from "vitest";
import { roomCorrectionSession } from "../fixtures/roomCorrection";

function mountStep(canFinish: boolean, canSetVolume = true) {
  const wrapper = mount(RcMicStep, {
    props: {
      session: roomCorrectionSession({
        state: "waiting_for_mic",
        can_finish: canFinish,
        can_set_volume: canSetVolume,
      }),
      run: async () => true,
      inputs: null,
      starting: false,
      micError: null,
      busy: false,
    },
    global: {
      plugins: [i18n],
      stubs: { RcPhoneHandover: true, RcCalibration: true },
    },
  });
  const finish = () =>
    wrapper.findAll("button").find((button) => button.text() === "Finish");
  return { wrapper, finish };
}

describe("RcMicStep", () => {
  it("offers to finish with the kept spots when the microphone is lost mid measurement", async () => {
    const { wrapper, finish } = mountStep(true);

    expect(wrapper.text()).toContain(
      "The microphone disconnected. Connect it again, or finish with the spots you have.",
    );
    await finish()!.trigger("click");

    expect(wrapper.emitted("finish")).toHaveLength(1);
  });

  it("offers no calibration change once a spot is kept", () => {
    const { wrapper } = mountStep(true, false);

    expect(wrapper.findComponent({ name: "RcCalibration" }).exists()).toBe(
      false,
    );
  });

  it("offers no finish before a spot is kept", () => {
    const { wrapper, finish } = mountStep(false);

    expect(finish()).toBeUndefined();
    expect(wrapper.text()).not.toContain("The microphone disconnected");
  });
});
