import RcMinimizedBar from "@/components/room-correction/RcMinimizedBar.vue";
import {
  minimizeSession,
  restoreSession,
} from "@/composables/room-correction/useMinimizedSession";
import { i18n } from "@/plugins/i18n";
import { flushPromises, mount } from "@vue/test-utils";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createMemoryHistory, createRouter } from "vue-router";
import {
  roomCorrectionResult,
  roomCorrectionSession,
} from "../fixtures/roomCorrection";

vi.mock("@/composables/room-correction/serverClient", () => ({
  serverClient: { subscribe: vi.fn(() => () => {}) },
}));

afterEach(() => {
  restoreSession();
});

describe("RcMinimizedBar", () => {
  it("opens an adjust session again with its saved correction, so a session gone meanwhile opens the correction", async () => {
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [
        { path: "/", component: { render: () => null } },
        {
          path: "/adjust/:playerId",
          name: "adjustplayersound",
          component: { render: () => null },
        },
      ],
    });
    await router.push("/");
    minimizeSession(
      roomCorrectionSession({
        session_id: "session-7",
        player_id: "player-1",
        profile_id: "profile-1",
        state: "result",
        result: roomCorrectionResult({ selected: "detailed" }),
      }),
    );
    const wrapper = mount(RcMinimizedBar, {
      global: { plugins: [i18n, router] },
    });

    await wrapper
      .findAll("button")
      .find((button) => button.text() === "Back to room correction")!
      .trigger("click");
    await flushPromises();

    expect(router.currentRoute.value.params).toEqual({ playerId: "player-1" });
    expect(router.currentRoute.value.query).toEqual({
      resume: "session-7",
      edit: "profile-1",
    });
  });
});
