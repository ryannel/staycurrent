// Reusable video-style loop player for Stay Current process animations.
// Behaviour:
// - Starts paused by default on the figure's clear resting/settled frame (zero scroll flicker).
// - Pressing Play starts from t = 0 (or resumes from the paused position) and loops
//   indefinitely with a settled hold at the end of each cycle while visible.
// - Pressing Pause freezes at the exact current position so the reader can inspect mid-frames.
// - Pressing Reset stops playback, clears progress to 0, and restores the resting frame.
// - Automatically pauses when scrolled offscreen or when the tab is hidden.

/**
 * @param {object} opts
 * @param {HTMLElement} opts.root             Figure root observed for viewport visibility
 * @param {HTMLButtonElement} opts.playBtn    Play / Pause toggle button
 * @param {HTMLButtonElement} opts.resetBtn   Reset button
 * @param {HTMLElement} opts.barFill          Inner fill element of the progress bar (width 0%..100%)
 * @param {HTMLElement | null} [opts.barTrack] Optional outer progress track for click-to-seek
 * @param {number} opts.durationMs            Active animation duration in ms (t goes 0 -> 1)
 * @param {number} [opts.holdMs=2200]         Hold duration in ms at t = 1 before looping back to 0
 * @param {(t: number) => void} opts.render   Draws the figure at normalised progress t in [0, 1]
 * @param {() => void} [opts.onReset]         Optional hook called on Reset (e.g. restore default resting state)
 */
export function createLoopPlayer({
  root,
  playBtn,
  resetBtn,
  barFill,
  barTrack = null,
  durationMs,
  holdMs = 2200,
  render,
  onReset,
}) {
  const totalMs = durationMs + holdMs;
  let playing = false;
  let elapsed = 0; // ms within [0, totalMs)
  let lastStamp = 0;
  let raf = 0;
  let atRest = true;

  const setBar = pct => {
    const clamped = Math.max(0, Math.min(100, pct));
    barFill.style.width = `${clamped.toFixed(1)}%`;
    if (barTrack) barTrack.setAttribute('aria-valuenow', String(Math.round(clamped)));
  };

  const syncButtons = () => {
    playBtn.textContent = playing ? 'Pause' : 'Play';
    playBtn.setAttribute('aria-pressed', String(playing));
  };

  const stopRaf = () => {
    if (raf) {
      cancelAnimationFrame(raf);
      raf = 0;
    }
  };

  const tick = now => {
    if (!playing) return;
    if (!lastStamp) lastStamp = now;
    const dt = Math.min(100, now - lastStamp);
    lastStamp = now;
    elapsed = (elapsed + dt) % totalMs;
    const t = Math.min(1, elapsed / durationMs);
    render(t);
    setBar(t * 100);
    raf = requestAnimationFrame(tick);
  };

  const play = () => {
    if (playing) return;
    if (atRest) {
      elapsed = 0;
      atRest = false;
      render(0);
      setBar(0);
    }
    playing = true;
    lastStamp = 0;
    syncButtons();
    raf = requestAnimationFrame(tick);
  };

  const pause = () => {
    if (!playing) return;
    playing = false;
    stopRaf();
    syncButtons();
  };

  const reset = () => {
    playing = false;
    stopRaf();
    elapsed = 0;
    atRest = true;
    setBar(0);
    syncButtons();
    if (onReset) onReset();
    else render(1);
  };

  const seekTo = fraction => {
    const f = Math.max(0, Math.min(1, fraction));
    atRest = false;
    elapsed = f * durationMs;
    render(f);
    setBar(f * 100);
  };

  playBtn.addEventListener('click', () => (playing ? pause() : play()));
  resetBtn.addEventListener('click', reset);

  if (barTrack) {
    barTrack.addEventListener('click', ev => {
      const rect = barTrack.getBoundingClientRect();
      if (rect.width <= 0) return;
      seekTo((ev.clientX - rect.left) / rect.width);
    });
  }

  // Pause automatically when scrolled out of view or when the tab is hidden.
  const obs = new IntersectionObserver(entries => {
    if (!entries[0].isIntersecting && playing) pause();
  }, { threshold: 0.1 });
  obs.observe(root);

  const onVis = () => {
    if (document.hidden && playing) pause();
  };
  document.addEventListener('visibilitychange', onVis);

  const destroy = () => {
    stopRaf();
    obs.disconnect();
    document.removeEventListener('visibilitychange', onVis);
  };
  document.addEventListener('astro:before-swap', destroy, { once: true });

  // Initial state: paused by default on the clear resting/settled frame, progress at 0%.
  reset();

  return {
    play,
    pause,
    reset,
    seekTo,
    isPlaying: () => playing,
    destroy,
  };
}
