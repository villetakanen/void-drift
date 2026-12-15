<script lang="ts">
import { loadCanvasFonts } from "@void-drift/design-system/canvas/load-fonts";
import RingSlider from "@void-drift/design-system/RingSlider.svelte";
import SegmentedControl from "@void-drift/design-system/SegmentedControl.svelte";
import ToolButton from "@void-drift/design-system/ToolButton.svelte";
import ToolToggle from "@void-drift/design-system/ToolToggle.svelte";
import { PARTS, type PartId } from "@void-drift/mode-a";
import { onMount } from "svelte";
import {
  activeGroups,
  allowedParts,
  changeSlotType,
  defaultCorvetteSlots,
  drawCorvetteSlots,
  fittedMass,
  type GroupKey,
  physicalMounts,
  type SlotType,
} from "./corvette-slots";

const instanceId = $props.id();
let configuration = $state(defaultCorvetteSlots());
let selected = $state<GroupKey>("forward");
let guides = $state(true);
let contents = $state("Fitted");
let fontsLoaded = $state(false);
let canvas: HTMLCanvasElement;
let size = $state({ width: 0, height: 0, dpr: 1 });
let dragging: number | null = null;
let copyStatus = $state("");
let fallbackJson = $state("");
let copiedJson = $state("");
let copyRequest = 0;
const groups = $derived(activeGroups(configuration));
const mounts = $derived(physicalMounts(configuration));
const group = $derived(configuration[selected]);
const choices = $derived(allowedParts(group.type));
const json = $derived(
  JSON.stringify(
    {
      study: "Advanced Corvette Mk.1",
      step: "02.9 / Slot configurator",
      convention:
        "Hull units from pivot; x forward, pair y outboard; port is negative y. Hidden groups are retained.",
      configuration,
      fittedMass: fittedMass(configuration),
      physicalMounts: mounts,
    },
    null,
    2,
  ),
);
const labels: Record<GroupKey, string> = {
  forward: "Forward",
  aft: "Aft",
  third: "Third",
  centre: "Centre",
};
const types: Record<string, SlotType> = {
  Equipment: "equipment",
  Universal: "universal",
  Support: "support",
};
const typeLabel = (type: SlotType) => type[0].toUpperCase() + type.slice(1);
const partLabel = (part: PartId | null) => (part ? PARTS[part].name : "Empty");
const partOptions = $derived(["Empty", ...choices.map(partLabel)]);
const scale = () => Math.min(size.width / 100, size.height / 120);
const origin = () => ({ x: size.width / 2, y: size.height / 2 + scale() * 5 });

onMount(() => {
  const observer = new ResizeObserver(([entry]) => {
    size = {
      width: entry.contentRect.width,
      height: entry.contentRect.height,
      dpr: window.devicePixelRatio || 1,
    };
  });
  observer.observe(canvas);
  void loadCanvasFonts().then(() => (fontsLoaded = true));
  return () => observer.disconnect();
});

$effect(() => {
  const { width, height, dpr } = size;
  const state = configuration;
  const active = selected;
  const show = guides;
  const empty = contents === "Empty";
  fontsLoaded;
  if (!canvas || !width || !height) return;
  // Read the nested state so changes to any fitting or position redraw the scene.
  physicalMounts(state);
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const s = scale();
  const o = origin();
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, width, height);
  ctx.translate(o.x, o.y);
  ctx.scale(s, s);
  ctx.rotate(-Math.PI / 2);
  drawCorvetteSlots(ctx, state, show, active, empty);
});

function changeTotal(value: string) {
  configuration.total = Number(value) as 8 | 9 | 10;
  if (!activeGroups(configuration).includes(selected)) selected = "forward";
}
function changeGroup(value: string) {
  const key = groups.find((item) => labels[item] === value);
  if (key) selected = key;
}
function setType(value: string) {
  configuration = changeSlotType(configuration, selected, types[value]);
}
function setPart(side: "port" | "starboard" | "part", value: string) {
  const part = choices.find((id) => PARTS[id].name === value) ?? null;
  if (selected === "centre" && side === "part")
    configuration.centre.part = part;
  else if (selected !== "centre" && side !== "part")
    configuration[selected][side] = part;
}
function point(event: PointerEvent) {
  const rect = canvas.getBoundingClientRect();
  const o = origin();
  const s = scale();
  return {
    x: (o.y - (event.clientY - rect.top)) / s,
    y: (event.clientX - rect.left - o.x) / s,
  };
}
function start(event: PointerEvent) {
  const p = point(event);
  const hit = [...mounts]
    .reverse()
    .find(
      (mount) =>
        Math.abs(p.x - mount.x) <= mount.width / 2 &&
        Math.abs(p.y - mount.y) <= mount.height / 2,
    );
  if (!hit) return;
  event.preventDefault();
  selected = hit.label as GroupKey;
  dragging = event.pointerId;
  canvas.setPointerCapture(event.pointerId);
}
function move(event: PointerEvent) {
  if (dragging !== event.pointerId) return;
  const p = point(event);
  const clamp = (n: number, min: number, max: number) =>
    Math.max(min, Math.min(max, Math.round(n * 2) / 2));
  configuration[selected].x = clamp(p.x, -45, 45);
  if (selected !== "centre")
    configuration[selected].y = clamp(Math.abs(p.y), 0, 35);
}
function stop(event: PointerEvent) {
  if (dragging === event.pointerId) dragging = null;
}
async function copyConfiguration() {
  const snapshot = json;
  const request = ++copyRequest;
  fallbackJson = "";
  copiedJson = "";
  try {
    await navigator.clipboard.writeText(snapshot);
    if (request !== copyRequest) return;
    copiedJson = snapshot;
    copyStatus = "Configuration copied.";
  } catch {
    if (request !== copyRequest) return;
    fallbackJson = snapshot;
    copyStatus = "Copy failed. Select and copy the JSON below.";
  }
}
function reset() {
  copyRequest++;
  configuration = defaultCorvetteSlots();
  selected = "forward";
  guides = true;
  contents = "Fitted";
  fallbackJson = "";
  copiedJson = "";
  copyStatus = "Configuration reset.";
}
</script>

<div class="study" id="corvette-slots">
  <div class="toolbar">
    <ToolButton label="Reset slot configuration" onActivate={reset}
      >Reset</ToolButton
    >
    <ToolButton label="Copy configuration JSON" onActivate={copyConfiguration}
      >Copy configuration JSON</ToolButton
    >
    <span
      >Drag a slot to move its group; use the controls for precise edits.</span
    >
    <span role="status"
      >{copiedJson && copiedJson !== json
        ? "Configuration changed since copying."
        : copyStatus}</span
    >
  </div>
  {#if fallbackJson}
    <div class="fallback">
      <label for={`${instanceId}-json`}
        >Copy configuration JSON manually{fallbackJson !== json
          ? " (snapshot at copy attempt)"
          : ""}</label
      >
      <textarea
        id={`${instanceId}-json`}
        readonly
        value={fallbackJson}
      ></textarea>
      <ToolButton
        label="Close JSON fallback"
        onActivate={() => (fallbackJson = "")}
        >Close</ToolButton
      >
    </div>
  {/if}
  <div class="workspace">
    <div class="diagram">
      <div class="stage-toggle">
        <ToolToggle
          label="Guides"
          pressed={guides}
          onToggle={(value) => (guides = value)}
        />
        <SegmentedControl
          label="Contents"
          options={["Empty", "Fitted"]}
          bind:value={contents}
        />
      </div>
      <canvas
        bind:this={canvas}
        aria-label="Bow-up Corvette; drag a slot to move its group"
        onpointerdown={start}
        onpointermove={move}
        onpointerup={stop}
        onpointercancel={stop}
        onlostpointercapture={stop}
      ></canvas>
      <p>
        Bow up · {guides ? "slots shown" : "guides hidden"} · x forward, y
        outboard · 1 unit = 1 hull unit
      </p>
    </div>
    <div class="controls">
      <h4>Slot layout</h4>
      <span class="caption"
        >Total physical slots, including four fixed engines</span
      >
      <SegmentedControl
        label="Total physical slots"
        options={["8", "9", "10"]}
        bind:value={() => String(configuration.total), changeTotal}
        stretch
      />
      <span class="caption">Group to adjust</span>
      <SegmentedControl
        label="Group to adjust"
        options={groups.map((key) => labels[key])}
        bind:value={() => labels[selected], changeGroup}
        stretch
      />
      <h4>
        {labels[selected]} {selected === "centre" ? "mount" : "pair"} ·
        {mounts
          .map((mount, index) =>
            mount.label === selected
              ? String(index + 5).padStart(2, "0")
              : null,
          )
          .filter(Boolean)
          .join(" / ")}
      </h4>
      <p>
        Port / starboard follow the numbered slots; mirrored positions have
        independent fittings.
      </p>
      <RingSlider
        label="x · forward from pivot"
        unit="u"
        digits={1}
        min={-45}
        max={45}
        step={0.5}
        bind:value={configuration[selected].x}
      />
      {#if selected !== "centre"}
        <RingSlider
          label="y · distance outboard"
          unit="u"
          digits={1}
          min={0}
          max={35}
          step={0.5}
          bind:value={configuration[selected].y}
        />
      {:else}
        <p>Centre y is fixed at 0.</p>
      {/if}
    </div>
    <div class="readouts">
      <h4>Configuration</h4>
      <dl>
        <dt>Fitted mass</dt>
        <dd>{fittedMass(configuration).toFixed(1)}</dd>
        <dt>Physical slots</dt>
        <dd>{4 + mounts.length} / {configuration.total}</dd>
        <dt>Fixed engine slots</dt>
        <dd>4</dd>
        <dt>Editable slots</dt>
        <dd>{mounts.length}</dd>
        <dt>Fitted editable slots</dt>
        <dd>{mounts.filter((mount) => mount.part).length}</dd>
        <dt>Empty editable slots</dt>
        <dd>{mounts.filter((mount) => !mount.part).length}</dd>
      </dl>
      <p>
        Hidden groups retain their settings but do not count toward mass or
        slots.
      </p>
      <span class="caption">Slot type</span>
      <SegmentedControl
        label="Slot type"
        options={Object.keys(types)}
        bind:value={() => typeLabel(group.type), setType}
        stretch
      />
      <p>Incompatible fittings are cleared when the type changes.</p>
      <span class="caption">Fitting layer</span>
      <SegmentedControl
        label="Fitting layer"
        options={["Above hull", "Below hull"]}
        bind:value={
          () => (group.layer === "above" ? "Above hull" : "Below hull"),
          (value) =>
  (configuration[selected].layer = value === "Above hull" ? "above" : "below")
        }
        stretch
      />
      {#if selected === "centre"}
        <span class="caption">Centre fitting</span>
        <SegmentedControl
          label="Centre fitting"
          options={partOptions}
          bind:value={
            () => partLabel(configuration.centre.part),
            (value) => setPart("part", value)
          }
          wrap
          stretch
        />
      {:else}
        <span class="caption">Port fitting</span>
        <SegmentedControl
          label="Port fitting"
          options={partOptions}
          bind:value={
            () =>
              partLabel(
                configuration[selected === "centre" ? "forward" : selected]
                  .port,
              ),
            (value) => setPart("port", value)
          }
          wrap
          stretch
        />
        <span class="caption">Starboard fitting</span>
        <SegmentedControl
          label="Starboard fitting"
          options={partOptions}
          bind:value={
            () =>
              partLabel(
                configuration[selected === "centre" ? "forward" : selected]
                  .starboard,
              ),
            (value) => setPart("starboard", value)
          }
          wrap
          stretch
        />
      {/if}
    </div>
  </div>
</div>

<style>
.study {
  position: relative;
  box-sizing: border-box;
  width: 100%;
  height: 100%;
  display: flex;
  flex-direction: column;
  background: var(--color-elev-1);
}
.toolbar {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: var(--spacing-sm);
  padding: var(--spacing-sm);
  border: var(--flight-border);
  font: var(--font-size-caption) var(--font-family-ui);
}
.workspace {
  display: grid;
  grid-template-columns: minmax(0, 2fr) minmax(0, 1fr) minmax(0, 1fr);
  gap: var(--spacing-md);
  flex: 1;
  min-height: 0;
  padding: var(--spacing-sm);
}
.diagram {
  position: relative;
  display: flex;
  flex-direction: column;
  min-width: 0;
  min-height: 0;
  background: var(--color-void);
  border: var(--flight-border);
}
.stage-toggle {
  position: absolute;
  top: var(--spacing-sm);
  left: var(--spacing-sm);
  z-index: 1;
  display: flex;
  gap: var(--spacing-sm);
}
canvas {
  display: block;
  width: 100%;
  flex: 1;
  min-height: 0;
  touch-action: none;
  cursor: crosshair;
}
h4,
p,
dl {
  margin: 0;
}
.controls,
.readouts {
  min-width: 0;
  min-height: 0;
  overflow: auto;
  padding-top: var(--spacing-sm);
}
.controls,
.readouts {
  display: grid;
  grid-auto-rows: max-content;
  align-content: start;
  gap: var(--spacing-xs);
}
.caption,
p {
  color: var(--color-text-muted);
  font: var(--font-size-caption) var(--font-family-ui);
}
.diagram p {
  text-align: center;
  margin: var(--spacing-xs);
}
dl {
  display: grid;
  grid-template-columns: 1fr auto;
  gap: var(--spacing-xs) var(--spacing-sm);
  padding: var(--spacing-xs) 0;
  font: var(--font-size-caption) var(--font-family-ui);
}
dt {
  color: var(--color-text-muted);
}
dd {
  margin: 0;
  font-variant-numeric: tabular-nums;
}
.fallback {
  position: absolute;
  z-index: 2;
  inset: var(--spacing-md);
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: var(--spacing-sm);
  padding: var(--spacing-md);
  background: var(--color-elev-1);
  border: var(--flight-border);
  font: var(--font-size-caption) var(--font-family-ui);
}
.fallback textarea {
  box-sizing: border-box;
  width: 100%;
  flex: 1;
  min-height: 0;
  resize: none;
}
</style>
