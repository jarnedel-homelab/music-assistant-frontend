<template>
  <CardHeader class="border-b p-6 max-sm:p-4">
    <RcScreenHeader
      :title="$t('room_correction.adjust_sound')"
      :subtitle="playerName"
    />
  </CardHeader>
  <CardContent class="grid gap-6 p-6 max-sm:p-4">
    <slot />
    <p class="text-sm text-muted-foreground">
      {{ $t("room_correction.save.recommended") }}
    </p>
    <RcSaveStep :player-name="playerName" :busy="busy" @save="saveSelected">
      <template #start>
        <Button type="button" variant="outline" @click="confirmDiscard">
          {{ $t("room_correction.result.discard") }}
        </Button>
      </template>
    </RcSaveStep>
  </CardContent>
</template>

<script setup lang="ts">
import { Button } from "@/components/ui/button";
import { CardContent, CardHeader } from "@/components/ui/card";
import type {
  RoomCorrectionResult,
  RoomCorrectionSession,
  RoomCorrectionVariant,
} from "@/composables/room-correction/types";
import { eventbus } from "@/plugins/eventbus";
import { $t } from "@/plugins/i18n";
import RcSaveStep from "./RcSaveStep.vue";
import RcScreenHeader from "./RcScreenHeader.vue";

const props = defineProps<{
  session: RoomCorrectionSession & { result: RoomCorrectionResult };
  playerName: string;
  // resolves to false when the server refused the save
  save: (
    variant: RoomCorrectionVariant,
    name: string | null,
  ) => Promise<boolean>;
  busy: boolean;
}>();
const emit = defineEmits<{ saved: []; discard: [] }>();

async function saveSelected(name: string | null) {
  if (await props.save(props.session.result.selected, name)) emit("saved");
}

function confirmDiscard() {
  eventbus.emit("deleteConfirmationDialog", {
    title: $t("room_correction.result.discard_title"),
    message: $t("room_correction.result.discard_text"),
    confirmLabel: $t("room_correction.result.discard"),
    onConfirm: () => emit("discard"),
  });
}
</script>
