import RcPhoneProgress from "@/components/room-correction/RcPhoneProgress.vue";
import type { RoomCorrectionSession } from "@/composables/room-correction/types";
import { api, ConnectionState } from "@/plugins/api";
import { ApiCommandError } from "@/plugins/api/errors";
import { i18n } from "@/plugins/i18n";
import { flushPromises, mount } from "@vue/test-utils";
import { beforeEach, describe, expect, it, onTestFinished, vi } from "vitest";
import { roomCorrectionSession } from "../fixtures/roomCorrection";

const { client, events } = vi.hoisted(() => {
  const events: ((session: RoomCorrectionSession) => void)[] = [];
  return {
    events,
    client: {
      get: vi.fn(),
      subscribe: vi.fn(
        (_: string, callback: (session: RoomCorrectionSession) => void) => {
          events.push(callback);
          return () => {};
        },
      ),
      cancel: vi.fn(),
    },
  };
});

vi.mock("@/composables/room-correction/serverClient", () => ({
  serverClient: client,
}));
const { toastError } = vi.hoisted(() => ({ toastError: vi.fn() }));
vi.mock("vue-sonner", () => ({ toast: { error: toastError } }));

const MEASURING = roomCorrectionSession({
  state: "measuring",
  capture: {
    connected: true,
    platform: "android",
    model: "Galaxy S23",
    level_dbfs: null,
  },
  progress: {
    stage: "measuring",
    fraction: 0.5,
    seconds_left: 12,
    step_seconds_left: 4,
  },
});

beforeEach(() => {
  vi.clearAllMocks();
  events.length = 0;
});

function mountCard() {
  return mount(RcPhoneProgress, {
    props: { sessionId: "session-1" },
    global: { plugins: [i18n] },
  });
}

describe("RcPhoneProgress", () => {
  it("follows the phone's measurement spot by spot", async () => {
    client.get.mockResolvedValue(MEASURING);
    const wrapper = mountCard();
    await flushPromises();

    expect(wrapper.text()).toContain("Measuring on your phone");
    expect(wrapper.text()).toContain("Spot 2");
    expect(wrapper.text()).toContain("Recording");
    expect(wrapper.text()).toContain("About 12 s left");

    events[0]({ ...MEASURING, state: "computing", progress: null });
    await flushPromises();

    expect(wrapper.text()).toContain("Working out the correction");
    wrapper.unmount();
  });

  it("names no device before a microphone connects", async () => {
    client.get.mockResolvedValue({
      ...MEASURING,
      state: "waiting_for_mic",
      capture: null,
    });
    const wrapper = mountCard();
    await flushPromises();

    expect(wrapper.text()).toContain("Measuring on another device");
    wrapper.unmount();
  });

  it("keeps an event that arrived before the first answer", async () => {
    client.get.mockImplementation(async () => {
      events[0]({ ...MEASURING, state: "computing", progress: null });
      return MEASURING;
    });
    const wrapper = mountCard();
    await flushPromises();

    expect(wrapper.text()).toContain("Working out the correction");
    wrapper.unmount();
  });

  it("reads the session again after a reconnect", async () => {
    const before = api.state.value;
    onTestFinished(() => {
      api.state.value = before;
    });
    api.state.value = ConnectionState.INITIALIZED;
    client.get.mockResolvedValue(MEASURING);
    const wrapper = mountCard();
    await flushPromises();
    client.get.mockResolvedValue({ ...MEASURING, next_spot: 3 });

    api.state.value = ConnectionState.RECONNECTING;
    await flushPromises();
    api.state.value = ConnectionState.INITIALIZED;
    await flushPromises();

    expect(wrapper.text()).toContain("Spot 4");
    wrapper.unmount();
  });

  it("says nothing when the session ended while the connection was down", async () => {
    const before = api.state.value;
    onTestFinished(() => {
      api.state.value = before;
    });
    api.state.value = ConnectionState.INITIALIZED;
    client.get.mockResolvedValue(MEASURING);
    const wrapper = mountCard();
    await flushPromises();
    client.get.mockRejectedValue(
      new ApiCommandError("Unknown session", 0, undefined, {
        code: "unknown_session",
      }),
    );

    api.state.value = ConnectionState.RECONNECTING;
    await flushPromises();
    api.state.value = ConnectionState.INITIALIZED;
    await flushPromises();

    expect(toastError).not.toHaveBeenCalled();
    wrapper.unmount();
  });
});
