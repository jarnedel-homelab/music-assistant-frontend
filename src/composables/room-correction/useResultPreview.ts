import { computed, ref, watch } from "vue";
import type {
  RoomCorrectionResult,
  RoomCorrectionSession,
  RoomCorrectionVariant,
} from "./types";

/** What the result step plays, picked on this device or on another one that shows the same session. */
export function useResultPreview(
  session: () => Pick<RoomCorrectionSession, "preview"> & {
    result: Pick<RoomCorrectionResult, "selected">;
  },
  send: (preview: RoomCorrectionVariant | null) => Promise<boolean>,
) {
  const variant = ref(session().result.selected);
  // null while not comparing, otherwise whether the correction plays
  const correctionOn = ref<boolean | null>(null);
  // previews this device sent that no session event has shown yet, oldest first
  const sent = ref<(RoomCorrectionVariant | null)[]>([]);
  // a pick the session does not show yet, so nothing is heard of it
  const pending = computed(() => sent.value.length > 0);
  let unanswered = 0;

  async function sendPreview(value: RoomCorrectionVariant | null) {
    sent.value.push(value);
    unanswered++;
    await send(value);
    // the server sends a command's events before its answer, so the session now shows what plays
    if (--unanswered === 0) showPreview(session().preview);
  }

  function setCorrection(on: boolean) {
    correctionOn.value = on;
    void sendPreview(on ? variant.value : "off");
  }

  function pickVariant(value: RoomCorrectionVariant) {
    variant.value = value;
    // while Off plays, the pick waits for On, as a preview of it would end Off
    if (correctionOn.value !== false) void sendPreview(value);
  }

  // only a preview this device did not send changes what is shown, as its own picks show already
  function followPreview(preview: RoomCorrectionVariant | null) {
    const index = sent.value.indexOf(preview);
    if (index >= 0) sent.value.splice(0, index + 1);
    else showPreview(preview);
  }

  function showPreview(preview: RoomCorrectionVariant | null) {
    sent.value = [];
    if (preview === null || preview === "unknown") {
      correctionOn.value = null;
      return;
    }
    correctionOn.value = preview !== "off";
    if (preview !== "off") variant.value = preview;
  }

  followPreview(session().preview);
  watch(
    () => session().preview,
    () => followPreview(session().preview),
  );
  watch(
    () => session().result.selected,
    (selected) => (variant.value = selected),
  );

  return {
    variant,
    correctionOn,
    pending,
    setCorrection,
    pickVariant,
  };
}
