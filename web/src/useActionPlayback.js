import { useEffect, useRef, useState } from "react";

// The drawing and its readouts share a fractional action index.
export function useActionPlayback(length, secondsPerAction = .5) {
  const host = useRef(null);
  const [reduced, setReduced] = useState(() => window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  const [visible, setVisible] = useState(false);
  const [pageVisible, setPageVisible] = useState(!document.hidden);
  const [progress, setProgress] = useState(reduced ? length : 0);
  const [playing, setPlaying] = useState(!reduced);
  const clock = useRef({ value: progress, hold: 0 });

  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting));
    observer.observe(host.current);
    const visibility = () => setPageVisible(!document.hidden);
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    const motion = event => {
      setReduced(event.matches);
      if (event.matches) setPlaying(false);
    };
    document.addEventListener("visibilitychange", visibility);
    preference.addEventListener("change", motion);
    return () => {
      observer.disconnect();
      document.removeEventListener("visibilitychange", visibility);
      preference.removeEventListener("change", motion);
    };
  }, []);

  useEffect(() => {
    clock.current = { value: reduced ? length : 0, hold: 0 };
    setProgress(clock.current.value);
  }, [length, reduced]);

  useEffect(() => {
    if (!playing || !visible || !pageVisible) return;
    let request, previous = performance.now(), lastPaint = 0;
    function tick(now) {
      const delta = Math.min((now - previous) / 1000, .08);
      previous = now;
      const state = clock.current;
      if (state.value >= length) {
        state.hold += delta;
        if (state.hold > 1.8) { state.value = 0; state.hold = 0; }
      } else {
        state.value = Math.min(length, state.value + delta / secondsPerAction);
      }
      if (now - lastPaint >= 32) {
        setProgress(state.value);
        lastPaint = now;
      }
      request = requestAnimationFrame(tick);
    }
    request = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(request);
  }, [playing, visible, pageVisible, length, secondsPerAction]);

  function seek(value) {
    clock.current = { value: Math.max(0, Math.min(length, value)), hold: 0 };
    setProgress(clock.current.value);
    setPlaying(false);
  }

  function toggle() {
    if (!playing && clock.current.value >= length) {
      clock.current = { value: 0, hold: 0 };
      setProgress(0);
    }
    setPlaying(!playing);
  }
  return { host, progress, step: Math.floor(progress), playing, seek, toggle };
}
