<template>
  <section class="p-4 max-sm:px-3">
    <Card class="mx-auto w-full max-w-2xl gap-0 py-0">
      <RcResultFlow
        v-if="resultSession"
        ref="resultView"
        :session="resultSession"
        :player-name="playerName"
        :run="run"
        :save="save"
        :busy="busy"
        @saved="finished"
        @discard="discardResult"
        @choose-music="minimize"
      >
        <Alert v-if="session?.error" variant="warning">
          <TriangleAlert />
          <AlertDescription>{{ sessionErrorMessage }}</AlertDescription>
        </Alert>
      </RcResultFlow>

      <CardHeader v-if="!resultSession" class="gap-5 border-b p-6 max-sm:p-4">
        <RcScreenHeader
          :title="$t('room_correction.adjust_sound')"
          :subtitle="playerName"
        />
        <RcStepIndicator
          v-if="step !== 'result'"
          :steps="STEPS"
          :current="step"
        />
      </CardHeader>

      <CardContent v-if="!resultSession" class="grid gap-6 p-6 max-sm:p-4">
        <Alert v-if="sessionError" variant="warning">
          <TriangleAlert />
          <AlertDescription>{{ sessionErrorMessage }}</AlertDescription>
        </Alert>

        <template v-if="loading || (!session && unsavedFirst)">
          <RcUnsavedResult
            v-if="!loading && unsavedFirst"
            :session="unsavedFirst"
            @continue="(sessionId) => openSession(sessionId)"
            @discarded="openProfile"
          />
          <RcStatusPanel
            v-else
            tone="busy"
            :title="$t('room_correction.adjust.loading')"
          />
          <RcActions>
            <template #start>
              <Button variant="outline" @click="emit('close')">
                {{ $t("cancel") }}
              </Button>
            </template>
          </RcActions>
        </template>

        <template v-else-if="!session && opens">
          <Alert variant="warning">
            <TriangleAlert />
            <AlertDescription>{{ refusal }}</AlertDescription>
          </Alert>
          <RcActions>
            <Button @click="emit('close')">{{ $t("close") }}</Button>
          </RcActions>
        </template>

        <RcSetupStep
          v-else-if="!session"
          :refusal="refusal"
          :busy="busy"
          @start="startSession"
          @cancel="emit('close')"
        />

        <RcStoppedStep
          v-else-if="STOPPED_STATES.has(session.state)"
          :session="session"
          :message="sessionErrorMessage"
          @close="emit('close')"
          @try-again="tryAgain"
        />

        <template v-else-if="session.state === 'applied'">
          <RcStatusPanel
            tone="success"
            :icon="CircleCheck"
            :title="$t('room_correction.result.applied_title')"
            :description="$t('room_correction.result.applied_text')"
          />
          <RcActions>
            <Button @click="emit('close')">
              {{ $t("done") }}
            </Button>
          </RcActions>
        </template>

        <RcLevelStep
          v-else-if="screen === 'volume'"
          :session="session"
          :can-stop-capture="canStopCapture"
          :run="run"
          :busy="busy"
          @start="steps.startLevel"
          @stop="steps.stopLevel"
          @continue="steps.measure"
          @set-volume="steps.setVolume"
          @stop-computer="useAnotherMic"
          @cancel="stop"
        />

        <RcMicStep
          v-else-if="screen === 'mic'"
          :session="session"
          :inputs="capture.inputs.value"
          :starting="capture.starting.value"
          :mic-error="capture.error.value"
          :run="run"
          :busy="busy"
          @use-computer="capture.start"
          @refresh-inputs="capture.refresh"
          @finish="steps.finish"
          @cancel="stop"
        />

        <RcPhoneCheckStep
          v-else-if="screen === 'check'"
          :session="session"
          :can-stop-capture="canStopCapture"
          :busy="busy"
          @stop-computer="useAnotherMic"
          @try-again="steps.startLevel"
          @check-again="steps.measure"
          @continue-anyway="steps.continueAnyway"
          @cancel="stop"
        />

        <RcMeasureStep
          v-else-if="screen === 'spots'"
          :session="session"
          :busy="busy"
          @measure="steps.measure"
          @change-volume="settingVolume = true"
          @skip="steps.skipSpot"
          @measure-again="steps.measureAgain"
          @continue-anyway="steps.continueAnyway"
          @finish="steps.finish"
          @stop="stopMeasuring"
        />
      </CardContent>
    </Card>
  </section>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, useTemplateRef, watch } from "vue";
import { CircleCheck, TriangleAlert } from "@lucide/vue";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import type {
  RoomCorrectionMode,
  RoomCorrectionState,
} from "@/composables/room-correction/types";
import { pickLastCalibration } from "@/composables/room-correction/useCalibrations";
import { useMeasuring } from "@/composables/room-correction/useMeasuring";
import {
  minimizedSession,
  minimizeSession,
  restoreSession,
} from "@/composables/room-correction/useMinimizedSession";
import { useNativeCapture } from "@/composables/room-correction/useNativeCapture";
import { useProfileEdit } from "@/composables/room-correction/useProfileEdit";
import {
  confirmReplace,
  useRoomCorrectionSession,
} from "@/composables/room-correction/useRoomCorrectionSession";
import { errorMessage, withKeptRecordings } from "@/helpers/room_correction";
import {
  measuringScreen,
  takesCalibration,
} from "@/helpers/room_correction_measuring";
import { eventbus } from "@/plugins/eventbus";
import { store } from "@/plugins/store";
import { $t } from "@/plugins/i18n";
import RcActions from "./RcActions.vue";
import RcLevelStep from "./RcLevelStep.vue";
import RcMeasureStep from "./RcMeasureStep.vue";
import RcMicStep from "./RcMicStep.vue";
import RcPhoneCheckStep from "./RcPhoneCheckStep.vue";
import RcResultFlow from "./RcResultFlow.vue";
import RcScreenHeader from "./RcScreenHeader.vue";
import RcSetupStep from "./RcSetupStep.vue";
import RcStatusPanel from "./RcStatusPanel.vue";
import RcStepIndicator from "./RcStepIndicator.vue";
import RcStoppedStep from "./RcStoppedStep.vue";
import RcUnsavedResult from "./RcUnsavedResult.vue";

const props = defineProps<{
  playerId: string;
  playerName: string;
  // a session another device runs, to follow and drive from here too
  joinSessionId?: string;
  // this device's own session with a result, opened again
  resumeSessionId?: string;
  // a saved profile to adjust, saved in place
  editProfileId?: string;
}>();
const emit = defineEmits<{
  close: [];
  minimize: [sessionId: string, joined: boolean];
  // the edit session of the profile opened
  editing: [sessionId: string];
}>();

type WizardStep = "setup" | "phone_check" | "measuring" | "result";
const STEPS: WizardStep[] = ["setup", "phone_check", "measuring", "result"];
// an applied session has its own screen, so only these show the stopped step
const STOPPED_STATES = new Set<RoomCorrectionState>(["failed", "cancelled"]);
// leaving cancels the session, which loses a measurement still under way
const LEAVE_ASK_STATES: ReadonlySet<RoomCorrectionState> = new Set([
  "waiting_for_mic",
  "level",
  "phone_check",
  "ready",
  "measuring",
  "spot_done",
  "computing",
]);
const {
  session,
  busy,
  refusal,
  detached,
  run,
  start,
  resume,
  join,
  edit,
  detach,
  cancel,
  discard,
  save,
} = useRoomCorrectionSession(() => props.playerId);
const sessionId = () => session.value?.session_id ?? "";
const steps = useMeasuring(sessionId, run);
const capture = useNativeCapture(sessionId);
const {
  opening: openingProfile,
  unsaved: unsavedFirst,
  open: openEdit,
} = useProfileEdit(() => props.playerId, edit);

// a session this page opens instead of starting one, until Try again measures anew
const opens = ref(
  !!(props.editProfileId || props.joinSessionId || props.resumeSessionId),
);
const opening = ref(false);
// the user went back from a refused spot to change the test volume
const settingVolume = ref(false);
// a microphone this device stopped on purpose is not lost
const switchingMic = ref(false);
// a session this page started, until the desktop app records it and it gets the calibration used last
const calibrationPending = ref<string | null>(null);

const loading = computed(
  () => !session.value && (opening.value || openingProfile.value),
);

const resultSession = computed(() => {
  const current = session.value;
  return current?.state === "result" && current.result
    ? { ...current, result: current.result }
    : null;
});
const screen = computed(() =>
  session.value && !resultSession.value
    ? measuringScreen(session.value, settingVolume.value)
    : null,
);
const step = computed<WizardStep>(() => {
  const current = session.value;
  if (!current) return opens.value ? "result" : "setup";
  if (current.state === "result" || current.state === "applied") {
    return "result";
  }
  return screen.value === "spots" ? "measuring" : "phone_check";
});

// the desktop app stops only a recording of its own, also one from before a reload
const canStopCapture = computed(
  () =>
    capture.inputs.value !== null &&
    session.value?.capture?.platform === "desktop",
);

const resultView = useTemplateRef("resultView");
const sessionError = computed(() => {
  const current = session.value;
  if (!current?.error || STOPPED_STATES.has(current.state)) return false;
  return !(switchingMic.value && current.error === "capture_lost");
});
const sessionErrorMessage = computed(() => {
  const current = session.value;
  // this device's own cancel leaves the session before it ends
  if (current?.state === "cancelled" && !current.error) {
    return $t("room_correction.stopped_elsewhere");
  }
  return errorMessage(current?.error ?? null, current);
});

function finished() {
  capture.stop();
  emit("close");
}

async function startSession(
  mode: RoomCorrectionMode,
  keepRecordings: boolean,
  replace = false,
) {
  const existingId = await start(mode, keepRecordings, replace);
  if (existingId) {
    void confirmReplace(existingId, () =>
      startSession(mode, keepRecordings, true),
    );
  } else {
    calibrationPending.value = session.value?.session_id ?? null;
  }
}

// a phone records with its own microphone, which the calibration used last does not describe
watch(
  () =>
    session.value?.capture?.platform === "desktop" &&
    takesCalibration(session.value) &&
    session.value.session_id === calibrationPending.value,
  (desktop) => {
    if (!desktop) return;
    calibrationPending.value = null;
    void pickLastCalibration(sessionId, run);
  },
);

// the session is gone once cancelled, so the recording is stopped by the id it had
async function cancelMeasuring() {
  const id = sessionId();
  await cancel();
  if (!session.value) capture.stop(id);
}

// a failed cancel keeps the session, and the user with it
async function stop() {
  await cancelMeasuring();
  if (!session.value) emit("close");
}

function stopMeasuring() {
  const kept = session.value?.spots.some(
    (spot) => spot.status === "ok" || spot.status === "analyzing",
  );
  if (kept) askToStop(stop);
  else void stop();
}

function useAnotherMic() {
  switchingMic.value = true;
  capture.stop();
}

async function discardResult() {
  await discard();
  if (!session.value) emit("close");
}

// an adjust session that stopped is opened again, not measured anew
function tryAgain() {
  session.value = null;
  if (props.editProfileId) void openProfile();
  else opens.value = false;
}

async function openProfile() {
  if (!props.editProfileId) return;
  await openEdit(props.editProfileId);
  if (session.value) emit("editing", session.value.session_id);
}

async function openSession(sessionId: string, own = true) {
  if (minimizedSession.value?.sessionId === sessionId) restoreSession();
  unsavedFirst.value = null;
  opening.value = true;
  const opened = await (own ? resume(sessionId) : join(sessionId));
  opening.value = false;
  if (opened) return;
  // the edit session of a reload can be gone, its profile opens again instead
  if (own && props.editProfileId) void openProfile();
  else emit("close");
}

function minimize() {
  if (!session.value) return;
  detach();
  store.activePlayerId = props.playerId;
  const joined = session.value.session_id === props.joinSessionId;
  minimizeSession(session.value, joined);
  emit("minimize", session.value.session_id, joined);
}

/** Whether leaving may go ahead now, otherwise asks and calls `leave` once the user agrees. */
function confirmLeave(leave: () => void): boolean {
  const current = session.value;
  if (current && !detached.value && resultView.value?.hasChanges) {
    resultView.value.confirmDrop(async () => {
      await discard();
      if (!session.value) leave();
    });
    return false;
  }
  if (!current || detached.value || !LEAVE_ASK_STATES.has(current.state)) {
    return true;
  }
  askToStop(cancelMeasuring, leave);
  return false;
}

function askToStop(end: () => Promise<void>, leave?: () => void) {
  eventbus.emit("deleteConfirmationDialog", {
    title: $t("room_correction.leave.title"),
    message: withKeptRecordings(
      $t("room_correction.leave.text"),
      session.value,
    ),
    confirmLabel: $t("room_correction.leave.stop"),
    onConfirm: async () => {
      await end();
      if (!session.value) leave?.();
    },
  });
}

watch(
  () => session.value?.state,
  (state) => {
    const idle = state === "ready" || state === "spot_done";
    if (state !== "level" && !idle) settingVolume.value = false;
  },
);
watch(
  () => session.value?.capture?.connected,
  (connected) => {
    if (!connected) return;
    capture.error.value = null;
    if (!session.value?.error) switchingMic.value = false;
  },
);
watch(
  () => session.value?.error,
  (error) => {
    if (!error) switchingMic.value = false;
  },
);

onMounted(() => {
  if (props.resumeSessionId) void openSession(props.resumeSessionId);
  else if (props.editProfileId) void openProfile();
  else if (props.joinSessionId) void openSession(props.joinSessionId, false);
});

defineExpose({ confirmLeave });
</script>
