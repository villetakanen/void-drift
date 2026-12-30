<script lang="ts">
import RingSlider from "@void-drift/design-system/RingSlider.svelte";
import SegmentedControl from "@void-drift/design-system/SegmentedControl.svelte";
import ToolButton from "@void-drift/design-system/ToolButton.svelte";
import ToolToggle from "@void-drift/design-system/ToolToggle.svelte";
import { ENGINE_ART, PARTS } from "@void-drift/mode-a";
import medium from "./pivot-medium.svg.txt?raw";
import {
  CORVETTE_DEFAULT,
  CORVETTE_DEFAULT_ENGINE_LAYERS,
  estimate,
  FIGHTER_REFERENCE,
  type Pair,
} from "./propulsion";

const instanceId = $props.id();
const markerId = `${instanceId}-arrow`;
const pivot = 9.9125;
const faces = ENGINE_ART.ion[3];
const counts = ["1", "2", "3"];
const choices = [
  "Engine 1",
  "Engine 2",
  "Stabilizer 1",
  "Stabilizer 2",
  "Stabilizer 3",
];
const clone = (pairs: readonly Pair[]) => pairs.map((pair) => ({ ...pair }));
let engines = $state(clone(CORVETTE_DEFAULT.sidePairs));
let stabilizers = $state(clone(CORVETTE_DEFAULT.stabilizerPairs));
let mass = $state(CORVETTE_DEFAULT.bareMass);
let count = $state(String(CORVETTE_DEFAULT.stabilizerPairs.length));
let selected = $state("Engine 1");
let guides = $state(true);
let engineLayers = $state<string[]>([...CORVETTE_DEFAULT_ENGINE_LAYERS]);
let copyStatus = $state("");
let fallbackJson = $state("");
let svg: SVGSVGElement;
let dragging: { kind: "engine" | "stabilizer"; index: number } | null = null;
const activeStabilizers = $derived(stabilizers.slice(0, Number(count)));
const layout = $derived({
  ...CORVETTE_DEFAULT,
  bareMass: mass,
  sidePairs: engines,
  stabilizerPairs: activeStabilizers,
});
const result = $derived(estimate(layout));
const fighter = estimate(FIGHTER_REFERENCE);
const isEngine = $derived(selected.startsWith("Engine"));
const index = $derived(Number(selected.at(-1)) - 1);
const pair = $derived(isEngine ? engines[index] : stabilizers[index]);
const referencePair = $derived(
  isEngine
    ? FIGHTER_REFERENCE.sidePairs[index]
    : FIGHTER_REFERENCE.stabilizerPairs[index],
);
const stabSide = $derived(
  -Math.sign(result.stabilizerLevers.reduce((a, b) => a + b, 0)),
);
const fmt = (n: number | undefined, digits = 1) =>
  n === undefined ? "—" : n.toFixed(digits);
const rad = (angle: number) => (angle * Math.PI) / 180;
async function copyConfiguration() {
  const json = JSON.stringify(
    {
      study: "Advanced Corvette Mk.1",
      step: "02.6 / Finding the propulsion layout",
      hull: "02.2 B, option 2 / Medium",
      pivot: { cadX: 0, cadY: pivot },
      convention: {
        position:
          "Hull units from pivot: x forward, y distance outboard; each pair is mirrored.",
        angle:
          "Degrees: engine thrust from forward, stabilizer thrust from aft, toward the left-input lateral direction.",
        scale: "1 CAD unit = 1 hull unit; bow up.",
      },
      bareMass: mass,
      lightIonEnginePairs: engines.map((engine, i) => ({
        ...engine,
        layer: engineLayers[i],
      })),
      activeStabilizerPairCount: Number(count),
      activeStabilizerPairs: activeStabilizers.map((stab) => ({ ...stab })),
      initialReadouts: result,
    },
    null,
    2,
  );
  fallbackJson = "";
  try {
    await navigator.clipboard.writeText(json);
    copyStatus = "Configuration copied.";
  } catch {
    fallbackJson = json;
    copyStatus = "Copy failed. Select and copy the JSON below.";
  }
}
function reset() {
  engines = clone(CORVETTE_DEFAULT.sidePairs);
  stabilizers = clone(CORVETTE_DEFAULT.stabilizerPairs);
  mass = CORVETTE_DEFAULT.bareMass;
  count = String(CORVETTE_DEFAULT.stabilizerPairs.length);
  selected = "Engine 1";
  guides = true;
  engineLayers = [...CORVETTE_DEFAULT_ENGINE_LAYERS];
}
function changeCount(value: string) {
  count = value;
  if (!isEngine && index >= Number(value)) selected = `Stabilizer ${value}`;
}
function start(event: PointerEvent, kind: "engine" | "stabilizer", i: number) {
  event.preventDefault();
  selected = `${kind === "engine" ? "Engine" : "Stabilizer"} ${i + 1}`;
  dragging = { kind, index: i };
  svg.setPointerCapture(event.pointerId);
}
function move(event: PointerEvent) {
  if (!dragging) return;
  const matrix = svg.getScreenCTM();
  if (!matrix) return;
  const point = new DOMPoint(event.clientX, event.clientY).matrixTransform(
    matrix.inverse(),
  );
  const target =
    dragging.kind === "engine"
      ? engines[dragging.index]
      : stabilizers[dragging.index];
  const clamp = (n: number, min: number, max: number) =>
    Math.max(min, Math.min(max, Math.round(n * 2) / 2));
  target.x = clamp(
    pivot - point.y,
    dragging.kind === "engine" ? -35 : 0,
    dragging.kind === "engine" ? 30 : 48,
  );
  target.y = clamp(Math.abs(point.x), 0, dragging.kind === "engine" ? 30 : 16);
}
</script>

<div class="study" id="propulsion-layout">
  <div class="toolbar">
    <ToolButton label="Reset propulsion layout" onActivate={reset}
      >Reset</ToolButton
    >
    <ToolButton label="Copy configuration" onActivate={copyConfiguration}
      >Copy configuration</ToolButton
    >
    <span class="hint"
      >Drag a mount or select a pair to tune it. Bright arrows show a left
      input.</span
    >
    <span role="status">{copyStatus}</span>
  </div>
  {#if fallbackJson}
    <div class="fallback">
      <label for={`${instanceId}-json`}>Copy configuration JSON manually</label>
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
      </div>
      <svg
        bind:this={svg}
        viewBox="-49 -43 98 110"
        xmlns="http://www.w3.org/2000/svg"
        xmlns:xlink="http://www.w3.org/1999/xlink"
        role="img"
        aria-label="Bow-up Corvette. Drag an engine or stabilizer to move its mirrored pair."
        onpointermove={move}
        onpointerup={() => (dragging = null)}
        onpointercancel={() => (dragging = null)}
      >
        <defs>
          <marker
            id={markerId}
            viewBox="0 0 6 6"
            refX="5"
            refY="3"
            markerWidth="4"
            markerHeight="4"
            orient="auto"
          >
            <path d="M0 0 L6 3 L0 6 Z" fill="context-stroke" />
          </marker>
        </defs>
        {#snippet engineArt(layer: string)}
          {#each engines as engine, i}
            {#if engineLayers[i] === layer}
              {#each [-1, 1] as side}
                <g
                  transform="translate({side * engine.y} {pivot -
                    engine.x}) rotate({-90 -
                    side * engine.angle}) translate({PARTS.ion.mount} 0)"
                >
                  {#each faces as face}
                    <polygon
                      points={face.points.map((p) => p.join(",")).join(" ")}
                      fill={face.color}
                    />
                  {/each}
                </g>
              {/each}
            {/if}
          {/each}
        {/snippet}
        {@render engineArt("Below hull")}
        {@html medium}
        {@render engineArt("Above hull")}
        {#each activeStabilizers as stab, i}
          {#each [-1, 1] as side}
            <!-- Same local slit geometry and mirrored rotation as drawStabilizerSlits. -->
            <g
              transform="translate({side * stab.y} {pivot -
                stab.x}) rotate(-90) rotate({(Math.atan2(
                -side * Math.sin(rad(stab.angle)),
                -Math.cos(rad(stab.angle)),
              ) *
                180) /
                Math.PI})"
            >
              <path
                d="M -0.78 -2.08 L 0.65 -1.69 L 0.65 1.69 L -0.78 2.08 Z"
                fill="#080b13"
              />
              <rect
                x="-0.2925"
                y="-1.43"
                width="0.585"
                height="2.86"
                fill="#303d4c"
              />
              <path
                d="M 0.4225 -1.625 V 1.625"
                stroke="#718594"
                stroke-width="0.1625"
              />
              <path
                d="M -0.455 -1.495 V 1.495"
                stroke="#69cfff"
                stroke-width="0.2925"
              />
            </g>
          {/each}
        {/each}
        {#if guides}
          {#each engines as engine}
            {#each [-1, 1] as side}
              {@const dx = -side * Math.sin(rad(engine.angle))}
              {@const dy = -Math.cos(rad(engine.angle))}
              <path
                class:active={side === -1}
                class="axis"
                d="M {side * engine.y - dx * 25} {pivot -
                  engine.x -
                  dy * 25} l {dx * 50} {dy * 50}"
              />
              <path
                class:active={side === -1}
                class="arrow"
                d="M {side * engine.y} {pivot - engine.x} l {dx * 13} {dy * 13}"
                marker-end={`url(#${markerId})`}
              />
            {/each}
          {/each}
          {#each activeStabilizers as stab}
            {#each [-1, 1] as side}
              {@const dx = -side * Math.sin(rad(stab.angle))}
              {@const dy = Math.cos(rad(stab.angle))}
              <path
                class:active={side === stabSide}
                class="axis"
                d="M {side * stab.y - dx * 25} {pivot -
                  stab.x -
                  dy * 25} l {dx * 50} {dy * 50}"
              />
              <path
                class:active={side === stabSide}
                class="arrow"
                d="M {side * stab.y} {pivot - stab.x} l {dx * 11} {dy * 11}"
                marker-end={`url(#${markerId})`}
              />
            {/each}
          {/each}
        {/if}
        {#if guides}
          <circle class="pivot-halo" cx="0" cy={pivot} r="2" />
          <circle class="pivot" cx="0" cy={pivot} r="0.9" />
        {/if}
        {#each engines as engine, i}
          {#each [-1, 1] as side}
            <circle
              aria-hidden="true"
              class="handle"
              class:hidden={!guides}
              class:selected={selected === `Engine ${i + 1}`}
              cx={side * engine.y}
              cy={pivot - engine.x}
              r="2.5"
              onpointerdown={(event) => start(event, "engine", i)}
            />
          {/each}
        {/each}
        {#each activeStabilizers as stab, i}
          {#each [-1, 1] as side}
            <circle
              aria-hidden="true"
              class="handle"
              class:hidden={!guides}
              class:selected={selected === `Stabilizer ${i + 1}`}
              cx={side * stab.y}
              cy={pivot - stab.x}
              r="2.5"
              onpointerdown={(event) => start(event, "stabilizer", i)}
            />
          {/each}
        {/each}
      </svg>
      <p>Bow up · pivot CAD (0, 9.9125) · 1 CAD unit = 1 hull unit</p>
    </div>
    <div class="controls">
      <SegmentedControl
        label="Stabilizer pairs"
        options={counts}
        bind:value={() => count, changeCount}
      />
      <span class="caption">Stabilizer pairs: {count}</span>
      <SegmentedControl
        label="Pair to adjust"
        options={choices.slice(0, 2 + Number(count))}
        bind:value={selected}
        wrap
        stretch
      />
      <h4>{selected}</h4>
      {#if isEngine}
        <SegmentedControl
          label="Engine layer"
          options={["Above hull", "Below hull"]}
          bind:value={engineLayers[index]}
          stretch
        />
      {/if}
      <RingSlider
        label="x · forward from pivot"
        unit="u"
        digits={1}
        min={isEngine ? -35 : 0}
        max={isEngine ? 30 : 48}
        step={0.5}
        bind:value={pair.x}
      />
      <RingSlider
        label="y · distance outboard"
        unit="u"
        digits={1}
        min={0}
        max={isEngine ? 30 : 16}
        step={0.5}
        bind:value={pair.y}
      />
      <RingSlider
        label={isEngine ? "Angle from forward" : "Angle from aft"}
        unit="°"
        min={0}
        max={150}
        step={1}
        bind:value={pair.angle}
      />
      <RingSlider
        label="Bare hull mass"
        min={50}
        max={250}
        step={1}
        bind:value={mass}
      />
      <p>
        Fighter pair:
        {referencePair
          ? `x ${fmt(referencePair.x)}, y ${fmt(referencePair.y)}, ${fmt(referencePair.angle)}°`
          : "—"}
      </p>
    </div>
    <div class="readouts">
      <h4>Initial response</h4>
      <table>
        <thead>
          <tr>
            <th>Left input</th>
            <th>Corvette</th>
            <th>Fighter<br>Mk.2</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <th>Forward force</th>
            <td>{fmt(result.forwardForce)}</td>
            <td>{fmt(fighter.forwardForce)}</td>
          </tr>
          <tr>
            <th>Lateral force</th>
            <td>{fmt(result.lateralForce)}</td>
            <td>{fmt(fighter.lateralForce)}</td>
          </tr>
          <tr>
            <th>Forward accel · u/s²</th>
            <td>{fmt(result.forwardAcceleration)}</td>
            <td>{fmt(fighter.forwardAcceleration)}</td>
          </tr>
          <tr>
            <th>Lateral accel · u/s²</th>
            <td>{fmt(result.lateralAcceleration)}</td>
            <td>{fmt(fighter.lateralAcceleration)}</td>
          </tr>
          <tr>
            <th>Turn · °/s² assisted</th>
            <td>{fmt(result.angularAcceleration)}</td>
            <td>{fmt(fighter.angularAcceleration)}</td>
          </tr>
          <tr>
            <th>Turn · °/s² unassisted</th>
            <td>{fmt(result.angularAccelerationWithoutStabilizers)}</td>
            <td>{fmt(fighter.angularAccelerationWithoutStabilizers)}</td>
          </tr>
          {#each [0, 1] as i}
            <tr>
              <th>Engine {i + 1} lever · u</th>
              <td>{fmt(result.sideLevers[i])}</td>
              <td>{fmt(fighter.sideLevers[i])}</td>
            </tr>
          {/each}
          {#each [0, 1, 2] as i}
            <tr>
              <th>Stabilizer {i + 1} lever · u</th>
              <td>{fmt(result.stabilizerLevers[i])}</td>
              <td>{fmt(fighter.stabilizerLevers[i])}</td>
            </tr>
          {/each}
          <tr>
            <th>Bare mass</th>
            <td>{fmt(mass)}</td>
            <td>{fmt(FIGHTER_REFERENCE.bareMass)}</td>
          </tr>
          <tr>
            <th>Fitted mass</th>
            <td>{fmt(result.mass)}</td>
            <td>{fmt(fighter.mass)}</td>
          </tr>
          <tr>
            <th>Inertia</th>
            <td>{fmt(result.inertia, 0)}</td>
            <td>{fmt(fighter.inertia, 0)}</td>
          </tr>
          <tr>
            <th>Turn energy/s</th>
            <td>{fmt(result.energyPerSecond, 2)}</td>
            <td>{fmt(fighter.energyPerSecond, 2)}</td>
          </tr>
          <tr>
            <th>Straight accel · u/s²</th>
            <td>{fmt(result.straightAcceleration)}</td>
            <td>{fmt(fighter.straightAcceleration)}</td>
          </tr>
          <tr>
            <th>Straight energy/s</th>
            <td>{fmt(result.straightEnergyPerSecond, 2)}</td>
            <td>{fmt(fighter.straightEnergyPerSecond, 2)}</td>
          </tr>
        </tbody>
      </table>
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
  background: var(--color-elev-1);
  border: var(--flight-border);
  font: var(--font-size-caption) var(--font-family-ui);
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
.hint,
p,
.caption {
  color: var(--color-text-muted);
  font: var(--font-size-caption) var(--font-family-ui);
}
.workspace {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(280px, 0.45fr) minmax(
      320px,
      0.5fr
    );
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
  font: var(--font-size-caption) var(--font-family-ui);
}
svg {
  display: block;
  width: 100%;
  flex: 1;
  min-height: 0;
  touch-action: none;
}
h4,
p {
  margin: 0;
}
.diagram p {
  text-align: center;
  margin: var(--spacing-xs);
}
.controls,
.readouts {
  min-width: 0;
  min-height: 0;
  overflow: auto;
  padding-top: var(--spacing-sm);
}
.controls {
  display: grid;
  align-content: start;
  gap: var(--spacing-xs);
}

.axis {
  fill: none;
  stroke: var(--color-text-muted);
  stroke-width: 0.25;
  stroke-dasharray: 1.5 1;
  opacity: 0.5;
  pointer-events: none;
}
.arrow {
  fill: none;
  stroke: var(--color-text-muted);
  stroke-width: 0.5;
  opacity: 0.5;
  pointer-events: none;
}
.axis.active,
.arrow.active {
  stroke: var(--color-action);
  opacity: 1;
}
.arrow.active {
  stroke-width: 0.8;
}
.pivot-halo {
  fill: var(--color-void);
}
.pivot {
  fill: var(--color-action);
}
.handle {
  fill: transparent;
  stroke: var(--color-text);
  stroke-width: 0.3;
  cursor: grab;
}
.handle.selected {
  stroke: var(--color-action);
  stroke-width: 0.7;
}
.handle.hidden {
  stroke: none;
  pointer-events: all;
}
table {
  width: 100%;
  border-collapse: collapse;
  font: var(--font-size-caption) var(--font-family-ui);
  font-variant-numeric: tabular-nums;
}
th,
td {
  padding: 0.25rem 0.2rem;
  border-bottom: 1px solid var(--color-border-subtle);
  text-align: right;
}
th:first-child {
  text-align: left;
}
tbody th {
  color: var(--color-text-muted);
  font-weight: normal;
}
</style>
