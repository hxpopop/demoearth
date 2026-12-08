/**
 * 导出与质检
 * ---------------------------------------------------------------
 * exportMP4()     : 逐帧 render(t) → VideoEncoder(H.264) + AudioEncoder(AAC) → MP4
 * captureFrames() : 指定时间点截图，用于关键帧检查
 * checkDeterminism(): 同一 t 渲染两次，逐像素比较
 * contactSheet()  : 把多帧拼成一张检查图
 */
import { Muxer, ArrayBufferTarget } from '../vendor/mp4-muxer.mjs';
import { CONFIG } from './config.js';
import { render } from './render.js';
import { encodeAudio } from './audio.js';

const W = CONFIG.W, H = CONFIG.H;

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return c;
}

const CODECS = [
  { codec: 'avc1.640028', muxer: 'avc', label: 'H.264 High@4.0' },
  { codec: 'avc1.4d0028', muxer: 'avc', label: 'H.264 Main@4.0' },
  { codec: 'avc1.42E028', muxer: 'avc', label: 'H.264 Baseline@4.0' },
];
const CODECS_4K = [
  { codec: 'avc1.640034', muxer: 'avc', label: 'H.264 High@5.2' },
  { codec: 'avc1.640033', muxer: 'avc', label: 'H.264 High@5.1' },
  { codec: 'hvc1.1.6.L153.B0', muxer: 'hevc', label: 'HEVC Main' },
];

async function pickCodec(w, h, fps) {
  const list = w >= 3000 ? CODECS_4K : CODECS;
  for (const c of list) {
    try {
      const r = await VideoEncoder.isConfigSupported({
        codec: c.codec, width: w, height: h, bitrate: CONFIG.EXPORT.videoBitrate, framerate: fps,
      });
      if (r.supported) return c;
    } catch (e) { /* 继续下一个 */ }
  }
  return null;
}

/**
 * 逐帧导出 MP4
 * @param {object} o {canvas, scale, fps, dur, audioBuffer, onProgress}
 */
export async function exportMP4(o = {}) {
  const canvas = o.canvas;
  const scale = o.scale || 1;
  const fps = o.fps || CONFIG.FPS;
  const dur = o.dur || CONFIG.DUR;
  const bitrate = o.videoBitrate || CONFIG.EXPORT.videoBitrate * (scale >= 2 ? 2.6 : 1);
  const t0 = performance.now();

  const vw = Math.round(W * scale);
  const vh = Math.round(H * scale);

  const codec = await pickCodec(vw, vh, fps);
  if (!codec) throw new Error('当前浏览器没有可用的视频编码器（WebCodecs H.264 不可用）');

  const oldW = canvas.width, oldH = canvas.height;
  canvas.width = vw;
  canvas.height = vh;
  const ctx = canvas.getContext('2d', { alpha: false });

  const muxer = new Muxer({
    target: new ArrayBufferTarget(),
    video: { codec: codec.muxer, width: vw, height: vh, frameRate: fps },
    audio: o.audioBuffer
      ? { codec: 'aac', sampleRate: o.audioBuffer.sampleRate, numberOfChannels: o.audioBuffer.numberOfChannels }
      : undefined,
    fastStart: 'in-memory',
    firstTimestampBehavior: 'offset',
  });

  // ---- 音频先写完（数据量小，便于统一时间轴） ----
  if (o.audioBuffer) {
    await encodeAudio(
      o.audioBuffer,
      (chunk, meta) => muxer.addAudioChunk(chunk, meta),
      CONFIG.EXPORT.audioBitrate,
      o.audioStart || 0,
      dur,
      {
        gain: o.audioGain != null ? o.audioGain : (CONFIG.AUDIO.gain || 1),
        fadeIn: o.audioFadeIn ?? CONFIG.AUDIO.fadeIn ?? 0,
        fadeOut: o.audioFadeOut ?? CONFIG.AUDIO.fadeOut ?? 0,
      }
    );
  }

  // ---- 视频 ----
  let encErr = null;
  let chunkCount = 0;
  const encoder = new VideoEncoder({
    output: (chunk, meta) => {
      chunkCount++;
      muxer.addVideoChunk(chunk, meta);
    },
    error: (e) => { encErr = e; },
  });
  encoder.configure({
    codec: codec.codec,
    width: vw,
    height: vh,
    bitrate,
    framerate: fps,
    latencyMode: 'quality',
  });

  const total = Math.round(dur * fps);
  const keyEvery = Math.round(fps * CONFIG.EXPORT.keyFrameEvery);
  const frameDur = Math.round(1e6 / fps);
  const fx = o.fx || null;

  for (let i = 0; i < total; i++) {
    if (encErr) break;
    const t = i / fps;
    if (o.renderFrame) await o.renderFrame(ctx, t, { scale, fx });
    else render(ctx, t, { scale, fx });
    const vf = new VideoFrame(canvas, {
      timestamp: Math.round((i * 1e6) / fps),
      duration: frameDur,
    });
    encoder.encode(vf, { keyFrame: i % keyEvery === 0 });
    vf.close();

    while (encoder.encodeQueueSize > 6) {
      await new Promise((r) => setTimeout(r, 0));
      if (encErr) break;
    }
    if (o.onProgress && (i % 5 === 0 || i === total - 1)) {
      o.onProgress({ frame: i + 1, total, phase: 'video' });
    }
  }

  await encoder.flush();
  encoder.close();
  if (encErr) throw encErr;

  muxer.finalize();
  const buffer = muxer.target.buffer;

  canvas.width = oldW;
  canvas.height = oldH;

  const blob = new Blob([buffer], { type: 'video/mp4' });
  return {
    blob,
    buffer,
    bytes: blob.size,
    frames: total,
    chunks: chunkCount,
    width: vw,
    height: vh,
    fps,
    ms: Math.round(performance.now() - t0),
    codec: codec.label,
    hasAudio: !!o.audioBuffer,
  };
}

/* ------------------------------------------------------------------ 截图 */

export function renderToCanvas(t, scale = 1) {
  const c = makeCanvas(W * scale, H * scale);
  const ctx = c.getContext('2d', { alpha: false });
  render(ctx, t, { scale });
  return c;
}

/** 渲染单帧并返回 jpeg dataURL */
export function frameDataURL(t, quality = 0.94, scale = 1) {
  const c = renderToCanvas(t, scale);
  return c.toDataURL('image/jpeg', quality);
}

/** 把若干时间点拼成一张检查图（2 行 × 3 列） */
export function contactSheet(times, cols = 3, cellW = 640) {
  const cellH = Math.round((cellW * H) / W);
  const rows = Math.ceil(times.length / cols);
  const pad = 12;
  const c = makeCanvas(cols * cellW + pad * (cols + 1), rows * cellH + pad * (rows + 1) + rows * 22);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#0b0e13';
  ctx.fillRect(0, 0, c.width, c.height);
  times.forEach((t, i) => {
    const col = i % cols, row = Math.floor(i / cols);
    const x = pad + col * (cellW + pad);
    const y = pad + row * (cellH + pad + 22);
    const f = renderToCanvas(t, 1);
    ctx.drawImage(f, x, y, cellW, cellH);
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.font = '13px Consolas, monospace';
    ctx.fillText(`t = ${t.toFixed(2)}s`, x + 2, y + cellH + 17);
  });
  return c;
}

/** 确定性检查：同一 t 渲染两次，逐像素比较 */
export function checkDeterminism(times = [0.5, 5, 10, 15, 19.5]) {
  const results = [];
  for (const t of times) {
    const a = renderToCanvas(t, 1);
    const b = renderToCanvas(t, 1);
    const da = a.getContext('2d').getImageData(0, 0, W, H).data;
    const db = b.getContext('2d').getImageData(0, 0, W, H).data;
    let diff = 0, maxDiff = 0;
    for (let i = 0; i < da.length; i += 4) {
      const d = Math.abs(da[i] - db[i]) + Math.abs(da[i + 1] - db[i + 1]) + Math.abs(da[i + 2] - db[i + 2]);
      if (d > 0) { diff++; maxDiff = Math.max(maxDiff, d); }
    }
    results.push({ t, diffPixels: diff, maxChannelSum: maxDiff, identical: diff === 0 });
  }
  return results;
}

/** 越界检查：四边 2px 是否存在异常亮块（可捕获飞出画面的元素） */
export function edgeCheck(times) {
  const out = [];
  for (const t of times) {
    const c = renderToCanvas(t, 1);
    const d = c.getContext('2d').getImageData(0, 0, W, H).data;
    const sample = (x, y) => {
      const i = (y * W + x) * 4;
      return (d[i] + d[i + 1] + d[i + 2]) / 3;
    };
    let max = 0, sum = 0, n = 0;
    for (let x = 0; x < W; x += 4) {
      for (const y of [1, 2, H - 3, H - 2]) { const v = sample(x, y); max = Math.max(max, v); sum += v; n++; }
    }
    for (let y = 0; y < H; y += 4) {
      for (const x of [1, 2, W - 3, W - 2]) { const v = sample(x, y); max = Math.max(max, v); sum += v; n++; }
    }
    out.push({ t, edgeMaxLuma: +max.toFixed(1), edgeMeanLuma: +(sum / n).toFixed(1) });
  }
  return out;
}

/** 保存：优先写回本地服务器（out/），否则触发浏览器下载 */
export async function saveBlob(blob, name) {
  try {
    const buf = new Uint8Array(await blob.arrayBuffer());
    let bin = '';
    const CH = 0x8000;
    for (let i = 0; i < buf.length; i += CH) {
      bin += String.fromCharCode.apply(null, buf.subarray(i, i + CH));
    }
    const res = await fetch('/__save', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, base64: btoa(bin) }),
    });
    const j = await res.json();
    if (j.ok) return { saved: 'server', path: j.path, bytes: j.bytes };
  } catch (e) {
    // 没有本地服务器就走下载
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  return { saved: 'download', path: name, bytes: blob.size };
}

/** 截图落盘（QA 用） */
export async function postFrame(name, dataURL) {
  try {
    const res = await fetch('/__frame', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, dataURL }),
    });
    return await res.json();
  } catch (e) {
    return { ok: false, error: String(e) };
  }
}
