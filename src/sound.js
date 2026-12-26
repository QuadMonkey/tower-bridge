// River, wind, engines, gulls and footsteps from CC0 recordings (CREDITS.md), mixed in WebAudio.
// A file that fails to load just leaves its layer silent.
import { ENGINE_SOUND_AT } from './engine.js';

const LOOPS = ['river', 'wind', 'wind-inside', 'city', 'engine'];
// one-shot files hold equal slots of this many seconds
const SLOTS = { 'step-road': 0.4, 'step-stone': 0.4, 'step-wood': 0.4, 'step-stair': 0.4, 'step-glass': 0.4, gulls: 4 };
const STEP_GAIN = { road: 0.55, stone: 0.5, wood: 0.55, stair: 0.6, glass: 0.6 };

export function createSound(manager) {
  let ctx, master, muffle, outside, rooms, ready, nextGull = null;
  const buffers = {}, loops = {}, last = {};
  const node = (n, out) => (n.connect(out), n);
  const gain = (v, out) => { const g = node(ctx.createGain(), out); g.gain.value = v; return g; };

  // Echo of a room: decaying noise, duller as it dies away. Returns the send into it.
  function room(seconds, delay, dull) {
    const rate = ctx.sampleRate, ir = ctx.createBuffer(2, Math.ceil(rate * (delay + seconds)), rate);
    for (let c = 0; c < 2; c++) {
      const d = ir.getChannelData(c);
      let low = 0;
      for (let i = Math.floor(rate * delay); i < d.length; i++) {
        const t = i / rate - delay;
        low += (Math.random() * 2 - 1 - low) * Math.max(0.08, dull * (1 - t / seconds));
        d[i] = low * Math.exp(-6.9 * t / seconds);
      }
    }
    const conv = node(ctx.createConvolver(), master);
    conv.buffer = ir;
    return gain(0, conv);
  }

  // play slot i of a one-shot file
  function shot(name, i, level, rate, out) {
    const src = ctx.createBufferSource(), length = SLOTS[name];
    src.buffer = buffers[name]; src.playbackRate.value = rate;
    src.connect(gain(level, out));
    src.start(ctx.currentTime, i * length, length);
  }
  // a random slot, never one of the last two used
  function pick(name) {
    const n = Math.floor(buffers[name].duration / SLOTS[name] + 0.5), used = (last[name] ??= []);
    let i;
    do i = Math.floor(Math.random() * n); while (used.includes(i));
    used.push(i);
    if (used.length > Math.min(2, n - 1)) used.shift();
    return i;
  }

  // Fetched and decoded up front so the loading bar covers them; resolves to the names that failed.
  const loaded = Promise.all([...LOOPS, ...Object.keys(SLOTS)].map(async name => {
    const url = `./sounds/${name}.ogg`;
    manager?.itemStart(url);
    try {
      const r = await fetch(url);
      if (!r.ok) throw new Error(r.status);
      buffers[name] = await new OfflineAudioContext(1, 1, 44100).decodeAudioData(await r.arrayBuffer());
    } catch (e) {
      console.warn(`sound ${name} not loaded: ${e.message}`);
      return name;
    } finally {
      manager?.itemEnd(url);
    }
  })).then(failed => failed.filter(Boolean));

  function loop(name) {
    if (!buffers[name]) return;
    const src = ctx.createBufferSource();
    src.buffer = buffers[name]; src.loop = true;
    // 0.1 s of wrap-around at each end keeps the seam clear of decoder edges
    src.loopStart = 0.1; src.loopEnd = src.buffer.duration - 0.1;
    src.connect(loops[name]);
    src.start(0, 0.1 + Math.random() * (src.loopEnd - 0.1));
  }

  return {
    loaded,
    // must be called from a click or key press
    start(volume) {
      if (ctx) { ctx.resume(); return ready; }
      ctx = new AudioContext();
      master = gain(volume, ctx.destination);
      outside = gain(1, master);
      muffle = node(ctx.createBiquadFilter(), outside);
      muffle.type = 'lowpass'; muffle.frequency.value = 12000; muffle.Q.value = 0.5;
      for (const name of LOOPS) loops[name] = gain(0, name === 'wind-inside' || name === 'engine' ? master : muffle);
      rooms = { walk: room(0.45, 0.008, 0.7), tower: room(1.1, 0.015, 0.45) };
      return (ready = loaded.then(() => LOOPS.forEach(loop)));
    },
    volume(v) { if (ctx) master.gain.value = v; },
    pause(p) { if (ctx) p ? ctx.suspend() : ctx.resume(); },
    // indoors: 0 outdoors, 1 glazed walkway, 2 stone tower
    update(t, height, indoors, pos) {
      if (!ctx) return;
      const now = ctx.currentTime, set = (param, v) => param.setTargetAtTime(v, now, 0.35);
      const high = Math.min(1, Math.max(0, (height - 9) / 33)); // 0 at deck, 1 at walkway
      const gust = 1 + 0.3 * Math.sin(t * 0.37) * Math.sin(t * 0.11) + 0.15 * Math.sin(t * 0.83) * Math.sin(t * 0.29);
      set(muffle.frequency, [12000, 900, 300][indoors]);
      set(outside.gain, [1, 0.55, 0.3][indoors]);
      set(loops.river.gain, 0.5 - 0.3 * high);
      set(loops.wind.gain, (0.28 + 0.6 * high) * gust ** 2);
      set(loops.city.gain, 0.14 + 0.1 * high);
      set(loops['wind-inside'].gain, [0, 0.15 * gust, 0.05][indoors]);
      set(loops.engine.gain, pos && pos.y < 8.5 && pos.z > 149 && pos.z < 192
        ? 0.6 * Math.max(0.08, 1 - Math.hypot(pos.x - ENGINE_SOUND_AT.x, pos.z - ENGINE_SOUND_AT.z) / 26) : 0);
      set(rooms.walk.gain, indoors === 1 ? 0.35 : 0);
      set(rooms.tower.gain, indoors === 2 ? 0.7 : 0);
      // the odd gull, somewhere off to one side
      nextGull ??= t + 5 + Math.random() * 10;
      if (t < nextGull) return;
      nextGull = t + 25 + Math.random() * 45;
      if (indoors === 2 || !buffers.gulls) return;
      const pan = node(ctx.createStereoPanner(), muffle);
      pan.pan.value = Math.random() * 1.6 - 0.8;
      shot('gulls', pick('gulls'), 0.05 + Math.random() * 0.07, 0.95 + Math.random() * 0.1, pan);
    },
    // surface: road, stone, wood, stair or glass
    step(surface, brisk) {
      const name = 'step-' + surface;
      if (!ctx || !buffers[name]) return;
      const level = STEP_GAIN[surface] * (brisk ? 1.25 : 1) * (0.8 + Math.random() * 0.35);
      const bus = gain(1, master);
      bus.connect(rooms.walk); bus.connect(rooms.tower);
      shot(name, pick(name), level, 0.94 + Math.random() * 0.12, bus);
    },
  };
}
