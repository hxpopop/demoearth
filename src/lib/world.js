/**
 * 世界状态：星球在两个分镜之间是同一个物体，避免"换镜头"的断裂感。
 * 所有取值都是 t 的纯函数。
 */
import { lerp, seg, E, clamp } from './util.js';

export const RINGS = [
  { base: 348, count: 34, speed: 0.115, t0: 6.25, color: '#7FF3D4' },
  { base: 430, count: 46, speed: -0.082, t0: 7.00, color: '#8FB9D9' },
  { base: 520, count: 30, speed: 0.055, t0: 7.75, color: '#7FF3D4' },
];

export function planetState(t) {
  // 5.0 → 6.0 从光点里"长"出来
  const grow = E.outExpo(seg(t, 5.02, 6.02));
  // 11.0 → 12.5 下沉成地平线
  const descend = E.io3(seg(t, 11.0, 12.5));
  // 品牌亮相时再缓缓落下去，把画面中央让出来
  const sink = E.io3(seg(t, 16.1, 17.4));

  const cx = 960 + Math.sin(t * 0.24) * 5;
  const r = lerp(250 * grow, 332, descend) + sink * 38;
  const cy = lerp(500, 982, descend) + sink * 232 + Math.sin(t * 0.5) * 2.5;
  const rot = 0.4 + (t - 5) * 0.185;
  const ringSpread = lerp(1, 1.86, descend) + sink * 0.16;

  return { cx, cy, r, rot, grow, descend, sink, ringSpread };
}

/** 轨道的 rx/ry/旋转角：随星球下沉逐渐摊平成 Saturn 式的大弧 */
export function ringState(t, i) {
  const p = planetState(t);
  const def = RINGS[i];
  const rx = def.base * p.ringSpread;
  const ry = rx * lerp(0.30, 0.245, p.descend);
  return {
    cx: p.cx,
    cy: p.cy + p.r * 0.04,
    rx,
    ry,
    rot: -0.10 + i * 0.035,
    alpha: p.grow,
    settle: E.out3(seg(t, def.t0, def.t0 + 1.15)),
  };
}

/** 星球轮廓上距离某点最近的位置（用于连接线） */
export function rimPoint(p, x, y, pad = 0) {
  const dx = x - p.cx, dy = y - p.cy;
  const d = Math.hypot(dx, dy) || 1;
  return { x: p.cx + (dx / d) * (p.r + pad), y: p.cy + (dy / d) * (p.r + pad) };
}
