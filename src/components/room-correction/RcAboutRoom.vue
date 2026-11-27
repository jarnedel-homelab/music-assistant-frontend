<template>
  <div class="grid gap-5">
    <section class="grid gap-2">
      <div class="grid gap-0.5">
        <h4 class="font-medium">
          {{ $t("room_correction.about.response.title") }}
        </h4>
        <p class="min-h-10 text-sm text-muted-foreground">
          {{
            $t(`room_correction.about.response.note${after ? "_after" : ""}`)
          }}
        </p>
      </div>
      <div class="flex flex-wrap items-center gap-3">
        <ButtonGroup :aria-label="$t('room_correction.about.response.switch')">
          <Button
            v-for="state in STATES"
            :key="state.after ? 'after' : 'before'"
            type="button"
            size="sm"
            :variant="after === state.after ? 'default' : 'outline'"
            :aria-pressed="after === state.after"
            @click="after = state.after"
          >
            {{ $t(state.label) }}
          </Button>
        </ButtonGroup>
        <span
          class="flex items-center gap-2 text-sm text-muted-foreground"
          :class="{ invisible: !busy }"
          aria-live="polite"
        >
          <Spinner class="size-3.5" />
          {{ $t("room_correction.about.updating") }}
        </span>
      </div>
      <RcChannelLegend :channels="Object.keys(view.room.channels)">
        <span v-if="areas.length" class="flex items-center gap-1.5">
          <span class="h-2.5 w-4 rounded-sm border bg-muted"></span>
          {{ $t("room_correction.about.unchanged.legend") }}
        </span>
      </RcChannelLegend>
      <RcRoomResponse
        :room="view.room"
        :areas="areas"
        :findings="responseFindings"
        :after="after"
        :open-note="openNote"
        :class="{ 'opacity-60': busy }"
        class="transition-opacity"
        @hover="hover"
        @pin="pin"
        @read="closeNotes"
      />
      <RcFindingKeys
        :findings="responseFindings"
        :open-note="openNote"
        @hover="hover"
        @pin="pin"
      />
    </section>

    <section v-if="earlySound" class="grid gap-2">
      <div class="grid gap-0.5">
        <h4 class="font-medium">
          {{ $t("room_correction.about.early.title") }}
        </h4>
        <p class="text-sm text-muted-foreground">
          {{ $t("room_correction.about.early.note") }}
        </p>
      </div>
      <RcChannelLegend :channels="Object.keys(earlySound)" />
      <RcEarlySound
        :early-sound="earlySound"
        :findings="echoFindings"
        :open-note="openNote"
        @hover="hover"
        @pin="pin"
        @read="closeNotes"
      />
      <RcFindingKeys
        :findings="echoFindings"
        :open-note="openNote"
        @hover="hover"
        @pin="pin"
      />
      <p class="text-sm text-muted-foreground">
        {{ $t("room_correction.about.early.limit") }}
      </p>
    </section>

    <section v-if="also.length" class="grid gap-2">
      <h4 class="font-medium">{{ $t("room_correction.about.also.title") }}</h4>
      <div class="grid gap-3 sm:grid-cols-2">
        <div
          v-for="item in also"
          :key="item.key"
          class="grid content-start gap-1 rounded-lg border p-3 text-sm"
        >
          <span class="font-medium">{{ item.title }}</span>
          <span class="text-muted-foreground">{{ item.text }}</span>
          <RcFindingChips
            v-if="item.channels.length || item.status"
            :channels="item.channels"
            :status="item.status"
            :corrected="item.corrected"
          />
        </div>
      </div>
    </section>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from "vue";
import { useEventListener } from "@vueuse/core";
import { Button } from "@/components/ui/button";
import { ButtonGroup } from "@/components/ui/button-group";
import { Spinner } from "@/components/ui/spinner";
import {
  alsoFound,
  roomFindings,
  unchangedAreas,
  type AboutRoomView,
} from "@/helpers/about_room";
import RcChannelLegend from "./RcChannelLegend.vue";
import RcEarlySound from "./RcEarlySound.vue";
import RcFindingChips from "./RcFindingChips.vue";
import RcFindingKeys from "./RcFindingKeys.vue";
import RcRoomResponse from "./RcRoomResponse.vue";

const STATES = [
  { after: false, label: "room_correction.about.response.before" },
  { after: true, label: "room_correction.about.response.after" },
];

const props = defineProps<{
  view: AboutRoomView;
  // a new version is being designed, the graphs show the last one meanwhile
  busy?: boolean;
}>();

const after = ref(false);
const hovered = ref<number | null>(null);
const pinned = ref<number | null>(null);
const openNote = computed(() => hovered.value ?? pinned.value);

const findings = computed(() => roomFindings(props.view));
const responseFindings = computed(() =>
  findings.value.filter((finding) => finding.chart === "response"),
);
const echoFindings = computed(() =>
  findings.value.filter((finding) => finding.chart === "early"),
);
const areas = computed(() => unchangedAreas(props.view));
const earlySound = computed(() => {
  const value = props.view.earlySound;
  return value && Object.keys(value).length ? value : null;
});
const also = computed(() => alsoFound(props.view));

// tapping anywhere but a finding closes the one tapped open
useEventListener(window, "pointerdown", (event) => {
  if (!(event.target as Element | null)?.closest?.("[data-finding]")) {
    pinned.value = null;
  }
});

function hover(number: number | null) {
  if (number !== null && number !== pinned.value) pinned.value = null;
  hovered.value = number;
}

function closeNotes() {
  pinned.value = null;
  hovered.value = null;
}

function pin(number: number) {
  pinned.value = pinned.value === number ? null : number;
  hovered.value = null;
}
</script>
