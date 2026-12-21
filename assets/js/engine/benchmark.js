export function runFrameBenchmark(durationMs = 1500, minFps = 40) {
  return new Promise(resolve => {
    let frames = 0;
    let start = performance.now();
    let rafId = null;

    function tick(now) {
      frames += 1;
      const elapsed = now - start;
      if (elapsed >= durationMs) {
        const fps = (frames / elapsed) * 1000;
        resolve({ fps: Math.round(fps), passed: fps >= minFps });
        return;
      }
      rafId = requestAnimationFrame(tick);
    }

    rafId = requestAnimationFrame(tick);
  });
}
