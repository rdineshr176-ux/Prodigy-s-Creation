// Procedural Web Audio (opt-in only, default off, resumes only after user gesture)
let ctx = null;
let playing = false;
let oscs = [];

function ensureCtx() {
  if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
  if (ctx.state === 'suspended') ctx.resume();
}

export function stopAudio() {
  oscs.forEach(o => { try { o.stop(); } catch {} });
  oscs = [];
  playing = false;
}

export function startAudio(world = 'hub') {
  ensureCtx();
  stopAudio();
  playing = true;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.001, ctx.currentTime);
  gain.gain.linearRampToValueAtTime(0.032, ctx.currentTime + 0.8);
  gain.connect(ctx.destination);

  const freqs = world === 'gym' ? [73.42, 110] : world === 'clinic' ? [174, 261.6] : [110, 165];
  freqs.forEach(f => {
    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.value = f;
    o.connect(gain);
    o.start();
    oscs.push(o);
  });
}

export function isAudioPlaying() {
  return playing;
}
