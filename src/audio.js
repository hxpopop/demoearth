/**
 * 声音：BGM 载入 / 合成 / 真实节奏分析
 * ---------------------------------------------------------------
 * 1. 如果 assets/bgm.mp3（或 wav/m4a）存在 → 优先使用（用户授权音乐）。
 * 2. 否则用 OfflineAudioContext 合成一段原创的 96 BPM 氛围垫乐（无版权问题，可替换）。
 * 3. 无论哪种来源，都跑同一套能量 + 起音分析，产出真实 BPM / 拍点 / 段落报告。
 * 分析结果会同时用于画面呼吸（env / kick），保证音画同源。
 */
import { CONFIG } from './config.js';
import { rng } from './lib/util.js';

export const AUDIO = {
  buffer: null,
  source: 'none',      // 'file' | 'synth' | 'none'
  mode: 'off',
  title: '',
  artist: '',
  trimStart: 0,        // 从 BGM 的第几秒开始用
  analysis: null,
  ready: false,
  error: null,
};

const SR = 48000;
const BPM = 96;
const BEAT = 60 / BPM;

/* ------------------------------------------------------------ 合成部分 */

function noteHz(n) { return n; }

function chordAt(bar) {
  const chords = [
    [110.00, 164.81, 261.63, 329.63, 493.88], // Am9
    [87.31, 130.81, 220.00, 261.63, 329.63],  // Fmaj7
    [130.81, 196.00, 261.63, 329.63, 493.88], // Cmaj9
    [98.00, 146.83, 246.94, 293.66, 392.00],  // G6
    [110.00, 164.81, 261.63, 329.63, 493.88],
    [87.31, 130.81, 220.00, 261.63, 349.23],  // Fmaj7 add
    [130.81, 196.00, 261.63, 392.00, 523.25], // Cmaj
    [110.00, 164.81, 220.00, 329.63, 440.00], // Am
  ];
  return chords[bar % chords.length];
}

async function synthesize(dur) {
  const len = Math.ceil(dur * SR);
  const oac = new OfflineAudioContext(2, len, SR);

  const master = oac.createGain();
  master.gain.value = 1;
  const comp = oac.createDynamicsCompressor();
  comp.threshold.value = -18;
  comp.knee.value = 12;
  comp.ratio.value = 3;
  comp.attack.value = 0.01;
  comp.release.value = 0.25;
  master.connect(comp).connect(oac.destination);

  // 噪声素材（确定性）
  const noise = oac.createBuffer(2, SR * 2, SR);
  const rnd = rng(90210);
  for (let c = 0; c < 2; c++) {
    const d = noise.getChannelData(c);
    for (let i = 0; i < d.length; i++) d[i] = rnd() * 2 - 1;
  }
  const noiseSrc = () => {
    const s = oac.createBufferSource();
    s.buffer = noise;
    s.loop = true;
    return s;
  };

  /* 低频持续音：给全片一个"底" */
  const drone = oac.createOscillator();
  drone.type = 'sine';
  drone.frequency.value = 55;
  const dg = oac.createGain();
  dg.gain.value = 0;
  dg.gain.setValueAtTime(0, 0);
  dg.gain.linearRampToValueAtTime(0.13, 1.2);
  dg.gain.setValueAtTime(0.13, dur - 1.4);
  dg.gain.linearRampToValueAtTime(0, dur);
  drone.connect(dg).connect(master);
  drone.start(0);
  drone.stop(dur);

  const drone2 = oac.createOscillator();
  drone2.type = 'sine';
  drone2.frequency.value = 82.41;
  const dg2 = oac.createGain();
  dg2.gain.value = 0.035;
  dg2.gain.setValueAtTime(0, 0);
  dg2.gain.linearRampToValueAtTime(0.05, 2.6);
  dg2.gain.setValueAtTime(0.05, dur - 1.6);
  dg2.gain.linearRampToValueAtTime(0, dur);
  drone2.connect(dg2).connect(master);
  drone2.start(0);
  drone2.stop(dur);

  /* 和声垫：每小节 2.5 秒 */
  const barLen = BEAT * 4;
  const bars = Math.ceil(dur / barLen);
  for (let b = 0; b < bars; b++) {
    const t0 = b * barLen;
    if (t0 >= dur) break;
    const freqs = chordAt(b);
    const fade = t0 < 0.1 ? 0.9 : 0.5;
    freqs.forEach((f, k) => {
      const osc = oac.createOscillator();
      osc.type = k === 0 ? 'triangle' : 'sine';
      osc.frequency.value = f;
      osc.detune.value = (k % 2 === 0 ? 1 : -1) * 4;
      const g = oac.createGain();
      const peak = 0.042 / (1 + k * 0.35);
      g.gain.setValueAtTime(0, t0);
      g.gain.linearRampToValueAtTime(peak, t0 + fade + 0.35);
      g.gain.setValueAtTime(peak, t0 + barLen - 0.45);
      g.gain.linearRampToValueAtTime(0, t0 + barLen + 0.55);
      const lp = oac.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(900 + b * 120, t0);
      lp.frequency.linearRampToValueAtTime(1500 + b * 90, t0 + barLen);
      lp.Q.value = 0.6;
      osc.connect(lp).connect(g).connect(master);
      osc.start(t0);
      osc.stop(Math.min(dur, t0 + barLen + 0.6));
    });
  }

  /* 心跳般的低频脉冲：每拍一次，1、3 拍重音（清晰的 96 BPM 正拍） */
  for (let i = 0; i * BEAT < dur - 0.3; i++) {
    const t0 = i * BEAT;
    const osc = oac.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(64, t0);
    osc.frequency.exponentialRampToValueAtTime(38, t0 + 0.13);
    const g = oac.createGain();
    const accent = i % 4 === 0 || i % 4 === 2 ? 1 : 0.55;
    const base = t0 < 5 ? 0.10 : t0 < 11 ? 0.15 : 0.18;
    const amp = base * accent;
    g.gain.setValueAtTime(0, t0);
    g.gain.linearRampToValueAtTime(amp, t0 + 0.010);
    g.gain.exponentialRampToValueAtTime(0.0008, t0 + 0.38);
    osc.connect(g).connect(master);
    osc.start(t0);
    osc.stop(t0 + 0.45);
  }

  /* 反拍细碎声：让节拍可感但不吵 */
  for (let i = 0; i * BEAT < dur - 0.2; i++) {
    const t0 = i * BEAT + BEAT * 0.5;
    const src = noiseSrc();
    const bp = oac.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 5200;
    bp.Q.value = 1.6;
    const g = oac.createGain();
    const amp = 0.010 + (i % 4 === 0 ? 0.006 : 0);
    g.gain.setValueAtTime(0, t0);
    g.gain.linearRampToValueAtTime(amp, t0 + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0005, t0 + 0.055);
    src.connect(bp).connect(g).connect(master);
    src.start(t0);
    src.stop(t0 + 0.08);
  }

  /* 冲击：星球成形(5.0) / 品牌(16.25) */
  const impact = (t0, amp) => {
    const osc = oac.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(70, t0);
    osc.frequency.exponentialRampToValueAtTime(32, t0 + 0.9);
    const g = oac.createGain();
    g.gain.setValueAtTime(0, t0);
    g.gain.linearRampToValueAtTime(amp, t0 + 0.015);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + 1.5);
    osc.connect(g).connect(master);
    osc.start(t0);
    osc.stop(t0 + 1.6);

    const src = noiseSrc();
    const lp = oac.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(2200, t0);
    lp.frequency.exponentialRampToValueAtTime(240, t0 + 0.6);
    const ng = oac.createGain();
    ng.gain.setValueAtTime(0, t0);
    ng.gain.linearRampToValueAtTime(amp * 0.35, t0 + 0.01);
    ng.gain.exponentialRampToValueAtTime(0.0006, t0 + 0.55);
    src.connect(lp).connect(ng).connect(master);
    src.start(t0);
    src.stop(t0 + 0.7);
  };
  impact(5.0, 0.16);
  impact(16.25, 0.22);

  /* 上升音：为 11.25 卡片段做期待 */
  {
    const t0 = 9.9, t1 = 11.3;
    const src = noiseSrc();
    const bp = oac.createBiquadFilter();
    bp.type = 'bandpass';
    bp.Q.value = 2.2;
    bp.frequency.setValueAtTime(420, t0);
    bp.frequency.exponentialRampToValueAtTime(3600, t1);
    const g = oac.createGain();
    g.gain.setValueAtTime(0, t0);
    g.gain.linearRampToValueAtTime(0.045, t1 - 0.1);
    g.gain.exponentialRampToValueAtTime(0.0008, t1 + 0.25);
    src.connect(bp).connect(g).connect(master);
    src.start(t0);
    src.stop(t1 + 0.3);
  }

  /* 品牌后的星点铃音 */
  const bell = (t0, f, amp) => {
    const osc = oac.createOscillator();
    osc.type = 'sine';
    osc.frequency.value = f;
    const g = oac.createGain();
    g.gain.setValueAtTime(0, t0);
    g.gain.linearRampToValueAtTime(amp, t0 + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0004, t0 + 1.6);
    const pan = oac.createStereoPanner();
    pan.pan.value = (f % 3) - 1;
    osc.connect(g).connect(pan).connect(master);
    osc.start(t0);
    osc.stop(t0 + 1.7);
  };
  bell(17.5, 880, 0.028);
  bell(18.12, 1318.5, 0.018);
  bell(18.74, 1760, 0.012);

  const buf = await oac.startRendering();

  // 归一化 + 首尾淡入淡出
  let peak = 0;
  for (let c = 0; c < buf.numberOfChannels; c++) {
    const d = buf.getChannelData(c);
    for (let i = 0; i < d.length; i++) peak = Math.max(peak, Math.abs(d[i]));
  }
  const k = peak > 0 ? 0.88 / peak : 1;
  const fadeIn = Math.floor(SR * 0.06);
  const fadeOut = Math.floor(SR * 0.9);
  for (let c = 0; c < buf.numberOfChannels; c++) {
    const d = buf.getChannelData(c);
    for (let i = 0; i < d.length; i++) {
      let v = d[i] * k;
      if (i < fadeIn) v *= i / fadeIn;
      const tail = d.length - i;
      if (tail < fadeOut) v *= tail / fadeOut;
      d[i] = v;
    }
  }
  return buf;
}

/* ------------------------------------------------------------ 分析部分 */

const HOP = 256;
const FRAME = 1024;

function rmsEnvelope(buf) {
  const n = buf.length;
  const frames = Math.floor((n - FRAME) / HOP) + 1;
  const env = new Float32Array(frames);
  const chans = [];
  for (let c = 0; c < buf.numberOfChannels; c++) chans.push(buf.getChannelData(c));
  for (let i = 0; i < frames; i++) {
    const off = i * HOP;
    let sum = 0;
    for (let j = 0; j < FRAME; j++) {
      let v = 0;
      for (let c = 0; c < chans.length; c++) v += chans[c][off + j];
      v /= chans.length;
      sum += v * v;
    }
    env[i] = Math.sqrt(sum / FRAME);
  }
  return env;
}

function percentile(arr, p) {
  const a = Array.from(arr).sort((x, y) => x - y);
  return a[Math.min(a.length - 1, Math.floor(a.length * p))] || 0;
}

/** 真实分析：能量包络、起音包络、BPM 自相关、拍点相位、能量段落 */
export function analyze(buf, designBpm = BPM) {
  const env = rmsEnvelope(buf);
  const fps = SR / HOP; // 帧率 ≈ 187.5
  const p95 = percentile(env, 0.95) || 1;
  const norm = Float32Array.from(env, (v) => Math.min(1, v / p95));

  // 起音强度
  const onset = new Float32Array(norm.length);
  for (let i = 1; i < norm.length; i++) onset[i] = Math.max(0, norm[i] - norm[i - 1]);

  // BPM：梳状滤波（comb filter）扫描，避免自相关常见的倍频误判
  // 对每个候选 BPM，取一个相位，把起音能量按周期累加；
  // 再乘一个轻微的先验（100 BPM 附近权重最高），防止 1/2、2x 抢跑。
  const combAt = (bpm, phase) => {
    const period = (60 / bpm) * fps;
    let s = 0, n = 0;
    for (let x = phase; x < onset.length; x += period) {
      const i = Math.round(x);
      if (i < onset.length) {
        s += Math.max(onset[i] || 0, onset[i - 1] || 0, onset[i + 1] || 0);
        n++;
      }
    }
    return n >= 6 ? s / n : -1;
  };
  let best = { bpm: designBpm, phase: 0, score: -1 };
  const combCache = new Map();
  const combOf = (bpm) => {
    const key = bpm.toFixed(2);
    if (combCache.has(key)) return combCache.get(key);
    const period = (60 / bpm) * fps;
    let top = 0;
    for (let ph = 0; ph < period; ph += Math.max(1, period / 24)) {
      const v = combAt(bpm, ph);
      if (v > top) top = v;
    }
    combCache.set(key, top);
    return top;
  };
  for (let bpm = 70; bpm <= 170; bpm += 0.5) {
    const period = (60 / bpm) * fps;
    const prior = Math.exp(-0.5 * Math.pow(Math.log2(bpm / 100) / 0.38, 2));
    const half = 0.38 * combOf(bpm / 2); // 谐波项：半速有能量说明这是正拍
    for (let ph = 0; ph < period; ph += Math.max(1, period / 24)) {
      const raw = combAt(bpm, ph);
      if (raw < 0) continue;
      const score = (raw + half) * prior;
      if (score > best.score) best = { bpm, phase: ph, score };
    }
  }
  // 在最优解附近再做一次细扫
  const b0 = best.bpm;
  for (let bpm = b0 - 0.6; bpm <= b0 + 0.6; bpm += 0.05) {
    const period = (60 / bpm) * fps;
    const prior = Math.exp(-0.5 * Math.pow(Math.log2(bpm / 100) / 0.38, 2));
    const half = 0.38 * combOf(bpm / 2);
    for (let ph = Math.max(0, best.phase - 2); ph < best.phase + 2; ph += 0.5) {
      const raw = combAt(bpm, ph);
      if (raw < 0) continue;
      const score = (raw + half) * prior;
      if (score > best.score) best = { bpm, phase: ph, score };
    }
  }
  const period = (60 / best.bpm) * fps;
  let bestPhase = best.phase, bestSum = -1;
  for (let ph = 0; ph < period; ph += 0.5) {
    let s = 0, cnt = 0;
    for (let x = ph; x < norm.length; x += period) {
      const i = Math.round(x);
      if (i < norm.length) { s += norm[i]; cnt++; }
    }
    if (cnt && s / cnt > bestSum) { bestSum = s / cnt; bestPhase = ph; }
  }
  const offset = bestPhase / fps;

  // 能量段落突变点
  const sections = [];
  const winN = Math.round(fps * 0.35);
  let prevAvg = 0;
  for (let i = winN; i < norm.length - winN; i += winN) {
    let a = 0;
    for (let j = i - winN; j < i + winN; j++) a += norm[j];
    a /= winN * 2;
    if (i > winN * 2 && Math.abs(a - prevAvg) > 0.10) {
      sections.push({
        t: +(i / fps).toFixed(2),
        type: a > prevAvg ? 'rise' : 'drop',
        energy: +a.toFixed(3),
      });
    }
    prevAvg = a;
  }

  // 峰峰值 / RMS
  let peak = 0, sum = 0, count = 0;
  for (let c = 0; c < buf.numberOfChannels; c++) {
    const d = buf.getChannelData(c);
    for (let i = 0; i < d.length; i++) { peak = Math.max(peak, Math.abs(d[i])); sum += d[i] * d[i]; count++; }
  }
  const rms = Math.sqrt(sum / count);
  const db = (v) => +(20 * Math.log10(Math.max(v, 1e-8))).toFixed(2);

  // 拍点列表
  const beats = [];
  for (let t = offset; t < buf.duration - 0.05; t += 60 / best.bpm) beats.push(+t.toFixed(3));

  return {
    duration: +buf.duration.toFixed(3),
    sampleRate: buf.sampleRate,
    channels: buf.numberOfChannels,
    peak,
    peakDb: db(peak),
    rms,
    rmsDb: db(rms),
    bpm: +best.bpm.toFixed(2),
    designBpm,
    bpmDelta: +(best.bpm - designBpm).toFixed(2),
    beatPeriod: +(60 / best.bpm).toFixed(4),
    offset: +offset.toFixed(4),
    beats,
    beatCount: beats.length,
    sections: sections.slice(0, 12),
    envFps: +fps.toFixed(2),
    env,
    norm,
  };
}

/* ------------------------------------------------------------ 对外接口 */

export function envAt(t) {
  const a = AUDIO.analysis;
  if (!a || !a.norm) return 0;
  const x = (t + AUDIO.trimStart) * a.envFps;
  const i = Math.floor(x);
  if (i < 0 || i >= a.norm.length - 1) return 0;
  const f = x - i;
  return a.norm[i] * (1 - f) + a.norm[i + 1] * f;
}

/** 真实拍点脉冲：离最近一拍越近越亮 */
export function kickAt(t) {
  const a = AUDIO.analysis;
  if (!a) return 0;
  const period = a.beatPeriod;
  const rel = ((t + AUDIO.trimStart - a.offset) % period + period) % period;
  return Math.exp(-rel / (period * 0.22));
}

export function beatGrid() {
  const a = AUDIO.analysis;
  if (!a) return [];
  const period = 60 / a.bpm;
  const out = [];
  // 把缓冲区里的拍点换算成影片时间（扣掉 trimStart）
  const first = a.offset + Math.ceil((AUDIO.trimStart - a.offset) / period) * period;
  for (let bt = first; bt - AUDIO.trimStart < CONFIG.DUR; bt += period) {
    const t = bt - AUDIO.trimStart;
    if (t >= 0) out.push(+t.toFixed(3));
  }
  return out;
}

/** 把一段已解码音频接入：分析 + 标记就绪 */
function adoptBuffer(buf, source, onStatus) {
  const analysis = analyze(buf, CONFIG.BEAT.bpmHint);
  AUDIO.buffer = buf;
  AUDIO.analysis = analysis;
  AUDIO.source = source;
  AUDIO.trimStart = CONFIG.AUDIO.trimStart || 0;
  AUDIO.ready = true;
  if (onStatus) onStatus(`已载入 ${AUDIO.title || source} · ${analysis.bpm} BPM`);
  try {
    window.dispatchEvent(new CustomEvent('de:bgm', { detail: { ...AUDIO } }));
  } catch (e) { /* 非浏览器环境忽略 */ }
  return AUDIO;
}

/** 运行期拖入 / 选择音频文件 */
export async function loadBgmFile(file) {
  const ab = await file.arrayBuffer();
  const actx = new (window.AudioContext || window.webkitAudioContext)();
  const buf = await actx.decodeAudioData(ab);
  await actx.close();
  return adoptBuffer(buf, 'file');
}

/** 优先加载用户 BGM；按 mode 决定静音 / 用文件 / 用合成占位 */
export async function initAudio(onStatus = () => {}) {
  const cfg = CONFIG.AUDIO || {};
  AUDIO.mode = cfg.mode || 'off';
  AUDIO.title = cfg.title || '';
  AUDIO.artist = cfg.artist || '';

  // 1) 强制静音：不合成、不加载，导出时也不写音轨
  if (AUDIO.mode === 'off') {
    AUDIO.buffer = null;
    AUDIO.analysis = null;
    AUDIO.source = 'none';
    AUDIO.trimStart = 0;
    AUDIO.ready = true;
    onStatus('静音模式 · 未接入 BGM');
    return AUDIO;
  }

  // 2) 合成占位垫乐
  if (AUDIO.mode === 'synth') {
    onStatus('正在合成 96 BPM 占位垫乐…');
    const buf = await synthesize(CONFIG.DUR);
    return adoptBuffer(buf, 'synth', onStatus);
  }

  // 3) auto / file：依次尝试 assets/bgm.*，没有就静音（不偷偷用合成音乐）
  const candidates = ['assets/bgm.mp3', 'assets/bgm.wav', 'assets/bgm.m4a', 'assets/bgm.ogg'];
  let buf = null;
  for (const url of candidates) {
    try {
      const res = await fetch(url, { cache: 'no-store' });
      if (!res.ok) continue;
      const ab = await res.arrayBuffer();
      if (ab.byteLength < 2048) continue;
      const actx = new (window.AudioContext || window.webkitAudioContext)();
      buf = await actx.decodeAudioData(ab);
      await actx.close();
      break;
    } catch (e) {
      // 继续尝试下一个格式
    }
  }

  if (!buf) {
    // auto/file 都没找到文件：退到静音，并明确告知（auto 模式不弹提示，状态栏已写明）
    AUDIO.buffer = null;
    AUDIO.analysis = null;
    AUDIO.source = 'none';
    AUDIO.ready = true;
    const msg = `未找到 ${cfg.title || 'BGM'} 的音频文件 → 已静音`;
    onStatus(msg);
    if (AUDIO.mode === 'file') {
      try {
        window.dispatchEvent(new CustomEvent('de:bgm-missing', { detail: { message: msg } }));
      } catch (e) { /* ignore */ }
    }
    return AUDIO;
  }

  return adoptBuffer(buf, 'file', onStatus);
}

/** 把 AudioBuffer 切成 AudioData 喂给 AudioEncoder（不足 DUR 补静音） */
export async function encodeAudio(buffer, onChunk, bitrate = 192000, startOffset = 0, duration = null, env = {}) {
  const enc = new AudioEncoder({
    output: (chunk, meta) => onChunk(chunk, meta),
    error: (e) => { throw new Error('AudioEncoder: ' + e.message); },
  });
  enc.configure({
    codec: 'mp4a.40.2',
    sampleRate: buffer.sampleRate,
    numberOfChannels: buffer.numberOfChannels,
    bitrate,
  });

  const N = 1024;
  const sr = buffer.sampleRate;
  const chans = [];
  for (let c = 0; c < buffer.numberOfChannels; c++) chans.push(buffer.getChannelData(c));

  const gain = env.gain == null ? 1 : env.gain;
  const fadeIn = env.fadeIn || 0;
  const fadeOut = env.fadeOut || 0;

  const startFrame = Math.round(startOffset * sr);
  const durSec = duration == null ? (buffer.length - startFrame) / sr : duration;
  const totalFrames = Math.max(0, Math.round(durSec * sr));

  for (let off = 0; off < totalFrames; off += N) {
    const frames = Math.min(N, totalFrames - off);
    const inter = new Float32Array(frames * chans.length);
    for (let i = 0; i < frames; i++) {
      const src = startFrame + off + i;
      // 响度 + 首尾淡入淡出（避免直接切歌造成的爆音 / 断头）
      const tOut = (off + i) / sr;
      let g = gain;
      if (fadeIn > 0 && tOut < fadeIn) g *= tOut / fadeIn;
      if (fadeOut > 0 && tOut > durSec - fadeOut) g *= Math.max(0, (durSec - tOut) / fadeOut);
      for (let c = 0; c < chans.length; c++) {
        inter[i * chans.length + c] = src < buffer.length ? chans[c][src] * g : 0;
      }
    }
    const ad = new AudioData({
      format: 'f32',            // 交错排列，必须与下面的 inter 布局一致
      sampleRate: sr,
      numberOfFrames: frames,
      numberOfChannels: chans.length,
      timestamp: Math.round((off / sr) * 1e6),
      data: inter,
    });
    enc.encode(ad);
    ad.close();
    if (enc.encodeQueueSize > 40) await new Promise((r) => setTimeout(r, 0));
  }
  await enc.flush();
  enc.close();
}
