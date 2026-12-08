/**
 * 数字星球：正交投影的经纬线 + 表面粒子 + 轨道粒子环
 * 全部由 t 与固定参数算出；粒子分布用整数哈希预生成，不含随机数。
 */
import { BRAND } from '../config.js';
import { TAU, clamp, lerp, rgba, hash } from './util.js';
import { drawGlow, drawSoftEllipse, rr } from './draw.js';

/* 表面粒子：斐波那契球面分布，视觉上均匀不结块 */
const GLOBE = (() => {
  const N = 1250;
  const ga = Math.PI * (3 - Math.sqrt(5));
  const out = [];
  for (let i = 0; i < N; i++) {
    const y = 1 - (i / (N - 1)) * 2;
    const rad = Math.sqrt(Math.max(0, 1 - y * y));
    const th = ga * i;
    const h1 = hash(i * 13 + 7);
    const h2 = hash(i * 31 + 3);
    const h3 = hash(i * 17 + 11);
    out.push({
      lat: Math.asin(y),
      lon: th,
      size: 0.7 + Math.pow(h1, 3.2) * 2.1,
      bright: 0.22 + Math.pow(h2, 1.7) * 0.95,
      warm: h3 > 0.935,
    });
  }
  return out;
})();

const TILT = -0.34;

/** 球面点 → 屏幕坐标（含自转与固定倾角） */
function project(lat, lon, rot, r, cx, cy) {
  const cl = Math.cos(lat), sl = Math.sin(lat);
  const lo = lon + rot;
  const x0 = cl * Math.sin(lo);
  const z0 = cl * Math.cos(lo);
  const y = sl * Math.cos(TILT) - z0 * Math.sin(TILT);
  const z = sl * Math.sin(TILT) + z0 * Math.cos(TILT);
  return { x: cx + r * x0, y: cy - r * y, z };
}

/** 经纬线：只画朝向观众的半面，靠 z 做亮度衰减 */
function drawWire(ctx, cx, cy, r, rot, alpha) {
  ctx.save();
  ctx.lineCap = 'round';
  const STEPS = 26;
  // 经线
  for (let k = 0; k < 10; k++) {
    const lon = (k / 10) * TAU;
    let prev = null;
    for (let s = 0; s <= STEPS; s++) {
      const lat = -Math.PI / 2 + (s / STEPS) * Math.PI;
      const p = project(lat, lon, rot, r, cx, cy);
      if (prev && prev.z > 0.02 && p.z > 0.02) {
        const a = alpha * (0.18 + 0.82 * Math.min(prev.z, p.z));
        ctx.strokeStyle = rgba(BRAND.mintSoft, a);
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(prev.x, prev.y);
        ctx.lineTo(p.x, p.y);
        ctx.stroke();
      }
      prev = p;
    }
  }
  // 纬线
  for (const latDeg of [-60, -30, 0, 30, 60]) {
    const lat = (latDeg * Math.PI) / 180;
    let prev = null;
    for (let s = 0; s <= 48; s++) {
      const lon = (s / 48) * TAU;
      const p = project(lat, lon, rot, r, cx, cy);
      if (prev && prev.z > 0.02 && p.z > 0.02) {
        const a = alpha * (0.14 + 0.7 * Math.min(prev.z, p.z));
        ctx.strokeStyle = rgba(BRAND.mintSoft, a);
        ctx.lineWidth = latDeg === 0 ? 1.15 : 0.9;
        ctx.beginPath();
        ctx.moveTo(prev.x, prev.y);
        ctx.lineTo(p.x, p.y);
        ctx.stroke();
      }
      prev = p;
    }
  }
  ctx.restore();
}

/**
 * 画星球本体
 * @param {object} o {cx,cy,r,rot,t,alpha,reveal,scan}
 */
export function drawGlobe(ctx, o) {
  const { cx, cy, r, rot, t, alpha = 1, reveal = 1, scan = 0 } = o;
  if (alpha <= 0.002 || r <= 0.5) return;

  ctx.save();
  ctx.globalAlpha = clamp(alpha, 0, 1);

  // 大气外辉光
  drawGlow(ctx, cx, cy + r * 0.05, r * 2.35, BRAND.mintDeep, 0.20 * reveal);
  drawGlow(ctx, cx - r * 0.2, cy + r * 0.35, r * 1.5, '#1C6E8C', 0.13 * reveal);

  // 球体本身
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, TAU);
  ctx.clip();

  const body = ctx.createRadialGradient(
    cx - r * 0.36, cy - r * 0.42, r * 0.05,
    cx - r * 0.1, cy - r * 0.05, r * 1.25
  );
  body.addColorStop(0, '#1B4C5E');
  body.addColorStop(0.30, '#0E2A36');
  body.addColorStop(0.64, '#07161F');
  body.addColorStop(1, '#03080C');
  ctx.fillStyle = body;
  ctx.fillRect(cx - r, cy - r, r * 2, r * 2);

  // 贴边的薄大气：让球体有"被光包住"的边
  const atmo = ctx.createRadialGradient(cx, cy, r * 0.62, cx, cy, r * 1.0);
  atmo.addColorStop(0, 'rgba(79,232,208,0)');
  atmo.addColorStop(0.72, 'rgba(79,232,208,0.045)');
  atmo.addColorStop(0.94, 'rgba(143,246,230,0.16)');
  atmo.addColorStop(1, 'rgba(143,246,230,0.02)');
  ctx.fillStyle = atmo;
  ctx.fillRect(cx - r, cy - r, r * 2, r * 2);

  // 表面粒子
  ctx.globalCompositeOperation = 'lighter';
  for (const g of GLOBE) {
    const p = project(g.lat, g.lon, rot, r, cx, cy);
    if (p.z <= 0.015) continue;
    const a = g.bright * p.z * 0.9 * reveal;
    if (a < 0.01) continue;
    if (g.warm) {
      ctx.fillStyle = rgba(BRAND.gold, a * 0.85);
      ctx.fillRect(p.x - g.size * 0.7, p.y - g.size * 0.7, g.size * 1.5, g.size * 1.5);
    } else {
      ctx.fillStyle = rgba(p.z > 0.72 ? '#C9F7EA' : BRAND.mintSoft, a);
      ctx.fillRect(p.x - g.size * 0.5, p.y - g.size * 0.5, g.size, g.size);
    }
  }
  ctx.globalCompositeOperation = 'source-over';

  // 经纬线
  drawWire(ctx, cx, cy, r, rot, 0.30 * reveal);

  // 扫描线（AI 正在处理）
  if (scan > 0.001) {
    const scanLon = rot + scan * TAU;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    let prev = null;
    for (let s = 0; s <= 30; s++) {
      const lat = -Math.PI / 2 + (s / 30) * Math.PI;
      const p = project(lat, scanLon, 0, r, cx, cy);
      if (prev && p.z > 0.05) {
        ctx.strokeStyle = rgba(BRAND.mintSoft, 0.20 * scan * p.z);
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(prev.x, prev.y);
        ctx.lineTo(p.x, p.y);
        ctx.stroke();
      }
      prev = p;
    }
    ctx.restore();
  }

  // 明暗分界：压暗右下，制造体积感
  const shade = ctx.createLinearGradient(cx - r, cy - r, cx + r * 0.9, cy + r * 0.95);
  shade.addColorStop(0, 'rgba(0,0,0,0)');
  shade.addColorStop(0.52, 'rgba(0,0,0,0.06)');
  shade.addColorStop(1, 'rgba(0,0,0,0.62)');
  ctx.fillStyle = shade;
  ctx.fillRect(cx - r, cy - r, r * 2, r * 2);

  ctx.restore(); // clip

  // 轮廓光：左下暖、右下冷
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const rim = ctx.createLinearGradient(cx - r, cy + r, cx + r, cy - r * 0.2);
  rim.addColorStop(0, rgba(BRAND.mintSoft, 0));
  rim.addColorStop(0.42, rgba(BRAND.mintSoft, 0.78));
  rim.addColorStop(0.72, rgba(BRAND.ice, 0.42));
  rim.addColorStop(1, rgba(BRAND.ice, 0));
  ctx.strokeStyle = rim;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(cx, cy, r - 0.8, 0, TAU);
  ctx.stroke();
  ctx.restore();

  // 外圈柔光
  drawGlow(ctx, cx, cy, r * 1.22, BRAND.mintSoft, 0.055 * reveal);
  ctx.restore();
}

/**
 * 轨道环（可分段绘制，实现前后遮挡）
 * @param {object} o {cx,cy,rx,ry,rot,alpha,count,speed,t,settle,front,color}
 * @returns {Array} 环上粒子的屏幕坐标（供节点/卡片定位复用）
 */
export function drawOrbit(ctx, o) {
  const {
    cx, cy, rx, ry, rot = 0, alpha = 1, count = 36, speed = 0.1,
    t = 0, settle = 1, front = true, color = BRAND.mintSoft, seed = 1, showLine = true,
  } = o;
  const out = [];
  if (alpha <= 0.002) return out;

  const cr = Math.cos(rot), sr = Math.sin(rot);

  if (showLine) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(rot);
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, 0, TAU);
    ctx.strokeStyle = rgba(color, 0.10 * alpha);
    ctx.lineWidth = 1;
    ctx.stroke();
    const g = ctx.createLinearGradient(-rx, 0, rx, 0);
    g.addColorStop(0, rgba(color, 0));
    g.addColorStop(0.5, rgba(color, front ? 0.16 * alpha : 0.07 * alpha));
    g.addColorStop(1, rgba(color, 0));
    ctx.strokeStyle = g;
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.restore();
  }

  for (let i = 0; i < count; i++) {
    const slot = (i / count) * TAU;
    const jitter = (hash(i * 7 + seed * 131) - 0.5) * 1.4;
    const a = slot + t * speed + jitter * (1 - settle);
    const drift = (1 - settle) * (24 + hash(i * 13 + seed) * 150);
    const px0 = Math.cos(a) * (rx + drift);
    const py0 = Math.sin(a) * (ry + drift * (ry / rx));
    const x = cx + px0 * cr - py0 * sr;
    const y = cy + px0 * sr + py0 * cr;
    const depth = Math.sin(a); // >0 在前半圈
    const isFront = depth > 0;
    if (isFront !== front) { out.push({ x, y, depth, i }); continue; }

    const fadeIn = clamp((settle * 1.6) * (0.35 + 0.65 * Math.abs(depth)));
    const baseA = alpha * fadeIn * (isFront ? 0.30 + 0.62 * depth : 0.10 + 0.18 * (1 + depth));
    if (baseA < 0.01) { out.push({ x, y, depth, i }); continue; }

    const warm = i % 9 === 0;
    const size = (isFront ? 1.35 : 0.95) + (i % 5 === 0 ? 0.7 : 0);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = warm ? rgba(BRAND.gold, baseA * 0.9) : rgba(color, baseA);
    ctx.beginPath();
    ctx.arc(x, y, size, 0, TAU);
    ctx.fill();
    // 少量粒子带拖尾
    if (isFront && i % 7 === 0) {
      for (let k = 1; k <= 3; k++) {
        const aa = a - k * 0.018 * Math.sign(speed || 1);
        const tx0 = Math.cos(aa) * (rx + drift);
        const ty0 = Math.sin(aa) * (ry + drift * (ry / rx));
        ctx.fillStyle = rgba(color, baseA * (0.22 / k));
        ctx.beginPath();
        ctx.arc(cx + tx0 * cr - ty0 * sr, cy + tx0 * sr + ty0 * cr, size * (1 - k * 0.22), 0, TAU);
        ctx.fill();
      }
    }
    ctx.restore();
    out.push({ x, y, depth, i });
  }
  return out;
}

/** 轨道节点：三颗更大的光点，卡片出现前先亮起来 */
export function drawNode(ctx, x, y, r, alpha, t, phase = 0) {
  if (alpha < 0.01) return;
  const breathe = 0.75 + 0.25 * Math.sin(t * 1.6 + phase);
  drawGlow(ctx, x, y, 26 * breathe, BRAND.mintSoft, 0.28 * alpha);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.fillStyle = rgba(BRAND.mintSoft, 0.85 * alpha);
  ctx.beginPath();
  ctx.arc(x, y, 2.6, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = rgba(BRAND.mintSoft, 0.35 * alpha);
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(x, y, 7.5 + 3 * breathe, 0, TAU);
  ctx.stroke();
  ctx.restore();
}
