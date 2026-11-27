import {
  minimizeSession,
  restoreSession,
} from "@/composables/room-correction/useMinimizedSession";
import AdjustPlayerSound from "@/views/settings/AdjustPlayerSound.vue";
import { flushPromises, mount } from "@vue/test-utils";
import { afterEach, describe, expect, it, vi } from "vitest";
import { defineComponent } from "vue";
import { createMemoryHistory, createRouter } from "vue-router";
import { roomCorrectionSession } from "../fixtures/roomCorrection";

vi.mock("@/plugins/api", async () => {
  const { ref } = await import("vue");
  const { ConnectionState } =
    await vi.importActual<typeof import("@/plugins/api")>("@/plugins/api");
  return {
    api: { players: {}, state: ref(ConnectionState.INITIALIZED) },
    ConnectionState,
  };
});
vi.mock("@/composables/room-correction/serverClient", () => ({
  serverClient: { subscribe: vi.fn(() => () => {}) },
}));

afterEach(() => {
  restoreSession();
});

const Wizard = defineComponent({
  name: "RoomCorrectionWizard",
  emits: ["editing", "minimize"],
  setup(_, { expose }) {
    expose({ confirmLeave: () => true });
    return () => null;
  },
});

function setup() {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: "/", component: { render: () => null } },
      {
        path: "/adjust/:playerId",
        name: "adjustplayersound",
        component: AdjustPlayerSound,
        props: true,
      },
    ],
  });
  const wrapper = mount(AdjustPlayerSound, {
    props: { playerId: "player-1" },
    global: {
      plugins: [router],
      stubs: { RoomCorrectionWizard: Wizard },
    },
  });
  return { router, wrapper };
}

describe("AdjustPlayerSound", () => {
  it("puts the edit session in the address, so a reload opens it again", async () => {
    const { router, wrapper } = setup();
    await router.push("/adjust/player-1?edit=profile-1");

    wrapper.findComponent(Wizard).vm.$emit("editing", "session-7");
    await flushPromises();

    expect(router.currentRoute.value.query).toEqual({
      edit: "profile-1",
      resume: "session-7",
    });
  });

  it("keeps the adjusted profile when minimizing, so back opens it after the session is gone", async () => {
    const { router, wrapper } = setup();
    await router.push("/adjust/player-1?edit=profile-1&resume=session-7");

    minimizeSession(
      roomCorrectionSession({
        session_id: "session-7",
        player_id: "player-1",
        profile_id: "profile-1",
      }),
    );
    wrapper.findComponent(Wizard).vm.$emit("minimize", "session-7", false);
    await flushPromises();
    router.back();
    await flushPromises();

    expect(router.currentRoute.value.query).toEqual({
      resume: "session-7",
      edit: "profile-1",
    });
  });
});
