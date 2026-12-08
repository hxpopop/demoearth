/**
 * 分镜 02 · 当 AI 开始真正完成任务（5 – 11.6 s）
 * 光点炸开 → 数字星球从光里长出来 → 粒子按规律咬合进轨道 → 扫描 → 节点亮起。
 */
import { BRAND } from '../config.js';
import { TAU, clamp, lerp, seg, E, rgba, smooth } from '../lib/util.js';
import { drawGlow, strokeRing, drawSoftEllipse } from '../lib/draw.js';
import { drawGlobe, drawOrbit, drawNode } from '../lib/planet.js';
import { planetState, ringState, RINGS } from '../lib/world.js';

const CX = 960, CY = 540;

export function drawAct2(ctx, t, fx) {
  if (t < 4.88 || t > 11.9) return;
  const p = planetState(t);
  const env = fx ? fx.env(t) : 0;
  const kick = fx ? fx.kick(t) : 0;

  // 从闪光核心长出来的余晖：只留一颗小核心 + 一圈扩散的环，
  // 不用大面辉光（会把整幅画面糊成灰绿）
  const burst = 1 - seg(t, 4.98, 5.95);
  if (burst > 0.001) {
    const q = 1 - burst;
    drawGlow(ctx, CX, CY, 90 + 260 * q, BRAND.mintSoft, 0.30 * Math.pow(burst, 2));
    drawGlow(ctx, CX, CY, 40 + 90 * q, '#FFFFFF', 0.22 * Math.pow(burst, 2.4));
    strokeRing(ctx, CX, CY, 60 + 900 * E.out3(q), BRAND.mintSoft, 0.20 * Math.pow(burst, 1.3), 1.6);
  }
  // 冲击波
  for (let k = 0; k < 2; k++) {
    const s0 = 5.0 + k * 0.2;
    const q = seg(t, s0, s0 + 1.05);
    if (q > 0 && q < 1) {
      strokeRing(ctx, CX, CY, 30 + 520 * E.out3(q), BRAND.mintSoft, 0.16 * Math.pow(1 - q, 1.6), 1.2);
    }
  }

  // 镜头：极缓慢推进，让星球有"体积在呼吸"的感觉
  const push = 1 + 0.045 * E.io3(seg(t, 6.0, 11.4));
  ctx.save();
  ctx.translate(CX, 500);
  ctx.scale(push, push);
  ctx.translate(-CX, -500);

  // 轨道（后半圈）→ 星球 → 轨道（前半圈）
  const rings = [];
  for (let i = 0; i < RINGS.length; i++) {
    const rs = ringState(t, i);
    const a = rs.alpha * (1 - seg(t, 4.98, 5.05) * 0);
    rings.push(rs);
    drawOrbit(ctx, {
      ...rs, alpha: a * 0.9, count: RINGS[i].count, speed: RINGS[i].speed,
      t, settle: rs.settle, front: false, color: RINGS[i].color, seed: i + 1,
      showLine: rs.settle > 0.05,
    });
  }

  // 星球
  const reveal = E.outExpo(seg(t, 5.06, 6.05));
  drawGlobe(ctx, {
    cx: p.cx, cy: p.cy, r: p.r, rot: p.rot, t,
    alpha: clamp(reveal * 1.2),
    reveal,
    scan: (() => {
      const s = seg(t, 9.25, 10.05);
      const out = 1 - seg(t, 10.55, 11.2);
      return s > 0 ? Math.sin(Math.PI * clamp(s)) * out : 0;
    })(),
  });

  // 轨道（前半圈）
  for (let i = 0; i < RINGS.length; i++) {
    const rs = rings[i];
    drawOrbit(ctx, {
      ...rs, alpha: 0.9, count: RINGS[i].count, speed: RINGS[i].speed,
      t, settle: rs.settle, front: true, color: RINGS[i].color, seed: i + 1,
      showLine: false,
    });
  }

  // 节点：卡片出现前先亮起来，位置与卡片一一对应
  const NODE_ANGLE = [Math.PI - 0.14, -Math.PI / 2, -0.02];
  for (let i = 0; i < 3; i++) {
    const rs = rings[i];
    const a = NODE_ANGLE[i];
    const cr = Math.cos(rs.rot), sr = Math.sin(rs.rot);
    const x0 = Math.cos(a) * rs.rx, y0 = Math.sin(a) * rs.ry;
    const x = rs.cx + x0 * cr - y0 * sr;
    const y = rs.cy + x0 * sr + y0 * cr;
    const ap = seg(t, 8.95 + i * 0.14, 9.55 + i * 0.14);
    if (ap > 0) {
      drawNode(ctx, x, y, 1, ap * (0.75 + 0.25 * kick), t, i * 2.1);
      // 一圈扩散
      const q = seg(t, 8.95 + i * 0.14, 9.9 + i * 0.14);
      if (q > 0 && q < 1) strokeRing(ctx, x, y, 6 + 60 * E.out3(q), BRAND.mintSoft, 0.22 * (1 - q), 1);
    }
  }

  ctx.restore();

  // 星球形成后的地平线光（为下一幕下沉做铺垫）
  const horiz = seg(t, 9.8, 11.4);
  if (horiz > 0) {
    drawSoftEllipse(ctx, 960, 1010, 720, 190, '#0E5A50', 0.13 * horiz);
  }
}
