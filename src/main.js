/**
 * 播放器 / 交互 / 导出调度
 * 预览时 t 来自音频时钟（音画同步），暂停时 t 由拖动或 URL 参数决定。
 */
import { CONFIG, BRAND } from './config.js';
import { render } from './render.js';
import { ASSETS } from './assets.js';
import { AUDIO, envAt, kickAt, beatGrid, loadBgmFile } from './audio.js';
import {
  exportMP4, saveBlob, contactSheet, frameDataURL, postFrame,
  checkDeterminism, edgeCheck, renderToCanvas,
} from './export.js';

const $ = (id) => document.getElementById(id);
const canvas = $('cv');
const ctx = canvas.getContext('2d', { alpha: false });
const params = new URLSearchParams(location.search);
const fx = { env: envAt, kick: kickAt };

let ready = false;
let playing = false;
let exporting = false;
let t = 0;
let actx = null, gainNode = null, srcNode = null, audioZero = 0, perfZero = 0;
let dirty = true;

/* ------------------------------------------------------------ 启动 */

function toast(msg, ms = 2600) {
  const el = $('toast');
  el.textContent = msg;
  el.classList.add('on');
  clearTimeout(toast._t);
  toast._t = setTimeout(() => el.classList.remove('on'), ms);
}

function setStatus() {
  const a = AUDIO.analysis;
  const el = $('status');
  if (!a) {
    el.innerHTML = [
      '<b>静音</b>',
      CONFIG.AUDIO.title ? `待接入：${CONFIG.AUDIO.title}` : '未接入 BGM',
      CONFIG.AUDIO.artist ? CONFIG.AUDIO.artist : '把音频拖进窗口即可载入',
      `${CONFIG.W}×${CONFIG.H} · ${CONFIG.FPS}fps`,
    ].join('<br>');
    return;
  }
  const src = AUDIO.source === 'file' ? (AUDIO.title || '用户 BGM') : '合成垫乐';
  el.innerHTML = [
    `${src}`,
    AUDIO.artist ? AUDIO.artist : '',
    `BPM <b>${a.bpm}</b> · 偏移 ${a.offset}s${AUDIO.trimStart ? ` · 截取 ${AUDIO.trimStart}s` : ''}`,
    `峰值 <b>${a.peakDb} dBFS</b> · RMS ${a.rmsDb} dBFS`,
  ].filter(Boolean).join('<br>');
}

async function boot() {
  // 先把 URL 参数处理掉：截图/自动化时即使音频加载慢，画面也能立刻定帧
  const shot = params.get('shot');
  const q = parseFloat(shot != null ? shot : params.get('t'));
  t = Number.isFinite(q) ? Math.max(0, Math.min(CONFIG.DUR - 0.001, q)) : 0;
  if (params.get('ui') === '0' || shot != null) {
    $('bar').style.display = 'none';
    $('brandTag').style.display = 'none';
    $('status').style.display = 'none';
  }
  if (params.get('audio') === 'off' || shot != null) CONFIG.AUDIO.mode = 'off';

  try {
    await ASSETS.preload((s) => { $('status').innerHTML = '<b>' + s + '</b>'; });
  } catch (e) {
    console.warn('素材预加载失败，将以无声方式预览：', e);
  }
  setStatus();
  buildTrackMarks();
  $('tTotal').textContent = fmt(CONFIG.DUR);

  ready = true;
  draw();
  requestAnimationFrame(tick);

  if (params.get('autoplay') === '1') play();

  window.DE._resolveReady && window.DE._resolveReady();
}

/* ------------------------------------------------------------ 播放 */

function ensureCtx() {
  if (!actx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    actx = new AC();
    gainNode = actx.createGain();
    gainNode.gain.value = (CONFIG.AUDIO && CONFIG.AUDIO.gain) || 0.92;
    gainNode.connect(actx.destination);
  }
  return actx;
}

function stopNode() {
  if (srcNode) {
    try { srcNode.stop(); } catch (e) { /* 已停止 */ }
    try { srcNode.disconnect(); } catch (e) { /* ignore */ }
    srcNode = null;
  }
}

function startAudio(from) {
  if (!AUDIO.buffer) return;
  ensureCtx();
  if (actx.state === 'suspended') actx.resume();
  stopNode();
  const startAt = AUDIO.trimStart + Math.max(0, from);
  if (startAt >= AUDIO.buffer.duration - 0.02) return;
  srcNode = actx.createBufferSource();
  srcNode.buffer = AUDIO.buffer;
  srcNode.connect(gainNode);
  srcNode.start(0, startAt);
  audioZero = actx.currentTime - from;
}

function currentTime() {
  if (actx && AUDIO.buffer) return actx.currentTime - audioZero;
  return performance.now() / 1000 - perfZero;
}

function play() {
  if (exporting) return;
  if (t >= CONFIG.DUR - 0.02) t = 0;
  playing = true;
  perfZero = performance.now() / 1000 - t;
  startAudio(t);
  setPlayIcon(true);
}

function pause() {
  playing = false;
  stopNode();
  setPlayIcon(false);
}

function toggle() { playing ? pause() : play(); }

function seek(v) {
  t = Math.max(0, Math.min(CONFIG.DUR - 0.001, v));
  if (playing) {
    perfZero = performance.now() / 1000 - t;
    startAudio(t);
  }
  dirty = true;
  draw();
}

function setPlayIcon(isPlaying) {
  $('playIcon').setAttribute('d', isPlaying ? 'M4 2.6h3v10.8H4zM9 2.6h3v10.8H9z' : 'M4 2.6v10.8L13 8z');
}

function tick() {
  if (playing && !exporting) {
    t = currentTime();
    if (t >= CONFIG.DUR - 0.001) {
      t = CONFIG.DUR - 0.001;
      pause();
    }
    draw();
  } else if (dirty) {
    draw();
    dirty = false;
  }
  requestAnimationFrame(tick);
}

function draw() {
  render(ctx, t, { scale: 1, fx });
  updateBar();
}

function fmt(sec) {
  const m = Math.floor(sec / 60);
  const s = sec - m * 60;
  return `${String(m).padStart(2, '0')}:${s.toFixed(1).padStart(4, '0')}`;
}

function updateBar() {
  $('tNow').textContent = fmt(t);
  const p = (t / CONFIG.DUR) * 100;
  $('fill').style.width = p + '%';
  $('head').style.left = p + '%';
}

/* ------------------------------------------------------------ 时间轴刻度 */

function buildTrackMarks() {
  const track = $('track');
  track.querySelectorAll('.beat,.mark,.tick').forEach((n) => n.remove());
  const beats = beatGrid();
  for (const b of beats) {
    if (b <= 0.01) continue;
    const d = document.createElement('div');
    d.className = 'beat';
    d.style.left = (b / CONFIG.DUR) * 100 + '%';
    track.appendChild(d);
  }
  for (const m of [5, 11, 20, 26.25, 30]) {
    const d = document.createElement('div');
    d.className = 'mark';
    d.title = m + 's';
    d.style.left = (m / CONFIG.DUR) * 100 + '%';
    track.appendChild(d);
  }
  // 每秒长刻度
  for (let s = 0; s <= CONFIG.DUR; s++) {
    const d = document.createElement('div');
    d.className = 'tick';
    d.style.left = (s / CONFIG.DUR) * 100 + '%';
    track.appendChild(d);
  }
}

/* ------------------------------------------------------------ 导出 */

function modalOpen(title, desc) {
  $('mTitle').textContent = title;
  $('mDesc').textContent = desc;
  $('pfill').style.width = '0%';
  $('pframe').textContent = '0 / 0';
  $('ptime').textContent = '—';
  $('mClose').disabled = true;
  $('mHint').textContent = '';
  $('modal').classList.add('on');
}

function modalClose() { $('modal').classList.remove('on'); }

async function runExport() {
  if (exporting) return;
  exporting = true;
  pause();
  const scale = $('q').value === '2160' ? 2 : 1;
  const cols = scale === 2 ? 3840 : 1920;
  modalOpen('正在导出视频', `${cols}×${cols / 16 * 9} · 请保持本页面在前台。`);
  $('exp').disabled = true;

  const t0 = performance.now();
  try {
    const r = await exportMP4({
      canvas, scale, fps: CONFIG.FPS, dur: CONFIG.DUR,
      audioBuffer: AUDIO.buffer, audioStart: AUDIO.trimStart, fx,
      onProgress: ({ frame, total }) => {
        $('pfill').style.width = (frame / total) * 100 + '%';
        $('pframe').textContent = `${frame} / ${total}`;
        const el = (performance.now() - t0) / 1000;
        $('ptime').textContent = `${el.toFixed(1)}s · 剩余约 ${Math.max(0, (el / frame) * (total - frame)).toFixed(0)}s`;
      },
    });

    const saved = await saveBlob(r.blob, `DemoEarth_${CONFIG.DUR}s_${r.height}p${r.fps}.mp4`);
    $('pfill').style.width = '100%';
    $('mTitle').textContent = '导出完成';
    $('mDesc').textContent = `${r.width}×${r.height} · ${r.fps}fps · ${(r.bytes / 1048576).toFixed(2)} MB · ${r.codec}${r.hasAudio ? ' · AAC 音轨' : ' · 无音轨'}`;
    $('mHint').textContent = saved.saved === 'server'
      ? `已写入 ${saved.path}`
      : `已通过浏览器下载：${saved.path}`;
    $('ptime').textContent = `${(r.ms / 1000).toFixed(1)}s`;
    $('mClose').disabled = false;
    window.__LAST_EXPORT__ = {
      bytes: r.bytes, width: r.width, height: r.height, fps: r.fps,
      ms: r.ms, path: saved.path, codec: r.codec, hasAudio: r.hasAudio, frames: r.frames,
    };
    toast(`导出完成 · ${(r.bytes / 1048576).toFixed(1)} MB`);
  } catch (e) {
    console.error(e);
    $('mTitle').textContent = '导出失败';
    $('mDesc').textContent = String(e && e.message ? e.message : e);
    $('mHint').textContent = '可先用 1080p 重试；若仍失败，说明当前浏览器缺少 H.264 编码器，可改用 Chrome/Edge 最新版。';
    $('mClose').disabled = false;
    window.__LAST_EXPORT__ = { error: String(e) };
  } finally {
    exporting = false;
    $('exp').disabled = false;
    canvas.width = CONFIG.W;
    canvas.height = CONFIG.H;
    draw();
  }
}

/* ------------------------------------------------------------ QA */

const QA_TIMES = [0.5, 5, 10, 15, 20.8, 24.6, 28.6, 33.6];

async function runQA() {
  toast('正在渲染关键帧…', 6000);
  const out = [];
  for (const tt of QA_TIMES) {
    const url = frameDataURL(tt, 0.94, 1);
    const r = await postFrame(`qa_${tt.toFixed(2)}.jpg`, url);
    out.push({ t: tt, saved: r && r.ok, path: r && r.path });
  }
  const sheet = contactSheet(QA_TIMES, 3, 620);
  await postFrame('qa_sheet.jpg', sheet.toDataURL('image/jpeg', 0.92));
  const det = checkDeterminism(QA_TIMES);
  const edge = edgeCheck(QA_TIMES);
  window.__QA__ = { frames: out, determinism: det, edges: edge };
  toast(det.every((d) => d.identical) ? '关键帧已保存，重复渲染一致' : '关键帧已保存，但存在不一致帧');
}

/* ------------------------------------------------------------ BGM 接入 */

async function applyBgm(file) {
  toast('正在解析音频…', 8000);
  try {
    await loadBgmFile(file);
    AUDIO.title = file.name.replace(/\.[^.]+$/, '');
    if (!AUDIO.artist) AUDIO.artist = CONFIG.AUDIO.artist;
    pause();
    buildTrackMarks();
    setStatus();
    draw();
    const bpm = AUDIO.analysis ? AUDIO.analysis.bpm : '?';
    toast(`已接入 ${AUDIO.title} · 实测 ${bpm} BPM`, 4200);
  } catch (err) {
    console.error(err);
    toast('音频解析失败：' + (err && err.message ? err.message : err), 5200);
  }
}

/** 让 target 秒正好落在一拍上：只挪音频的起点，不动画面 */
function alignBrand(target = 16.25) {
  const a = AUDIO.analysis;
  if (!a || !AUDIO.buffer) return null;
  const period = 60 / a.bpm;
  let trim = ((a.offset - target) % period + period) % period;
  const maxTrim = Math.max(0, AUDIO.buffer.duration - CONFIG.DUR);
  if (trim > maxTrim) trim = trim % Math.max(0.001, maxTrim + 0.001);
  AUDIO.trimStart = +trim.toFixed(3);
  CONFIG.AUDIO.trimStart = AUDIO.trimStart;
  if (playing) startAudio(t);
  buildTrackMarks();
  setStatus();
  draw();
  return {
    trimStart: AUDIO.trimStart,
    filmBeatAt: target,                              // 影片时间的拍点
    bufferBeatAt: +(target + trim).toFixed(3),        // 对应歌曲里的位置
    bpm: a.bpm,
  };
}

/* ------------------------------------------------------------ 事件 */

$('play').addEventListener('click', toggle);
$('exp').addEventListener('click', runExport);
$('qa').addEventListener('click', runQA);
$('bgm').addEventListener('click', () => $('bgmFile').click());
$('bgmFile').addEventListener('change', async (e) => {
  const f = e.target.files && e.target.files[0];
  e.target.value = '';
  if (f) await applyBgm(f);
});
$('mClose').addEventListener('click', modalClose);
$('q').addEventListener('change', () => {
  $('q').blur();
});

const track = $('track');
function seekFromEvent(e) {
  const r = track.getBoundingClientRect();
  const p = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width));
  seek(p * CONFIG.DUR);
}
let dragging = false;
track.addEventListener('pointerdown', (e) => {
  dragging = true;
  track.setPointerCapture(e.pointerId);
  seekFromEvent(e);
});
track.addEventListener('pointermove', (e) => { if (dragging) seekFromEvent(e); });
track.addEventListener('pointerup', (e) => { dragging = false; try { track.releasePointerCapture(e.pointerId); } catch (err) {} });

window.addEventListener('keydown', (e) => {
  if (e.target.tagName === 'SELECT') return;
  if (e.code === 'Space') { e.preventDefault(); toggle(); }
  else if (e.code === 'ArrowLeft') { e.preventDefault(); seek(t - 5); }
  else if (e.code === 'ArrowRight') { e.preventDefault(); seek(t + 5); }
  else if (e.code === 'KeyF') {
    const el = document.documentElement;
    if (document.fullscreenElement) document.exitFullscreen();
    else el.requestFullscreen && el.requestFullscreen();
  }
});

// 拖入音频即可换 BGM（只在本机解析）
let dragDepth = 0;
const isFileDrag = (e) => e.dataTransfer && Array.from(e.dataTransfer.types || []).indexOf('Files') >= 0;
window.addEventListener('dragenter', (e) => {
  if (!isFileDrag(e)) return;
  e.preventDefault();
  dragDepth++;
  $('drop').classList.add('on');
});
window.addEventListener('dragover', (e) => { if (isFileDrag(e)) e.preventDefault(); });
window.addEventListener('dragleave', (e) => {
  if (!isFileDrag(e)) return;
  dragDepth = Math.max(0, dragDepth - 1);
  if (!dragDepth) $('drop').classList.remove('on');
});
window.addEventListener('drop', async (e) => {
  if (!isFileDrag(e)) return;
  e.preventDefault();
  dragDepth = 0;
  $('drop').classList.remove('on');
  const f = e.dataTransfer.files && e.dataTransfer.files[0];
  if (f) await applyBgm(f);
});

window.addEventListener('de:bgm', () => { buildTrackMarks(); setStatus(); });
window.addEventListener('de:bgm-missing', (e) => { toast(e.detail.message, 5200); setStatus(); });

// 鼠标静止 2.6 秒自动收起控制条
let idleTimer = 0;
function wake() {
  $('bar').classList.remove('hide');
  $('brandTag').style.opacity = '1';
  $('status').style.opacity = '1';
  clearTimeout(idleTimer);
  idleTimer = setTimeout(() => {
    if (!playing) return;
    $('bar').classList.add('hide');
    $('brandTag').style.opacity = '0.18';
    $('status').style.opacity = '0';
  }, 2600);
}
window.addEventListener('mousemove', wake);
window.addEventListener('touchstart', wake, { passive: true });
wake();

/* ------------------------------------------------------------ 自动化接口 */

window.DE = {
  ready: false,
  _resolveReady: null,
  CONFIG,
  AUDIO,
  ASSETS,
  get t() { return t; },
  seek,
  play,
  pause,
  renderAt: (time, scale = 1) => renderToCanvas(time, scale),
  frameDataURL,
  contactSheet,
  checkDeterminism,
  edgeCheck,
  capture: runQA,
  export: runExport,
  exportRaw: (opts = {}) => exportMP4({
    canvas, scale: opts.scale || 1, fps: opts.fps || CONFIG.FPS,
    dur: opts.dur || CONFIG.DUR,
    audioBuffer: opts.silent ? null : AUDIO.buffer,
    audioStart: AUDIO.trimStart,
    fx,
    onProgress: opts.onProgress,
  }),
  loadBgm: applyBgm,
  alignBrand,
  setTrim: (v) => {
    AUDIO.trimStart = Math.max(0, v || 0);
    CONFIG.AUDIO.trimStart = AUDIO.trimStart;
    buildTrackMarks();
    setStatus();
    draw();
    return AUDIO.trimStart;
  },
  saveBlob,
  postFrame,
};
window.DE.readyPromise = new Promise((res) => { window.DE._resolveReady = res; });

boot().then(() => {
  window.DE.ready = true;
}).catch((e) => {
  console.error('boot failed', e);
  document.body.insertAdjacentHTML('beforeend',
    `<pre style="position:fixed;left:20px;top:20px;color:#ff9a9a;font:12px Consolas;z-index:99">启动失败：${e.message}</pre>`);
});
