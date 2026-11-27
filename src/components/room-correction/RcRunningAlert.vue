<template>
  <Alert variant="info">
    <MonitorSmartphone />
    <AlertDescription>
      {{ $t("room_correction.running.text") }}
      <Button variant="secondary" size="sm" @click="emit('open', sessionId)">
        {{ $t("room_correction.running.open") }}
      </Button>
    </AlertDescription>
  </Alert>
</template>

<script setup lang="ts">
import { MonitorSmartphone } from "@lucide/vue";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";

defineProps<{ sessionId: string }>();
const emit = defineEmits<{ open: [sessionId: string] }>();
</script>
