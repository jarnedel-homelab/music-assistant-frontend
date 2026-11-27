import { readonly, ref, watch } from "vue";
import { toast } from "vue-sonner";
import {
  commandErrorCode,
  commandErrorMessage,
  ENDED_STATES,
  errorMessage,
} from "@/helpers/room_correction";
import { api, ConnectionState } from "@/plugins/api";
import { serverClient } from "./serverClient";
import type { RoomCorrectionSession, RoomCorrectionVariant } from "./types";

interface MinimizedSession {
  sessionId: string;
  playerId: string;
  // another device runs the session, so leaving its page ends nothing
  joined: boolean;
  // the saved correction an adjust session changes, opened again when the session is gone
  profileId: string | null;
  preview: RoomCorrectionVariant | null;
  // a switch of the preview is not heard yet
  switching: boolean;
  // the version On plays
  selected: RoomCorrectionVariant | null;
}

const minimized = ref<MinimizedSession | null>(null);
let stopFollowing: (() => void) | undefined;
// counts the session's events, since a read's answer can be older than one
let events = 0;

function clear() {
  stopFollowing?.();
  stopFollowing = undefined;
  minimized.value = null;
}

function show(updated: RoomCorrectionSession) {
  if (ENDED_STATES.has(updated.state)) {
    // the server closes an adjust session nobody used for a while, which the bar would just drop
    if (updated.error === "idle_closed") {
      toast.info(errorMessage(updated.error, updated));
    }
    clear();
  } else if (minimized.value) {
    minimized.value.preview = updated.preview;
    minimized.value.switching = updated.preview_switching;
    minimized.value.selected = updated.result?.selected ?? null;
  }
}

// events sent while the connection was down are lost
async function refresh(connected: boolean) {
  const current = minimized.value;
  if (!connected || !current) return;
  const seen = events;
  let fresh: RoomCorrectionSession | null = null;
  try {
    fresh = await serverClient.get(current.sessionId);
  } catch (err) {
    if (commandErrorCode(err) !== "unknown_session") {
      toast.error(commandErrorMessage(err));
      return;
    }
  }
  if (minimized.value?.sessionId !== current.sessionId) return;
  if (!fresh) clear();
  else if (events === seen) show(fresh);
}

/** The room correction comparison the user collapsed into a bar, while it keeps playing. */
export const minimizedSession = readonly(minimized);

/** Collapses a session's comparison into the bar until it ends or is opened again. */
export function minimizeSession(
  session: RoomCorrectionSession,
  joined = false,
) {
  clear();
  minimized.value = {
    sessionId: session.session_id,
    playerId: session.player_id,
    joined,
    profileId: session.profile_id,
    preview: session.preview,
    switching: session.preview_switching,
    selected: session.result?.selected ?? null,
  };
  const unsubscribe = serverClient.subscribe(session.session_id, (updated) => {
    events++;
    show(updated);
  });
  const stopRefreshing = watch(
    () => api.state.value === ConnectionState.INITIALIZED,
    refresh,
  );
  stopFollowing = () => {
    unsubscribe();
    stopRefreshing();
  };
}

/** Switches the collapsed comparison to Off or to the selected version. */
export async function setMinimizedCorrection(on: boolean) {
  const current = minimized.value;
  if (!current?.selected) return;
  const preview = on ? current.selected : "off";
  // a tap on the choice that plays would only switch playback to it again
  if (current.preview === preview) return;
  current.switching = true;
  try {
    await serverClient.preview(current.sessionId, preview);
  } catch (err) {
    current.switching = false;
    toast.error(commandErrorMessage(err));
  }
}

/** Takes the session out of the bar to open it again, returning it. */
export function restoreSession(): MinimizedSession | null {
  const restored = minimized.value;
  clear();
  return restored;
}
