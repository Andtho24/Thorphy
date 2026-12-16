/*
 * Lyden til Platinum-øyeblikket, laget i nettleseren med Web Audio: et svakt sus
 * når lyssøylen stiger, og en klang (stigende bjelletoner over en myk akkord,
 * med etterklang) når troféet kommer frem. Ingen lydfiler.
 *
 * Lyden står av som standard. Valget huskes i nettleseren.
 */

const KEY = 'thorphy.lyd';
let ctx = null;
let echo = null;

export const soundOn = () => {
  try {
    return localStorage.getItem(KEY) === '1';
  } catch {
    return false;
  }
};
export const setSoundOn = (on) => {
  try {
    localStorage.setItem(KEY, on ? '1' : '0');
  } catch {
    /* ikke kritisk */
  }
  if (on) audio(); // lås opp lyden mens vi har et klikk
};

function audio() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    try {
      ctx = new AC();
    } catch {
      return null;
    }
  }
  if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  return ctx;
}

/** Etterklang laget av støy som dør ut. */
function reverb(ac) {
  if (echo) return echo;
  const seconds = 2.6;
  const len = Math.floor(ac.sampleRate * seconds);
  const buf = ac.createBuffer(2, len, ac.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const data = buf.getChannelData(ch);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 2.6;
  }
  const conv = ac.createConvolver();
  conv.buffer = buf;
  const wet = ac.createGain();
  wet.gain.value = 0.32;
  conv.connect(wet);
  wet.connect(ac.destination);
  echo = conv;
  return conv;
}

function out(ac, volume) {
  const g = ac.createGain();
  g.gain.value = volume;
  g.connect(ac.destination);
  g.connect(reverb(ac));
  return g;
}

/** En bjelletone: grunntone og to overtoner som dør ut. */
function bell(ac, dest, freq, t, dur, vol) {
  [
    [1, 1],
    [2.76, 0.32],
    [5.4, 0.12],
  ].forEach(([ratio, amp], i) => {
    const o = ac.createOscillator();
    const g = ac.createGain();
    o.type = 'sine';
    o.frequency.value = freq * ratio;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol * amp, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur / (1 + i * 0.8));
    o.connect(g);
    g.connect(dest);
    o.start(t);
    o.stop(t + dur + 0.1);
  });
}

function pad(ac, dest, freq, t, dur, vol) {
  const o = ac.createOscillator();
  const f = ac.createBiquadFilter();
  const g = ac.createGain();
  o.type = 'triangle';
  o.frequency.value = freq;
  f.type = 'lowpass';
  f.frequency.value = 1600;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(vol, t + 0.5);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(f);
  f.connect(g);
  g.connect(dest);
  o.start(t);
  o.stop(t + dur + 0.1);
}

/** Svakt sus som stiger, mens lyssøylen kommer opp. */
export function playRise() {
  const ac = audio();
  if (!ac) return;
  const t = ac.currentTime + 0.02;
  const len = Math.floor(ac.sampleRate * 1.4);
  const buf = ac.createBuffer(1, len, ac.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  const src = ac.createBufferSource();
  src.buffer = buf;
  const f = ac.createBiquadFilter();
  f.type = 'bandpass';
  f.Q.value = 1.2;
  f.frequency.setValueAtTime(250, t);
  f.frequency.exponentialRampToValueAtTime(2400, t + 1.3);
  const g = ac.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(0.07, t + 0.9);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 1.4);
  src.connect(f);
  f.connect(g);
  g.connect(out(ac, 1));
  src.start(t);
  src.stop(t + 1.45);
}

/** Klangen når troféet kommer frem. */
export function playChime() {
  const ac = audio();
  if (!ac) return;
  const t = ac.currentTime + 0.02;
  const dest = out(ac, 0.5);
  // E-dur: stigende bjelletoner over en myk akkord, og litt glitter til slutt.
  [659.25, 987.77, 1318.51, 1661.22].forEach((f, i) => bell(ac, dest, f, t + i * 0.11, 2.4 - i * 0.25, 0.2));
  [329.63, 415.3, 493.88].forEach((f) => pad(ac, dest, f, t, 3, 0.045));
  for (let k = 0; k < 6; k++) bell(ac, dest, 2600 + ((k * 397) % 1300), t + 0.55 + k * 0.085, 0.55, 0.025);
}
