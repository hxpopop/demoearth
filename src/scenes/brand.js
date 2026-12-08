/**
 * 分镜 05 · 品牌落幅（26 – 30 s）
 * 星球沉到地平线，徽记凝聚，DEMOEARTH 字标擦除式揭示，
 * 下方接 "Powered by TeleAgent" —— 把平台归属说清楚。
 */
import { BRAND, FONTS, DOCK, CONFIG } from '../config.js';
import { TAU, clamp, lerp, seg, E, rgba } from '../lib/util.js';
import { drawGlow, drawSoftEllipse, rr, drawTracked } from '../lib/draw.js';
import { drawGlobe, drawOrbit } from '../lib/planet.js';
import { planetState, ringState, RINGS } from '../lib/world.js';

const CX = 960;
const WORD_BASE = 486;
const WORD_SIZE = 108;
const DOCK_X = [720, 960, 1200];
const DOCK_Y = 712;

/* -------------------------------------------------------- 字标 */

function layoutWordmark(t) {
  const chars = [...'DEMOEARTH'];
  const track = lerp(WORD_SIZE * 0.44, WORD_SIZE * 0.245, E.outExpo(seg(t, 26.34, 27.5)));
  return { chars, track, font: `300 ${WORD_SIZE}px ${FONTS.sans}` };
}

function measureWordmark(ctx, lay) {
  ctx.font = lay.font;
  const widths = lay.chars.map((c) => ctx.measureText(c).width);
  const total = widths.reduce((a, b) => a + b, 0) + lay.track * (lay.chars.length - 1);
  return { widths, total, x0: CX - total / 2 };
}

function paintWordmark(ctx, t, lay, m, { alpha = 1, reveal = true } = {}) {
  ctx.save();
  ctx.font = lay.font;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  const grad = ctx.createLinearGradient(0, WORD_BASE - WORD_SIZE * 0.78, 0, WORD_BASE + 6);
  grad.addColorStop(0, '#FFFFFF');
  grad.addColorStop(0.46, '#FBF2DE');
  grad.addColorStop(1, '#E9C98A');
  ctx.fillStyle = grad;

  let wipe = 1;
  if (reveal) {
    wipe = E.outExpo(seg(t, 26.34, 26.80));
    if (wipe <= 0.001) { ctx.restore(); return 0; }
    ctx.beginPath();
    ctx.rect(m.x0 - 40, WORD_BASE - 150, (m.total + 80) * wipe, 220);
    ctx.clip();
  }

  ctx.globalAlpha = clamp(alpha, 0, 1);
  let x = m.x0;
  for (let i = 0; i < lay.chars.length; i++) {
    ctx.fillText(lay.chars[i], x, WORD_BASE);
    x += m.widths[i] + lay.track;
  }
  ctx.restore();
  return wipe;
}

let scratch = null;
function sweepWordmark(ctx, t, lay, m, alpha) {
  const p = seg(t, 27.10, 27.78);
  if (p <= 0 || p >= 1) return;
  if (!scratch) {
    scratch = document.createElement('canvas');
    scratch.width = CONFIG.W;
    scratch.height = CONFIG.H;
  }
  const sctx = scratch.getContext('2d');
  sctx.clearRect(0, 0, CONFIG.W, CONFIG.H);
  paintWordmark(sctx, t, lay, m, { alpha: 1, reveal: false });
  sctx.globalCompositeOperation = 'source-in';
  const bx = lerp(m.x0 - 220, m.x0 + m.total + 220, E.io3(p));
  const g = sctx.createLinearGradient(bx - 130, 0, bx + 130, 0);
  g.addColorStop(0, 'rgba(255,255,255,0)');
  g.addColorStop(0.45, `rgba(248,240,220,${0.85 * alpha})`);
  g.addColorStop(0.55, `rgba(255,255,255,${0.95 * alpha})`);
  g.addColorStop(1, 'rgba(255,255,255,0)');
  sctx.fillStyle = g;
  sctx.fillRect(0, WORD_BASE - WORD_SIZE * 0.9, CONFIG.W, WORD_SIZE * 1.1);
  sctx.globalCompositeOperation = 'source-over';

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.drawImage(scratch, 0, 0);
  ctx.restore();
}

/* -------------------------------------------------------- 徽记 */

function drawSigil(ctx, t, alphaMul = 1) {
  const p = E.outExpo(seg(t, 26.26, 26.82));
  if (p <= 0.001 || alphaMul <= 0.001) return;
  const cx = 960, cy = 316;
  const s = 46 * p;

  ctx.save();
  ctx.globalAlpha = alphaMul;
  drawGlow(ctx, cx, cy, 74, BRAND.gold, 0.16 * p * alphaMul);

  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(s / 40, s / 40);
  ctx.translate(-20, -20);
  ctx.beginPath();
  ctx.arc(20, 20, 26 * E.out3(p), 0, TAU);
  ctx.clip();

  const gold = ctx.createLinearGradient(8, 4, 32, 36);
  gold.addColorStop(0, '#F8EAC8');
  gold.addColorStop(0.55, '#E9C98A');
  gold.addColorStop(1, '#A87F42');

  ctx.lineJoin = 'round';
  ctx.strokeStyle = gold;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(20, 3.5);
  ctx.lineTo(34.2, 11.7);
  ctx.lineTo(34.2, 28.3);
  ctx.lineTo(20, 36.5);
  ctx.lineTo(5.8, 28.3);
  ctx.lineTo(5.8, 11.7);
  ctx.closePath();
  ctx.stroke();

  ctx.strokeStyle = 'rgba(233,201,138,0.30)';
  ctx.lineWidth = 0.7;
  ctx.beginPath();
  ctx.moveTo(20, 8.5);
  ctx.lineTo(30, 14.3);
  ctx.lineTo(30, 25.7);
  ctx.lineTo(20, 31.5);
  ctx.lineTo(10, 25.7);
  ctx.lineTo(10, 14.3);
  ctx.closePath();
  ctx.stroke();

  ctx.strokeStyle = BRAND.mint;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.arc(20, 20, 5.1, 0, TAU);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(233,201,138,0.78)';
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.ellipse(20, 20, 10.2, 3.9, (-26 * Math.PI) / 180 + t * 0.10, 0, TAU);
  ctx.stroke();

  ctx.fillStyle = '#F8EAC8';
  ctx.beginPath();
  ctx.arc(29.2, 15.4, 1.25, 0, TAU);
  ctx.fill();
  ctx.restore();
  ctx.restore();
}

/* -------------------------------------------------------- 场景胶囊 */

function drawDockChip(ctx, i, t, alphaMul = 1) {
  const d = DOCK[i];
  const enter = E.outExpo(seg(t, d.enter, d.enter + 0.55));
  const p = enter * alphaMul;
  if (p <= 0) return;
  ctx.save();
  ctx.globalAlpha = p;
  ctx.font = `400 14px ${FONTS.sans}`;
  const tw = ctx.measureText(d.text).width;
  const w = tw + 58, h = 40;
  const x = DOCK_X[i] - w / 2, y = DOCK_Y - h / 2 + (1 - enter) * 12;
  ctx.fillStyle = 'rgba(9,18,26,0.72)';
  rr(ctx, x, y, w, h, h / 2);
  ctx.fill();
  ctx.strokeStyle = rgba(BRAND.gold, 0.18);
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.globalCompositeOperation = 'lighter';
  ctx.fillStyle = rgba(BRAND.mintSoft, 0.9);
  ctx.beginPath();
  ctx.arc(x + 20, y + h / 2, 2.6, 0, TAU);
  ctx.fill();
  ctx.globalCompositeOperation = 'source-over';

  ctx.fillStyle = rgba(BRAND.ink, 0.74);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(d.text, x + 32, y + h / 2 + 0.5);
  ctx.restore();
}

/* -------------------------------------------------------- 主绘制 */

export function drawBrand(ctx, t, fx) {
  if (t < 25.95) return;
  const p = planetState(t);
  const env = fx ? fx.env(t) : 0;
  const kick = fx ? fx.kick(t) : 0;

  // 地平线 + 星球（30 s 后交给收尾场景，避免重复绘制）
  if (t < 30.0) {
    const horizon = seg(t, 25.95, 27.2);
    drawSoftEllipse(ctx, 960, 1140, 1000, 350, '#0F5E52', 0.20 * horizon);
    drawSoftEllipse(ctx, 960, 1200, 640, 210, '#1FB894', 0.10 * horizon * (0.85 + 0.15 * env));

    const rings = [];
    for (let i = 0; i < RINGS.length; i++) {
      const rs = ringState(t, i);
      rings.push(rs);
      drawOrbit(ctx, {
        ...rs, alpha: 0.95, count: RINGS[i].count, speed: RINGS[i].speed * 0.8,
        t, settle: rs.settle, front: false, color: RINGS[i].color, seed: i + 1, showLine: true,
      });
    }
    drawGlobe(ctx, { cx: p.cx, cy: p.cy, r: p.r, rot: p.rot, t, alpha: 1, reveal: 1, scan: 0 });
    for (let i = 0; i < RINGS.length; i++) {
      const rs = rings[i];
      drawOrbit(ctx, {
        ...rs, alpha: 0.95, count: RINGS[i].count, speed: RINGS[i].speed * 0.8,
        t, settle: rs.settle, front: true, color: RINGS[i].color, seed: i + 1, showLine: false,
      });
    }
  }

  // 品牌区（30.55 s 前完全退场，交给收尾）
  const exit = 1 - seg(t, 29.94, 30.55);
  const brandIn = seg(t, 26.12, 26.7);
  if (brandIn > 0 && exit > 0.002) {
    const beatGlow = Math.max(0, 1 - Math.abs(t - 26.25) / 0.9);
    drawGlow(ctx, CX, 360, 430, BRAND.gold, (0.05 * beatGlow + 0.02 * env) * exit);

    drawSigil(ctx, t, exit);

    const ep = E.outExpo(seg(t, 26.36, 26.92));
    ctx.save();
    ctx.globalAlpha = 0.48 * ep * exit;
    drawTracked(ctx, 'TELEAGENT · AI 场景探索馆', CX, 388, {
      size: 13.5, weight: 400, tracking: 5.8, color: BRAND.ink, align: 'center',
    });
    ctx.restore();

    const lay = layoutWordmark(t);
    const m = measureWordmark(ctx, lay);
    const wipe = paintWordmark(ctx, t, lay, m, { alpha: exit });

    if (wipe > 0.01 && wipe < 0.995) {
      const ex = m.x0 - 40 + (m.total + 80) * wipe;
      const eg = ctx.createLinearGradient(ex - 60, 0, ex + 10, 0);
      eg.addColorStop(0, 'rgba(233,201,138,0)');
      eg.addColorStop(0.8, `rgba(248,234,200,${0.45 * exit})`);
      eg.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = eg;
      ctx.fillRect(ex - 60, WORD_BASE - 96, 72, 116);
      ctx.restore();
    }
    sweepWordmark(ctx, t, lay, m, exit);

    // 细线 + 中心点
    const rp = E.io3(seg(t, 26.95, 27.65)) * exit;
    if (rp > 0) {
      const w = 700 * rp;
      ctx.save();
      const g = ctx.createLinearGradient(CX - w / 2, 0, CX + w / 2, 0);
      g.addColorStop(0, rgba(BRAND.gold, 0));
      g.addColorStop(0.5, rgba(BRAND.gold, 0.55));
      g.addColorStop(1, rgba(BRAND.gold, 0));
      ctx.strokeStyle = g;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(CX - w / 2, 534.5);
      ctx.lineTo(CX + w / 2, 534.5);
      ctx.stroke();
      ctx.restore();
      drawGlow(ctx, CX, 534, 26, BRAND.gold, 0.26 * rp * (1 + 0.15 * kick));
    }
  }

  for (let i = 0; i < DOCK.length; i++) drawDockChip(ctx, i, t, exit);

  // 平台署名
  const noteP = seg(t, 28.30, 28.95) * exit;
  if (noteP > 0) {
    ctx.save();
    ctx.globalAlpha = 0.30 * noteP;
    drawTracked(ctx, 'Powered by TeleAgent · 更多能力持续上线', CX, 772, {
      size: 12, weight: 400, tracking: 2.4, color: BRAND.gold, align: 'center',
    });
    ctx.restore();
  }
}
