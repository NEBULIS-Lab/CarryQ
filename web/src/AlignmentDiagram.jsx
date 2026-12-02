import React, { useMemo, useState } from "react";
import { encodeExample } from "./encoding.mjs";
import { useActionPlayback } from "./useActionPlayback.js";
import "./alignment-diagram.css";

const RESET = 8;
const INCREMENT = 1.25 / RESET;
const origin = {step: 0, requested: 0, mlSum: 0, cqSum: 0};
const traces = [
  {key: "requested", color: "source", label: "Requested"},
  {key: "mlSum", color: "ml", label: "Memoryless"},
  {key: "cqSum", color: "cq", label: "CarryQ"},
];

function AlignmentScene({label, variant, sum, executedSum, maxTravel, requestedTotal}) {
  // Both views share one linear command axis. The outlet stays at the target.
  const offset = command => (18 + 64 * command / maxTravel) + "%";
  const error = executedSum - requestedTotal;
  const side = error < 0 ? "left" : "right";
  return <div className={"align-scene align-" + variant} role="group" aria-label={label + " plug alignment"}>
    <div className="align-stage" aria-hidden="true" style={{"--outlet-x": offset(requestedTotal), "--plug-x": offset(sum)}}>
      <div className="align-track"/>
      <div className="align-centerline"/>
      <div className="align-outlet">
        <i className="align-screw left"/><i className="align-screw right"/>
        <div className="align-receptacle"><i/><i/></div>
      </div>
      <div className="align-plug">
        <div className="align-wire"/><div className="align-strain"/>
        <div className="align-blade left"/><div className="align-blade right"/>
        <div className="align-grip"><i/></div>
      </div>
      <div className="align-socket-label">Outlet center</div>
    </div>
    <div className="align-method-label"><i/>{label}</div>
    <p className="align-offset">{error === 0 ? "Centered over outlet" : <><strong>{Math.abs(error).toFixed(2)}Δ</strong> {side} of center</>}</p>
  </div>;
}

function TraceChart({rows, elapsed, length, maxY, local = false}) {
  const marks = local ? [0, 2, 4, 6, 8] : [0, length / 4, length / 2, length * .75, length];
  const yTicks = local ? [0, .5, 1, 1.5] : [0, maxY / 2, maxY];
  const lines = local ? [traces[0], traces[2]] : traces;
  const x = step => 45 + step / length * 387;
  const y = amount => 136 - amount / maxY * 115;
  const pathFor = (rowList, key) => rowList.map(row => x(row.step) + "," + y(row[key])).join(" ");
  const tip = rows[rows.length - 1];
  return <svg viewBox="0 0 452 168" role="img"
    aria-label={local ? "Requested and CarryQ cumulative commands in the current eight-action window" :
      "Requested, Memoryless and CarryQ cumulative commands across all actions"}>
    {yTicks.map(tick => <g key={tick}>
      <line className="chart-grid" x1="45" x2="432" y1={y(tick)} y2={y(tick)}/>
      <text className="align-axis" x="37" y={y(tick) + 4} textAnchor="end">{tick}Δ</text>
    </g>)}
    {!local && Array.from({length: length / RESET - 1}, (_, i) =>
      <line key={i} className="align-window-boundary" x1={x((i+1)*RESET)} x2={x((i+1)*RESET)} y1="21" y2="136"/>)}
    {marks.map(step => <text key={step} className="align-axis" x={x(step)} y="158" textAnchor="middle">{step}</text>)}
    {!local && <polygon className="cumulative-gap" points={pathFor(rows, "mlSum") + " " + pathFor([...rows].reverse(), "requested")}/>}
    <line className="align-cursor" x1={x(elapsed)} x2={x(elapsed)} y1="17" y2="137"/>
    {lines.map(({key, color}) => <g key={key}>
      <polyline className={"diagram-curve " + color + "-stroke"} points={pathFor(rows, key)}/>
      <circle className={color + "-dot"} cx={x(elapsed)} cy={y(tip[key])} r="3.3"/>
    </g>)}
  </svg>;
}

export function MotivationDiagram() {
  const [length, setLength] = useState(32);
  const playback = useActionPlayback(length, .42);
  // A horizon change can render once before the playback hook resets its clock.
  const progress = Math.min(length, Math.max(0, playback.progress));
  const step = Math.floor(progress);
  const fraction = progress - step;
  const rows = useMemo(() => [origin, ...encodeExample({increment: INCREMENT, reset: RESET, steps: length})], [length]);
  const current = rows[step];
  const next = rows[Math.min(step + 1, length)];
  const tip = {step: progress};
  for (const {key} of traces) tip[key] = current[key] + fraction * (next[key] - current[key]);
  const visible = rows.slice(0, step + 1);
  if (fraction > 0) visible.push(tip);
  const windowStart = Math.min(length - RESET, Math.max(0, Math.ceil(progress / RESET) - 1) * RESET);
  const base = rows[windowStart];
  const localRows = visible.slice(windowStart).map(row => ({
    step: row.step - windowStart,
    requested: row.requested - base.requested,
    cqSum: row.cqSum - base.cqSum,
  }));
  const maxTravel = rows[length].mlSum;
  const requestedTotal = rows[length].requested;
  return <figure className="research-diagram motivation-diagram alignment-workbench" ref={playback.host}>
    <div className="align-intro"><h3>One small command, repeated over time</h3>
      <p>Slide a two-prong plug to the right until its blades line up with the outlet. Both encoders receive the same small move at every step.</p>
    </div>
    <div className="align-scenes">
      <AlignmentScene label="Memoryless" variant="ml" sum={tip.mlSum} executedSum={current.mlSum} maxTravel={maxTravel} requestedTotal={requestedTotal}/>
      <AlignmentScene label="CarryQ" variant="cq" sum={tip.cqSum} executedSum={current.cqSum} maxTravel={maxTravel} requestedTotal={requestedTotal}/>
    </div>
    <div className="align-controls">
      <button type="button" className="align-play" onClick={playback.toggle}
        aria-label={playback.playing ? "Pause animation" : "Play animation"}><span className={playback.playing ? "align-pause-icon" : "align-play-icon"} aria-hidden="true"/>{playback.playing ? "Pause" : "Play"}</button>
      <label className="align-scrub">Executed actions
        <input aria-label="Executed actions" type="range" min="0" max={length} step="1" value={step} onChange={event => playback.seek(+event.target.value)}/>
        <output>{step} / {length}</output></label>
      <select aria-label="Animation action count" value={length} onChange={event => setLength(+event.target.value)}>
        {[16, 32, 64].map(n => <option key={n} value={n}>{n} actions</option>)}
      </select>
    </div>
    <div className="align-charts">
      <section><div className="align-chart-head"><h4>Cumulative command</h4><span>All {length} actions</span></div>
        <TraceChart rows={visible} elapsed={progress} maxY={maxTravel} length={length}/>
      </section>
      <section><div className="align-chart-head"><h4>Inside one reset window</h4><span>Actions {windowStart + 1}–{windowStart + RESET}</span></div>
        <TraceChart rows={localRows} elapsed={progress - windowStart} maxY={1.5} length={RESET} local/>
      </section>
    </div>
    <div className="align-readouts motivation-readouts">
      {traces.map(({key, color, label}) => <span key={key}><i className={"align-line " + color}/>{label} <b className={color + "-text"}>{current[key].toFixed(2)}Δ</b></span>)}
    </div>
    <figcaption>This one-axis example uses a grid spacing of Δ. Each requested move is +0.15625Δ. Memoryless rounds every move to +0.50Δ. CarryQ can also select −0.50Δ to correct an overshoot within each eight-action window.</figcaption>
  </figure>;
}
