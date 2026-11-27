<template>
  <!-- z-index 996 keeps the banner below the player bar popouts (998) and their backdrops (997) -->
  <div
    v-if="shown"
    ref="banner"
    class="pointer-events-none fixed right-(--device-inset-right) bottom-(--bottom-bars-height) z-996 px-4 pb-4 max-sm:left-(--device-inset-left)"
  >
    <Alert
      role="status"
      class="pointer-events-auto flex max-w-md items-center gap-3 py-3 pr-3 pl-4 shadow-lg max-sm:max-w-none max-sm:flex-wrap [&>svg]:translate-y-0"
      data-testid="room-correction-banner"
    >
      <Armchair class="size-5 shrink-0" />
      <div class="min-w-0 flex-1">
        <AlertTitle>{{ $t("room_correction.minimized.title") }}</AlertTitle>
        <AlertDescription aria-live="polite">
          {{ line }}
        </AlertDescription>
        <ButtonGroup
          v-if="session?.selected && correctionOn !== null"
          class="mt-2"
          :aria-label="$t('room_correction.result.listen.switch')"
        >
          <Button
            v-for="on in [false, true]"
            :key="String(on)"
            type="button"
            size="sm"
            :variant="correctionOn === on ? 'default' : 'outline'"
            :aria-pressed="correctionOn === on"
            @click="setMinimizedCorrection(on)"
          >
            {{ $t(on ? "on" : "off") }}
          </Button>
        </ButtonGroup>
      </div>
      <Button size="sm" class="shrink-0 max-sm:w-full" @click="back">
        {{ $t("room_correction.minimized.back") }}
      </Button>
    </Alert>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watchEffect } from "vue";
import { useRoute, useRouter } from "vue-router";
import { useElementSize } from "@vueuse/core";
import { Armchair } from "@lucide/vue";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { ButtonGroup } from "@/components/ui/button-group";
import {
  minimizedSession as session,
  restoreSession,
  setMinimizedCorrection,
} from "@/composables/room-correction/useMinimizedSession";
import { $t } from "@/plugins/i18n";

const ADJUST_ROUTE = "adjustplayersound";
const HEIGHT_PROPERTY = "--bottom-banner-height";
const MARKER_ATTRIBUTE = "data-bottom-banner";

const route = useRoute();
const router = useRouter();
const banner = ref<HTMLElement>();
const { height } = useElementSize(banner, undefined, { box: "border-box" });

const shown = computed(() => !!session.value && route.name !== ADJUST_ROUTE);
const correctionOn = computed(() => {
  const preview = session.value?.preview ?? null;
  if (preview === null || preview === "unknown") return null;
  return preview !== "off";
});
const line = computed(() => {
  const preview = session.value?.preview ?? null;
  if (session.value?.switching) {
    return $t("room_correction.result.listen.switching");
  }
  if (correctionOn.value) return $t("room_correction.minimized.on");
  if (preview === "unknown") {
    return $t("room_correction.result.listen.preview_blind");
  }
  return preview === "off"
    ? $t("room_correction.result.listen.preview_off")
    : $t("room_correction.minimized.idle");
});

// the page and the selection bar read this marker and height to stay clear of the banner
watchEffect(() => {
  if (!shown.value) {
    clearMarker();
    return;
  }
  document.documentElement.style.setProperty(
    HEIGHT_PROPERTY,
    `${Math.ceil(height.value)}px`,
  );
  document.documentElement.setAttribute(MARKER_ATTRIBUTE, "");
});

onBeforeUnmount(clearMarker);

function clearMarker() {
  document.documentElement.style.removeProperty(HEIGHT_PROPERTY);
  document.documentElement.removeAttribute(MARKER_ATTRIBUTE);
}

function back() {
  const restored = restoreSession();
  if (!restored) return;
  void router.push({
    name: ADJUST_ROUTE,
    params: { playerId: restored.playerId },
    query: restored.joined
      ? { session: restored.sessionId }
      : {
          resume: restored.sessionId,
          ...(restored.profileId ? { edit: restored.profileId } : {}),
        },
  });
}
</script>
