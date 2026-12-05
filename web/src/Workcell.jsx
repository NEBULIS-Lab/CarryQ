import React, { lazy, Suspense, useEffect, useRef, useState } from "react";
import CameraFeedLabels from "./CameraFeedLabels.jsx";
import PlayOverlay from "./PlayOverlay.jsx";
import "./workcell-viewer.css";

const LiveWorkcell = lazy(() => import("./InsertionDemo.jsx"));
const base = import.meta.env.BASE_URL;
const checkpoints = ["Approach", "Centered", "Insertion", "Seated"];
const checkpointNames = ["Approach", "Align", "Insert", "Seated"];

function clock(seconds) {
  return Math.floor(seconds / 60) + ":" + String(Math.floor(seconds % 60)).padStart(2, "0");
}

function RecordedScene({ onUnavailable }) {
  const container = useRef(null);
  const player = useRef(null);
  const [requested, setRequested] = useState(false);
  const [ready, setReady] = useState(false);
  const [timeline, setTimeline] = useState(null);
  const [time, setTime] = useState(0);
  const [phase, setPhase] = useState("Ready");
  const [playing, setPlaying] = useState(false);
  const [started, setStarted] = useState(false);
  const [task, setTask] = useState("both");
  const [view, setView] = useState("follow");

  useEffect(() => {
    if (!requested) return;
    const abort = new AbortController();
    let instance;
    const element = container.current;
    async function load() {
      try {
        const { createRecordedWorkcell } = await import("./recordedWorkcell.js");
        if (abort.signal.aborted) return;
        instance = await createRecordedWorkcell(element, {
          signal: abort.signal,
          onTime(next, label) {
            setTime(next);
            setPhase(label);
          },
          onReady: setTimeline,
          onOrbit: () => setView("overview"),
        });
        if (abort.signal.aborted) {
          instance.dispose();
          return;
        }
        player.current = instance;
        instance.play(true);
        setReady(true);
        setPlaying(true);
        setStarted(true);
      } catch {
        if (!abort.signal.aborted) onUnavailable();
      }
    }
    load();
    return () => {
      abort.abort();
      instance?.dispose();
      player.current = null;
    };
  }, [onUnavailable, requested]);

  const selectView = (next) => {
    setView(next);
    player.current.setView(next);
  };
  const selectTask = (next) => {
    setTask(next);
    player.current.task(next);
    selectView(next === "both" ? "follow" : next);
  };
  const toggle = () => {
    if (!player.current) {
      setRequested(true);
      return;
    }
    player.current.play(!playing);
    setStarted(true);
    setPlaying(!playing);
  };
  const reset = () => {
    player.current.play(false);
    player.current.reset();
    setPlaying(false);
    setStarted(false);
  };
  const seek = (next) => {
    player.current.seek(next);
    setStarted(true);
  };

  const clipStart = task === "charger" ? timeline?.split || 0 : 0;
  const clipEnd = (task === "usb" ? timeline?.split : timeline?.duration) || 0;
  const activeTask = task === "both" ? (time > (timeline?.split || 0) ? "charger" : "usb") : task;
  const marks = timeline?.marks.filter(mark => mark.task === activeTask && checkpoints.includes(mark.label)) || [];
  const activeMark = marks.filter(mark => mark.time <= time + 0.00001).at(-1);
  const fixedView = view.startsWith("global-") || view.startsWith("wrist-");
  const percent = clipEnd > clipStart ? (time - clipStart) / (clipEnd - clipStart) * 100 : 0;

  return <div className="recorded-scene">
    <div className="recorded-canvas" ref={container}>
      {!ready && <picture>
        <source type="image/webp" srcSet={base + "media/workcell-poster-520.webp 520w, " + base + "media/workcell-poster-915.webp 915w"}
          sizes="(max-width: 600px) calc(100vw - 32px), (max-width: 1180px) calc(100vw - 48px), 1132px" />
        <img className="workcell-poster" src={base + "media/workcell-poster.jpg"} alt="Franka arms at the USB-C and charger fixtures" />
      </picture>}
      {requested && !ready && <span className="scene-load" role="status">Loading recorded scene…</span>}
      {(!requested || (ready && !started)) && <PlayOverlay onPlay={toggle} />}
      {ready && <>
        <span className="scene-view-name">{fixedView ? (view.startsWith("wrist-") ? "Wrist camera" : "External camera") : view === "follow" ? "Following insertion" : view === "overview" ? "Workcell overview" : view === "setup" ? "Camera setup" : (view === "usb" ? "USB-C" : "Charger") + " close-up"}</span>
        <CameraFeedLabels onSelect={selectView} view={view} />
        {!fixedView && <span className="orbit-hint"><span className="desktop-orbit">Drag to orbit · Scroll to zoom</span><span className="touch-orbit">Drag to orbit · Pinch to zoom</span></span>}
      </>}
    </div>
    <div className="scene-deck">
      <div className="scene-transport">
        <div className="actions">
          <button className="primary workcell-play" type="button" disabled={requested && !ready} onClick={toggle}>
            <span className={playing ? "pause-glyph" : "play-glyph"} aria-hidden="true"/>{requested && !ready ? "Loading…" : playing ? "Pause" : "Play"}
          </button>
          <button type="button" className="workcell-reset" aria-label="Reset" title="Reset playback" disabled={!ready} onClick={reset}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 10a8 8 0 1 1 .9 5M4 4v6h6"/></svg>
          </button>
        </div>
        <div className="scene-timeline">
          <input id="scene-time" aria-label="Playback" type="range" min={clipStart} max={clipEnd} step="any" value={time}
            aria-valuetext={clock(Math.max(0,time-clipStart)) + " of " + clock(clipEnd-clipStart)}
            disabled={!ready} onChange={event => seek(Number(event.target.value))} style={{"--progress": percent + "%"}} />
          <output htmlFor="scene-time">{clock(Math.max(0,time-clipStart))} / {clock(clipEnd-clipStart)}</output>
        </div>
      </div>
      <div className="scene-settings">
        <div className="workcell-controls">
          <div className="scene-field"><label htmlFor="playback-task">Task</label>
            <select id="playback-task" disabled={!ready} value={task} onChange={event => selectTask(event.target.value)}>
              <option value="both">Both tasks</option><option value="usb">USB-C insertion</option><option value="charger">Charger insertion</option>
            </select>
          </div>
          <div className="scene-field"><label htmlFor="playback-view">Camera</label>
            <select id="playback-view" disabled={!ready} value={view} onChange={event => selectView(event.target.value)}>
              <option value="follow">Follow insertion</option><option value="overview">Workcell overview</option><option value="setup">Full camera setup</option>
              <option value="usb">USB-C close-up</option><option value="charger">Charger close-up</option>
              <option value="global-usb">USB-C external camera</option><option value="wrist-usb">USB-C wrist camera</option>
              <option value="global-charger">Charger external camera</option><option value="wrist-charger">Charger wrist camera</option>
            </select>
          </div>
        </div>
        <div className="scene-chapters" role="group" aria-label="Recorded poses for the current task">
          <span className="playback-phase" role="status">{phase}</span>
          <div className="scene-markers">
            {checkpoints.map((label,index) => {
              const mark = marks.find(item => item.label === label);
              return <button key={label} type="button" disabled={!ready || !mark} aria-pressed={Boolean(mark && mark === activeMark)}
                title={"Inspect the " + label.toLowerCase() + " pose"} onClick={() => {
                  player.current.play(false);
                  setPlaying(false);
                  selectView(activeTask);
                  seek(mark.time);
                }}>{checkpointNames[index]}</button>;
            })}
          </div>
        </div>
      </div>
    </div>
  </div>;
}

class LiveSceneBoundary extends React.Component {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch() { this.props.onUnavailable(); }
  render() { return this.state.failed ? null : this.props.children; }
}

function LiveScene({ onUnavailable }) {
  const stage = useRef(null);
  const [visible, setVisible] = useState(true);
  useEffect(() => {
    let onscreen = true;
    const update = () => setVisible(onscreen && !document.hidden);
    const observer = new IntersectionObserver(([entry]) => { onscreen = entry.isIntersecting; update(); });
    observer.observe(stage.current);
    document.addEventListener("visibilitychange", update);
    return () => {
      observer.disconnect();
      document.removeEventListener("visibilitychange", update);
    };
  }, []);
  return <div className="demo-stage is-loaded" ref={stage}>
    <LiveSceneBoundary onUnavailable={onUnavailable}>
      <Suspense fallback={<div className="demo-loading">Loading MuJoCo physics…</div>}>
        <LiveWorkcell visible={visible} onUnavailable={onUnavailable} />
      </Suspense>
    </LiveSceneBoundary>
  </div>;
}

export default function Workcell() {
  const [mode, setMode] = useState(() => {
    const network = navigator.connection;
    return network?.saveData || ["2g", "slow-2g"].includes(network?.effectiveType) ? "film" : "recorded";
  });
  const [failed3D, setFailed3D] = useState(false);
  const unavailable = React.useCallback(() => {
    setFailed3D(true);
    setMode("film");
  }, []);
  return <section id="demo" className="hero-workcell">
    <div className="workcell-heading">
      <h2>Interactive insertion workcell</h2>
      <div className="figure-options" role="group" aria-label="Workcell mode">
        <button aria-pressed={mode === "recorded"} onClick={() => {setFailed3D(false);setMode("recorded");}}>Recorded 3D</button>
        <button aria-pressed={mode === "live"} onClick={() => setMode("live")}>Live physics</button>
        <button aria-pressed={mode === "film"} onClick={() => {setFailed3D(false);setMode("film");}}>Video</button>
      </div>
    </div>
    {mode === "recorded" && <RecordedScene onUnavailable={unavailable} />}
    {mode === "live" && <LiveScene onUnavailable={unavailable} />}
    {mode === "film" && <div className="scene-film">
      {failed3D && <p role="status">The 3D viewer could not load. Watch the same sequence here.</p>}
      <video controls playsInline preload="none" poster={base + "media/workcell-film-poster.webp"} src={base + "media/workcell-film.mp4"} aria-label="USB-C and charger insertion with external and wrist camera views" />
    </div>}
    <p className="caption">Scripted MuJoCo demonstration of USB-C and charger insertion.{mode !== "film" && " Select a camera feed to inspect the contact point."}</p>
  </section>;
}
