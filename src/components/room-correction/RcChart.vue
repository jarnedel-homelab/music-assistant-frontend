<template>
  <div
    class="group grid gap-1 rounded-md outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
    tabindex="0"
    role="group"
    :aria-label="label"
    :aria-describedby="hintId"
    @keydown="readWithKeys"
    @blur="keyIndex = null"
  >
    <span class="text-[11px] text-muted-foreground" aria-hidden="true">
      {{ unit }}
    </span>
    <div ref="plot" class="relative">
      <ChartContainer
        :config="config"
        class="aspect-auto"
        :style="{ height: `${height}px` }"
        cursor
      >
        <VisXYContainer
          :x-scale="xScale"
          :y-scale="yScale"
          :x-domain="xDomain"
          :y-domain="yDomain"
          :margin="MARGIN"
          :auto-margin="false"
          :duration="reducedMotion === 'reduce' ? 0 : ANIMATION_MS"
          :on-render-complete="() => drawn++"
        >
          <VisPlotband
            v-for="zone in zones"
            :key="zone[0]"
            axis="x"
            :from="zone[0]"
            :to="zone[1]"
            color="var(--muted)"
          />
          <VisAxis
            type="x"
            :tick-values="xTicks"
            :tick-format="formatX"
            :grid-line="false"
            :domain-line="false"
            :tick-line="false"
          />
          <VisAxis
            type="y"
            :tick-values="yTicks"
            :tick-format="formatY"
            :domain-line="false"
            :tick-line="false"
          />
          <VisLine
            :data="points"
            :x="xOf"
            :y="valuesOf"
            :color="colors"
            :line-width="2"
          />
          <VisScatter
            :data="markers"
            :x="(marker: ChartMarker) => marker.x"
            :y="markerY"
            :size="MARKER_PX"
            color="var(--foreground)"
            stroke-color="var(--background)"
            :stroke-width="2"
            :label="(marker: ChartMarker) => String(marker.finding.number)"
            label-position="center"
            label-color="var(--background)"
            cursor="pointer"
            :events="markerEvents"
            :attributes="MARKER_ATTRIBUTES"
          />
          <ChartTooltip />
          <ChartCrosshair
            :data="points"
            :x="xOf"
            :y="valuesOf"
            :color="colors"
            :template="tip"
            v-bind="crosshairOptions"
          />
        </VisXYContainer>
      </ChartContainer>
      <RcFindingNote
        v-if="note"
        :finding="note.marker.finding"
        :title="note.marker.title"
        :text="note.marker.text"
        :left="note.left"
        :y="note.y"
        :plot-bottom="height - MARGIN.bottom"
      />
    </div>
    <p
      :id="hintId"
      class="sr-only text-xs text-muted-foreground group-focus-visible:not-sr-only"
    >
      {{ $t("room_correction.about.keys") }}
    </p>
    <span class="sr-only" aria-live="polite">{{ spoken }}</span>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, useId, useTemplateRef } from "vue";
import { useElementSize, usePreferredReducedMotion } from "@vueuse/core";
import { Scale, Scatter } from "@unovis/ts";
import {
  VisAxis,
  VisLine,
  VisPlotband,
  VisScatter,
  VisXYContainer,
} from "@unovis/vue";
import {
  ChartContainer,
  ChartCrosshair,
  ChartTooltip,
  ChartTooltipContent,
  componentToString,
  type ChartConfig,
} from "@/components/ui/chart";
import { channelColor, type RoomFinding } from "@/helpers/about_room";
import { speakerName } from "@/helpers/room_correction_measuring";
import RcFindingNote from "./RcFindingNote.vue";

export interface ChartPoint {
  x: number;
  // per speaker
  values: Record<string, number>;
}

export interface ChartMarker {
  finding: RoomFinding;
  x: number;
  // the curve's value the marker sits above
  y: number;
  title: string;
  text: string;
}

const MARGIN = { left: 38, right: 18, top: 16, bottom: 26 };
const ANIMATION_MS = 450;
const MARKER_PX = 20;
const MARKER_ABOVE_PX = 16;
// the arrow keys cross the graph in about this many steps
const KEY_STEPS = 40;
// the page closes an open note on a tap outside every [data-finding] element, so the markers carry it too
const MARKER_ATTRIBUTES = {
  [Scatter.selectors.point]: { "data-finding": "" },
};

const props = defineProps<{
  label: string;
  unit: string;
  height: number;
  log?: boolean;
  channels: string[];
  points: ChartPoint[];
  xDomain: [number, number];
  yDomain: [number, number];
  xTicks: number[];
  yTicks: number[];
  formatX: (x: number) => string;
  formatY: (y: number) => string;
  tipLabel: (x: number) => string;
  tipValue: (value: number) => string;
  zones?: [number, number][];
  markers: ChartMarker[];
  openNote: number | null;
}>();
const emit = defineEmits<{
  hover: [number | null];
  pin: [number];
  // the pointer reads values off the graph
  read: [];
}>();

const hintId = useId();
const reducedMotion = usePreferredReducedMotion();
// the chart sets the ranges of these scales, which places the notes
const xScale = props.log ? Scale.scaleLog() : Scale.scaleLinear();
const yScale = Scale.scaleLinear();
const { width } = useElementSize(useTemplateRef("plot"));
// counts the chart's renders, as each can move the ranges
const drawn = ref(0);

const config = computed<ChartConfig>(() =>
  Object.fromEntries(
    props.channels.map((channel) => {
      const name = speakerName(channel);
      return [
        channel,
        {
          label: name.charAt(0).toUpperCase() + name.slice(1),
          color: channelColor(channel),
        },
      ];
    }),
  ),
);
const colors = computed(() => props.channels.map(channelColor));
const xOf = (point: ChartPoint) => point.x;
const valuesOf = computed(() =>
  props.channels.map((channel) => (point: ChartPoint) => point.values[channel]),
);

function markerY(marker: ChartMarker) {
  const [low, high] = props.yDomain;
  const perPx = (high - low) / (props.height - MARGIN.top - MARGIN.bottom);
  return Math.min(
    high - (MARKER_PX / 2) * perPx,
    marker.y + MARKER_ABOVE_PX * perPx,
  );
}

const markerEvents = {
  [Scatter.selectors.point]: {
    mouseover: (marker: ChartMarker) => emit("hover", marker.finding.number),
    mouseout: () => emit("hover", null),
    click: (marker: ChartMarker) => emit("pin", marker.finding.number),
  },
};

const note = computed(() => {
  void drawn.value;
  const marker = props.markers.find(
    (item) => item.finding.number === props.openNote,
  );
  if (!marker || !width.value) return null;
  return {
    marker,
    left: ((MARGIN.left + xScale(marker.x)) / width.value) * 100,
    y: MARGIN.top + yScale(markerY(marker)),
  };
});

const tipHtml = componentToString(
  () => config.value,
  ChartTooltipContent,
  () => ({
    labelFormatter: (x: number | Date) => props.tipLabel(Number(x)),
    class: "min-w-44",
  }),
);

function tipRow(point: ChartPoint) {
  return {
    x: point.x,
    ...Object.fromEntries(
      props.channels.map((channel) => [
        channel,
        props.tipValue(point.values[channel]),
      ]),
    ),
  };
}

function tip(point: ChartPoint | undefined, x: number | Date) {
  return point ? (tipHtml?.(tipRow(point), x) ?? "") : "";
}

function pointerRead(
  x: number | Date | undefined,
  _point: ChartPoint | undefined,
  _index: number | undefined,
  event: MouseEvent | WheelEvent | undefined,
) {
  const onMarker = (event?.target as Element | null)?.closest?.(
    "[data-finding]",
  );
  if (x !== undefined && !onMarker) emit("read");
}

// the point the arrow keys read, which the pointer reads by hovering
const keyIndex = ref<number | null>(null);
const keyPoint = computed(() =>
  keyIndex.value === null ? undefined : props.points[keyIndex.value],
);
// the crosshair takes its options by these names only, not in kebab case
const crosshairOptions = computed(() => ({
  forceShowAt: keyPoint.value?.x,
  onCrosshairMove: pointerRead,
}));
const spoken = computed(() => {
  const point = keyPoint.value;
  if (!point) return "";
  const row = tipRow(point) as Record<string, string | number>;
  const values = props.channels.map(
    (channel) => `${config.value[channel].label} ${row[channel]}`,
  );
  return `${props.tipLabel(point.x)}: ${values.join(", ")}`;
});

function readWithKeys(event: KeyboardEvent) {
  const direction =
    event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
  if (!direction || !props.points.length) return;
  event.preventDefault();
  const last = props.points.length - 1;
  const step = Math.max(1, Math.round(props.points.length / KEY_STEPS));
  const from = keyIndex.value ?? (direction > 0 ? -step : last + step);
  keyIndex.value = Math.min(last, Math.max(0, from + direction * step));
  emit("read");
}
</script>
