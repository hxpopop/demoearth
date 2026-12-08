/**
 * 分镜 03 · 真实作品（11 – 20 s）
 * 星球下沉成地平线 → 三张可体验的场景卡落到轨道节点 → 收拢
 * → 第二排"即将到来"的幽灵卡（对应新版门户 group:'future'）。
 */
import { BRAND, FONTS, CARDS, GHOST } from '../config.js';
import { TAU, clamp, lerp, seg, E, rgba } from '../lib/util.js';
import { drawGlow, drawSoftEllipse, rr, drawTracked } from '../lib/draw.js';
import { drawGlobe, drawOrbit, drawNode } from '../lib/planet.js';
import { planetState, ringState, RINGS, rimPoint } from '../lib/world.js';
import { drawCard, CARD_W, CARD_H } from '../lib/cards.js';

const COLLAPSE_START = 15.30;
const DOCK_X = [720, 960, 1200];
const DOCK_Y = 712;
const GHOST_Y = 640;
const GHOST_W = 330;
const GHOST_H = 176;

/* -------------------------------------------------------- 卡片状态 */

function cardState(i, t) {
  const def = CARDS[i];
  const enter = E.outExpo(seg(t, def.enter, def.enter + 0.88));
  const collapse = E.io3(seg(t, COLLAPSE_START + i * 0.05, COLLAPSE_START + 0.7 + i * 0.05));
  const float = Math.sin(t * 0.9 + i * 1.7) * 3.2;

  const x0 = def.x + def.from.dx * (1 - enter);
  const y0 = def.y + def.from.dy * (1 - enter) + float;
  const sc0 = lerp(0.84, 1, enter);
  const rot0 = def.from.rot * (1 - enter);

  return {
    x: lerp(x0, DOCK_X[i], collapse),
    y: lerp(y0, DOCK_Y, collapse),
    scale: lerp(sc0, 0.17, collapse),
    rot: lerp(rot0, 0, collapse),
    alpha: seg(t, def.enter, def.enter + 0.26) * (1 - seg(collapse, 0.55, 1)),
    collapse,
    enter,
  };
}

function drawThread(ctx, from, to, alpha, t, seed) {
  if (alpha <= 0.004) return;
  const mx = (from.x + to.x) / 2 - 30 + seed * 12;
  const my = (from.y + to.y) / 2 + 40;
  ctx.save();
  ctx.strokeStyle = rgba(BRAND.mint, 0.26 * alpha);
  ctx.lineWidth = 1;
  ctx.setLineDash([3, 8]);
  ctx.lineDashOffset = -t * 22;
  ctx.beginPath();
  ctx.moveTo(from.x, from.y);
  ctx.quadraticCurveTo(mx, my, to.x, to.y);
  ctx.stroke();
  ctx.setLineDash([]);

  const p = ((t * 0.32 + seed * 0.37) % 1);
  const u = 1 - p;
  const qx = u * u * from.x + 2 * u * p * mx + p * p * to.x;
  const qy = u * u * from.y + 2 * u * p * my + p * p * to.y;
  ctx.globalCompositeOperation = 'lighter';
  ctx.fillStyle = rgba(BRAND.mintSoft, 0.5 * alpha);
  ctx.beginPath();
  ctx.arc(qx, qy, 1.7, 0, TAU);
  ctx.fill();
  ctx.restore();
}

/* -------------------------------------------------------- 幽灵卡（即将到来） */

function ghostIcon(ctx, id, s) {
  ctx.beginPath();
  if (id === 'health') {
    // 心 + 心电图
    ctx.moveTo(0, 0.30 * s);
    ctx.bezierCurveTo(-0.34 * s, 0.06 * s, -0.22 * s, -0.24 * s, 0, -0.10 * s);
    ctx.bezierCurveTo(0.22 * s, -0.24 * s, 0.34 * s, 0.06 * s, 0, 0.30 * s);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-0.46 * s, 0.06 * s);
    ctx.lineTo(-0.24 * s, 0.06 * s);
    ctx.lineTo(-0.16 * s, -0.06 * s);
    ctx.lineTo(-0.06 * s, 0.18 * s);
    ctx.lineTo(0.04 * s, 0.06 * s);
    ctx.lineTo(0.46 * s, 0.06 * s);
    ctx.stroke();
  } else if (id === 'career') {
    // 公文包 + 上升箭头
    ctx.roundRect ? ctx.roundRect(-0.36 * s, -0.14 * s, 0.72 * s, 0.46 * s, 0.06 * s)
      : ctx.rect(-0.36 * s, -0.14 * s, 0.72 * s, 0.46 * s);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-0.14 * s, -0.14 * s);
    ctx.lineTo(-0.14 * s, -0.24 * s);
    ctx.lineTo(0.14 * s, -0.24 * s);
    ctx.lineTo(0.14 * s, -0.14 * s);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-0.20 * s, 0.16 * s);
    ctx.lineTo(0.14 * s, 0.02 * s);
    ctx.moveTo(0.02 * s, 0.02 * s);
    ctx.lineTo(0.14 * s, 0.02 * s);
    ctx.lineTo(0.14 * s, 0.14 * s);
    ctx.stroke();
  } else {
    // 柱状 + 上升
    const bars = [[-0.30, 0.16], [-0.10, 0.02], [0.10, -0.10], [0.30, -0.24]];
    for (const [bx, top] of bars) {
      ctx.beginPath();
      ctx.moveTo(bx * s, 0.30 * s);
      ctx.lineTo(bx * s, top * s);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.moveTo(-0.42 * s, 0.30 * s);
    ctx.lineTo(0.44 * s, 0.30 * s);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-0.34 * s, -0.02 * s);
    ctx.lineTo(0.36 * s, -0.32 * s);
    ctx.stroke();
  }
}

function drawGhostCard(ctx, def, i, t) {
  const p = E.outExpo(seg(t, def.enter, def.enter + 0.7));
  if (p <= 0.001) return;
  const out = E.io3(seg(t, 19.25 + i * 0.04, 19.85 + i * 0.04));
  const alpha = p * (1 - out);
  if (alpha <= 0.004) return;

  const x = def.x;
  const y = GHOST_Y + (1 - p) * 26 + Math.sin(t * 0.8 + i * 1.3) * 2.5;
  const s = lerp(0.96, 1, p) * (1 - out * 0.05);

  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(x, y);
  ctx.scale(s, s);
  ctx.translate(-GHOST_W / 2, -GHOST_H / 2);

  // 卡面：更轻的玻璃，表示"还没开放"
  const g = ctx.createLinearGradient(0, 0, GHOST_W * 0.5, GHOST_H);
  g.addColorStop(0, 'rgba(14,23,34,0.76)');
  g.addColorStop(1, 'rgba(7,12,20,0.66)');
  ctx.fillStyle = g;
  rr(ctx, 0, 0, GHOST_W, GHOST_H, 16);
  ctx.fill();

  ctx.strokeStyle = rgba(def.accent, 0.34);
  ctx.lineWidth = 1;
  rr(ctx, 0.5, 0.5, GHOST_W - 1, GHOST_H - 1, 16);
  ctx.stroke();

  // 顶部一道极细的色线
  const lg = ctx.createLinearGradient(0, 0, GHOST_W, 0);
  lg.addColorStop(0, rgba(def.accent, 0));
  lg.addColorStop(0.5, rgba(def.accent, 0.55));
  lg.addColorStop(1, rgba(def.accent, 0));
  ctx.strokeStyle = lg;
  ctx.beginPath();
  ctx.moveTo(0, 1);
  ctx.lineTo(GHOST_W, 1);
  ctx.stroke();

  // 图标
  ctx.save();
  ctx.translate(52, GHOST_H / 2 - 6);
  ctx.strokeStyle = rgba(def.accent, 0.85);
  ctx.lineWidth = 1.4;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ghostIcon(ctx, def.id, 34);
  ctx.restore();

  // 文字
  ctx.textAlign = 'left';
  ctx.fillStyle = rgba(BRAND.ink, 0.92);
  ctx.font = `500 23px ${FONTS.sans}`;
  ctx.fillText(def.name, 96, GHOST_H / 2 - 4);

  ctx.fillStyle = rgba(BRAND.ink, 0.40);
  ctx.font = `400 12px ${FONTS.sans}`;
  ctx.fillText(def.role, 96, GHOST_H / 2 + 18);

  // 右上：即将到来
  const tag = '即将到来';
  ctx.font = `400 11px ${FONTS.sans}`;
  const tw = ctx.measureText(tag).width;
  const tagW = tw + 18;
  ctx.fillStyle = rgba(def.accent, 0.10);
  rr(ctx, GHOST_W - tagW - 14, 14, tagW, 22, 11);
  ctx.fill();
  ctx.strokeStyle = rgba(def.accent, 0.24);
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = rgba(def.accent, 0.85);
  ctx.textAlign = 'center';
  ctx.fillText(tag, GHOST_W - tagW / 2 - 14, 29.5);

  // 底部的呼吸光
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const bg = ctx.createLinearGradient(0, GHOST_H - 40, 0, GHOST_H);
  bg.addColorStop(0, rgba(def.accent, 0));
  bg.addColorStop(1, rgba(def.accent, 0.10 + 0.04 * Math.sin(t * 1.4 + i)));
  ctx.fillStyle = bg;
  ctx.fillRect(0, GHOST_H - 40, GHOST_W, 40);
  ctx.restore();

  ctx.restore();
}

/* -------------------------------------------------------- 主绘制 */

export function drawAct3(ctx, t, fx) {
  if (t < 10.95 || t > 20.1) return;
  const p = planetState(t);
  const kick = fx ? fx.kick(t) : 0;
  const env = fx ? fx.env(t) : 0;

  // 地平线光束
  const horizon = seg(t, 11.0, 13.2);
  drawSoftEllipse(ctx, 960, 1120, 980, 340, '#0F5E52', 0.20 * horizon);
  drawSoftEllipse(ctx, 960, 1180, 620, 200, '#1FB894', 0.10 * horizon * (0.85 + 0.15 * env));

  // 轨道（后半圈）→ 星球 → 轨道（前半圈）
  const rings = [];
  for (let i = 0; i < RINGS.length; i++) {
    const rs = ringState(t, i);
    rings.push(rs);
    drawOrbit(ctx, {
      ...rs, alpha: 0.95, count: RINGS[i].count, speed: RINGS[i].speed * 0.8,
      t, settle: rs.settle, front: false, color: RINGS[i].color, seed: i + 1,
      showLine: true,
    });
  }

  drawGlobe(ctx, {
    cx: p.cx, cy: p.cy, r: p.r, rot: p.rot, t,
    alpha: 1 - 0.14 * seg(t, 16.4, 17.6), reveal: 1, scan: 0,
  });

  for (let i = 0; i < RINGS.length; i++) {
    const rs = rings[i];
    drawOrbit(ctx, {
      ...rs, alpha: 0.95, count: RINGS[i].count, speed: RINGS[i].speed * 0.8,
      t, settle: rs.settle, front: true, color: RINGS[i].color, seed: i + 1,
      showLine: false,
    });
  }

  // 节点：只服务前三个可体验场景
  const NODE_ANGLE = [Math.PI - 0.14, -Math.PI / 2, -0.02];
  for (let i = 0; i < 3; i++) {
    const rs = rings[i];
    const a = NODE_ANGLE[i];
    const cr = Math.cos(rs.rot), sr = Math.sin(rs.rot);
    const x0 = Math.cos(a) * rs.rx, y0 = Math.sin(a) * rs.ry;
    const x = rs.cx + x0 * cr - y0 * sr;
    const y = rs.cy + x0 * sr + y0 * cr;
    drawNode(ctx, x, y, 1, 0.55 * (1 - seg(t, 15.2, 15.8)), t, i * 2.1);
  }

  // 可体验场景卡
  for (let i = 0; i < CARDS.length; i++) {
    const s = cardState(i, t);
    if (s.alpha <= 0.004) continue;
    const cardBottom = { x: s.x, y: s.y + (CARD_H / 2) * s.scale };
    const target = rimPoint(p, s.x, s.y, -6);
    drawThread(ctx, cardBottom, target, s.alpha * (1 - s.collapse) * 0.9, t, i);
    drawCard(ctx, CARDS[i], {
      ...s,
      t,
      accent: CARDS[i].accent,
      scale: s.scale * (1 + 0.004 * kick),
    });
  }

  // "更多场景 · 即将到来" 分区
  const bandA = seg(t, 16.30, 16.85);
  if (bandA > 0) {
    ctx.save();
    ctx.globalAlpha = 0.55 * bandA * (1 - seg(t, 19.3, 19.9));
    drawTracked(ctx, 'MORE · 即将到来', 960, 512, {
      size: 12, weight: 400, tracking: 5.6, color: BRAND.gold, align: 'center',
    });
    ctx.strokeStyle = rgba(BRAND.gold, 0.20 * bandA);
    ctx.lineWidth = 1;
    const w = 70;
    ctx.beginPath();
    ctx.moveTo(960 - 148 - w, 508);
    ctx.lineTo(960 - 148, 508);
    ctx.moveTo(960 + 148, 508);
    ctx.lineTo(960 + 148 + w, 508);
    ctx.stroke();
    ctx.restore();
  }

  // 底部压暗：让字幕从星球的高光里脱出来
  const veil = seg(t, 16.4, 17.6);
  if (veil > 0.001) {
    const vg = ctx.createLinearGradient(0, 760, 0, 1080);
    vg.addColorStop(0, 'rgba(3,6,10,0)');
    vg.addColorStop(1, `rgba(3,6,10,${0.42 * veil})`);
    ctx.save();
    ctx.fillStyle = vg;
    ctx.fillRect(0, 760, 1920, 320);
    ctx.restore();
  }

  for (let i = 0; i < GHOST.length; i++) drawGhostCard(ctx, GHOST[i], i, t);
}
