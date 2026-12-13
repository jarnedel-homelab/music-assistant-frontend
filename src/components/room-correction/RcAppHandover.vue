<template>
  <CardContent
    class="grid items-center gap-6 px-5 pb-5 max-sm:px-4 max-sm:pb-4"
    :class="{ 'sm:grid-cols-[minmax(0,1fr)_auto]': !IS_MOBILE_UA }"
  >
    <div class="grid justify-items-start gap-4">
      <p class="text-sm text-muted-foreground">
        {{
          IS_MOBILE_UA
            ? $t("room_correction.handover.text_phone")
            : $t("room_correction.handover.text")
        }}
      </p>
      <div class="flex flex-wrap gap-2">
        <RcPhoneHandover
          v-if="IS_MOBILE_UA"
          :player-id="playerId"
          on-this-phone
        />
        <Button
          as="a"
          variant="outline"
          class="no-underline"
          :href="GET_APP_URL"
          target="_blank"
          rel="noopener noreferrer"
        >
          <Download />
          {{ $t("room_correction.handover.get_app") }}
        </Button>
      </div>
      <slot />
    </div>
    <RcPhoneHandover
      v-if="!IS_MOBILE_UA"
      :player-id="playerId"
      class="border max-sm:justify-self-center"
    />
  </CardContent>
  <CardFooter
    class="border-t px-5 py-3 text-sm text-muted-foreground max-sm:px-4 [.border-t]:pt-3"
  >
    <i18n-t
      keypath="room_correction.handover.desktop_app"
      tag="p"
      scope="global"
    >
      <a
        :href="DESKTOP_APP_DOCS_URL"
        target="_blank"
        rel="noopener noreferrer"
        class="text-primary no-underline hover:underline"
      >
        {{ $t("room_correction.handover.desktop_app_link") }}
      </a>
    </i18n-t>
  </CardFooter>
</template>

<script setup lang="ts">
import { Download } from "@lucide/vue";
import { Button } from "@/components/ui/button";
import { CardContent, CardFooter } from "@/components/ui/card";
import { IS_MOBILE_UA } from "@/helpers/device";
import RcPhoneHandover from "./RcPhoneHandover.vue";

defineProps<{ playerId: string }>();

const GET_APP_URL = "https://music-assistant.io/mobile/#official-mobile-apps";
const DESKTOP_APP_DOCS_URL = "https://music-assistant.io/companion-app/";
</script>
