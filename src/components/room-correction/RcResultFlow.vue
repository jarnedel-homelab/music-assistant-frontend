<template>
  <template v-if="naming">
    <CardHeader class="border-b p-6 max-sm:p-4">
      <RcScreenHeader
        :title="$t('room_correction.adjust_sound')"
        :subtitle="playerName"
      />
    </CardHeader>
    <CardContent class="grid gap-6 p-6 max-sm:p-4">
      <RcSaveStep :player-name="playerName" :busy="busy" @save="saveChoice">
        <template #start>
          <Button type="button" variant="outline" @click="naming = false">
            {{ $t("room_correction.save.back") }}
          </Button>
        </template>
      </RcSaveStep>
    </CardContent>
  </template>
  <!-- stays mounted under the name step to keep what the user set -->
  <RcResultStep
    v-show="!naming"
    ref="resultStep"
    :inert="saving"
    :aria-busy="saving"
    :session="session"
    :player-name="playerName"
    :designing="designing"
    :run-preview="preview"
    @design="design"
    @save="pickChoice"
    @discard="emit('discard')"
    @choose-music="emit('chooseMusic')"
  >
    <slot />
  </RcResultStep>
</template>

<script setup lang="ts">
import { computed, ref, useTemplateRef } from "vue";
import { Button } from "@/components/ui/button";
import { CardContent, CardHeader } from "@/components/ui/card";
import type {
  RoomCorrectionResult,
  RoomCorrectionSession,
  RoomCorrectionVariant,
} from "@/composables/room-correction/types";
import { useResultDesign } from "@/composables/room-correction/useResultDesign";
import type { SessionRun } from "@/composables/room-correction/useRoomCorrectionSession";
import RcResultStep from "./RcResultStep.vue";
import RcSaveStep from "./RcSaveStep.vue";
import RcScreenHeader from "./RcScreenHeader.vue";

const props = defineProps<{
  session: RoomCorrectionSession & { result: RoomCorrectionResult };
  playerName: string;
  run: SessionRun;
  // resolves to false when the server refused the save
  save: (
    variant: RoomCorrectionVariant,
    name: string | null,
  ) => Promise<boolean>;
  busy: boolean;
}>();
const emit = defineEmits<{ saved: []; discard: []; chooseMusic: [] }>();

const { designing, preview, design } = useResultDesign(
  () => props.session,
  props.run,
);
const naming = ref(false);
// a save ends the comparison, so it takes no taps until the save is done
const saving = ref(false);
const resultStep = useTemplateRef("resultStep");

async function pickChoice() {
  // an adjusted profile keeps its name
  if (props.session.profile_id) {
    await saveChoice(null);
    return;
  }
  naming.value = true;
}

// another device can switch the version while the name is typed
async function saveChoice(name: string | null) {
  const variant = resultStep.value?.variant;
  if (!variant) return;
  saving.value = true;
  try {
    if (await props.save(variant, name)) emit("saved");
  } finally {
    saving.value = false;
  }
}

defineExpose({
  hasChanges: computed(() => !!resultStep.value?.hasChanges),
  confirmDrop: (drop: () => void | Promise<void>) =>
    resultStep.value?.confirmDrop(drop),
});
</script>
