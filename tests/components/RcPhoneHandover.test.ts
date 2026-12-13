import RcPhoneHandover from "@/components/room-correction/RcPhoneHandover.vue";
import { renderQrCode } from "@/helpers/qr";
import { i18n } from "@/plugins/i18n";
import { flushPromises, mount } from "@vue/test-utils";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/helpers/qr", () => ({ renderQrCode: vi.fn() }));

describe("RcPhoneHandover", () => {
  it("encodes the session the microphone step hands to the phone", async () => {
    mount(RcPhoneHandover, {
      props: { sessionId: "session-1" },
      global: { plugins: [i18n] },
    });
    await flushPromises();

    expect(renderQrCode).toHaveBeenCalledWith(
      expect.any(HTMLCanvasElement),
      "musicassistant://room-correction?session_id=session-1",
      expect.any(Number),
    );
  });
});
