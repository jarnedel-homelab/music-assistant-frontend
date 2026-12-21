<template>
  <section v-if="session" class="grid gap-4 rounded-lg border p-4">
    <div class="flex items-start gap-3">
      <span
        class="grid size-9 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary"
      >
        <Smartphone class="size-5" />
      </span>
      <div class="grid min-w-0 gap-1">
        <h3 class="font-medium">
          {{ $t(`room_correction.phone.measuring${deviceSuffix}`) }}
        </h3>
        <p class="text-sm text-muted-foreground" aria-live="polite">
          {{ stepLine }}
        </p>
      </div>
    </div>
    <RcProgress v-if="session.progress" :progress="session.progress" />
    <Button
      variant="outline"
      class="justify-self-start max-sm:w-full"
      @click="confirmStop"
    >
      <Square class="fill-current" />
      {{ $t("room_correction.phone.stop") }}
    </Button>
  </section>
</template>

<script setup lang="ts">
import { computed, onScopeDispose, ref, watch } from "vue";
import { Smartphone, Square } from "@lucide/vue";
import { toast } from "vue-sonner";
import { Button } from "@/components/ui/button";
import { serverClient } from "@/composables/room-correction/serverClient";
import type { RoomCorrectionSession } from "@/composables/room-correction/types";
import {
  commandErrorCode,
  commandErrorMessage,
  withKeptRecordings,
} from "@/helpers/room_correction";
import { micSuffix } from "@/helpers/room_correction_measuring";
import { api, ConnectionState } from "@/plugins/api";
import { eventbus } from "@/plugins/eventbus";
import { $t } from "@/plugins/i18n";
import RcProgress from "./RcProgress.vue";

const props = defineProps<{
  sessionId: string;
}>();

const session = ref<RoomCorrectionSession | null>(null);
let events = 0;
// an ended session needs no state of its own, since the page's list reloads and drops the card
const unsubscribe = serverClient.subscribe(props.sessionId, (updated) => {
  events++;
  session.value = updated;
});

const stepLine = computed(() => {
  const current = session.value;
  if (!current) return "";
  if (current.state === "computing") {
    return $t("room_correction.measure.computing");
  }
  if (!current.phone_checked) return $t("room_correction.steps.phone_check");
  return $t("room_correction.measure.spot", {
    current: Math.min(current.next_spot + 1, current.spots_max),
  });
});

// until a microphone connects the card cannot tell which device measures
const deviceSuffix = computed(() =>
  session.value?.capture ? micSuffix(session.value) : "_other",
);

async function load() {
  const seen = events;
  try {
    const fetched = await serverClient.get(props.sessionId);
    // an event that arrived meanwhile is newer
    if (events === seen) session.value = fetched;
  } catch (err) {
    // the session ended while the connection was down, the page drops its card
    if (commandErrorCode(err) !== "unknown_session") {
      toast.error(commandErrorMessage(err));
    }
  }
}

function confirmStop() {
  eventbus.emit("deleteConfirmationDialog", {
    title: $t("room_correction.phone.stop_title"),
    message: withKeptRecordings(
      $t(`room_correction.phone.stop_text${deviceSuffix.value}`),
      session.value,
    ),
    confirmLabel: $t("room_correction.phone.stop"),
    onConfirm: stop,
  });
}

async function stop() {
  try {
    await serverClient.cancel(props.sessionId);
    toast.success($t("room_correction.stopped_title"));
  } catch (err) {
    toast.error(commandErrorMessage(err));
  }
}

void load();
// events sent while the connection was down are lost
watch(
  () => api.state.value === ConnectionState.INITIALIZED,
  (connected) => {
    if (connected) void load();
  },
);
onScopeDispose(unsubscribe);
</script>
