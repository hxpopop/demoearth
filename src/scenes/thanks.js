/**
 * 分镜 06 · 收尾（30 – 36 s）
 * 品牌区沉下去，只留地平线；「感谢观看」+ 英文小字 + 归属行。
 * 音乐在这里收尾（导出时做 1.8 s 淡出）。
 */
import { BRAND, FONTS, CONFIG } from '../config.js';
import { TAU, clamp, lerp, seg, E, rgba } from '../lib/util.js';
import { drawGlow, drawSoftEllipse, strokeRing, drawTracked, drawStagger } from '../lib/draw.js';
import { drawGlobe, drawOrbit } from '../lib/planet.js';
import { planetState, ringState, RINGS } from '../lib/world.js';

const CX = 960;

/** 与品牌区同款六边徽记，收尾时小一号 */
function smallSigil(ctx, cx, cy, s, alpha, t) {
  if (alpha <= 0.002) return;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(cx, cy);
  ctx.scale(s / 40, s / 40);
  ctx.translate(-20, -20);

  const gold = ctx.createLinearGradient(8, 4, 32, 36);
  gold.addColorStop(0, '#F8EAC8');
  gold.addColorStop(0.55, '#E9C98A');
  gold.addColorStop(1, '#A87F42');
  ctx.strokeStyle = gold;
  ctx.lineWidth = 1.5;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(20, 3.5);
  ctx.lineTo(34.2, 11.7);
  ctx.lineTo(34.2, 28.3);
  ctx.lineTo(20, 36.5);
  ctx.lineTo(5.8, 28.3);
  ctx.lineTo(5.8, 11.7);
  ctx.closePath();
  ctx.stroke();

  ctx.strokeStyle = BRAND.mint;
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.arc(20, 20, 5.2, 0, TAU);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(233,201,138,0.72)';
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.ellipse(20, 20, 10.2, 3.9, (-26 * Math.PI) / 180 + t * 0.12, 0, TAU);
  ctx.stroke();
  ctx.restore();
}

export function drawThanks(ctx, t, fx, { endingOnly = false } = {}) {
  if (t < 29.98) return;
  const p = planetState(t);
  const env = fx ? fx.env(t) : 0;

  // 1) 压暗上一场：品牌字在纱下退去，不是硬切
  const veil = seg(t, 30.0, 30.78);
  if (veil > 0.001) {
    ctx.save();
    ctx.fillStyle = `rgba(4,7,12,${0.90 * veil})`;
    ctx.fillRect(0, 0, CONFIG.W, CONFIG.H);
    ctx.restore();
  }

  // 独立片尾柔和入场；连续片头承接品牌背景，避免先消失再亮起。
  const settle = E.io3(seg(t, 30.0, 31.25));
  const ga = endingOnly ? 0.72 * settle : lerp(1, 0.72, settle);
  if (ga > 0.002) {
    drawSoftEllipse(ctx, 960, 1140, 1000, 350, '#0F5E52', lerp(0.20, 0.16, settle) * ga);
    drawSoftEllipse(ctx, 960, 1200, 640, 210, '#1FB894', lerp(0.10, 0.08, settle) * ga * (0.85 + 0.15 * env));
    for (let i = 0; i < RINGS.length; i++) {
      const rs = ringState(t, i);
      drawOrbit(ctx, {
        ...rs, alpha: lerp(0.95, 1, settle) * ga, count: RINGS[i].count, speed: RINGS[i].speed * 0.8,
        t, settle: rs.settle, front: false, color: RINGS[i].color, seed: i + 1, showLine: true,
      });
    }
    drawGlobe(ctx, { cx: p.cx, cy: p.cy, r: p.r, rot: p.rot, t, alpha: ga, reveal: 1, scan: 0 });
    for (let i = 0; i < RINGS.length; i++) {
      const rs = ringState(t, i);
      drawOrbit(ctx, {
        ...rs, alpha: lerp(0.95, 1, settle) * ga, count: RINGS[i].count, speed: RINGS[i].speed * 0.8,
        t, settle: rs.settle, front: true, color: RINGS[i].color, seed: i + 1, showLine: false,
      });
    }
  }

  // 3) 内容
  const sp = E.outExpo(seg(t, 30.62, 31.12));
  if (sp > 0.001) smallSigil(ctx, CX, 372, 40 * sp, sp, t);

  const cp = clamp(seg(t, 30.75, 31.72));
  if (cp > 0) {
    drawStagger(ctx, '感谢观看', CX, 512, {
      size: 82, weight: 400, family: FONTS.serif, color: '#F8FBF8',
      tracking: 14, align: 'center', progress: cp, lift: 16,
      step: 0.09, dur: 0.55, glowColor: rgba(BRAND.gold, 0.18), glow: 0.5,
    });
  }

  const ep = E.outExpo(seg(t, 31.50, 32.10));
  if (ep > 0) {
    ctx.save();
    ctx.globalAlpha = 0.52 * ep;
    drawTracked(ctx, 'THANKS FOR WATCHING', CX, 566, {
      size: 12, weight: 400, tracking: 8, color: BRAND.gold, align: 'center',
    });
    ctx.restore();
  }

  const lp = E.io3(seg(t, 31.95, 32.62));
  if (lp > 0) {
    const w = 430 * lp;
    ctx.save();
    const g = ctx.createLinearGradient(CX - w / 2, 0, CX + w / 2, 0);
    g.addColorStop(0, rgba(BRAND.gold, 0));
    g.addColorStop(0.5, rgba(BRAND.gold, 0.62));
    g.addColorStop(1, rgba(BRAND.gold, 0));
    ctx.strokeStyle = g;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(CX - w / 2, 612.5);
    ctx.lineTo(CX + w / 2, 612.5);
    ctx.stroke();
    ctx.restore();
    drawGlow(ctx, CX, 612, 24, BRAND.gold, 0.26 * lp);
  }

  const tp = E.outExpo(seg(t, 32.25, 32.88));
  if (tp > 0) {
    ctx.save();
    ctx.globalAlpha = 0.58 * tp;
    drawTracked(ctx, 'DemoEarth · AI 场景探索馆', CX, 664, {
      size: 15, weight: 400, tracking: 4, color: BRAND.ink, align: 'center',
    });
    ctx.restore();
  }

  const pp = seg(t, 32.55, 33.12);
  if (pp > 0) {
    ctx.save();
    ctx.globalAlpha = 0.86 * pp;
    drawTracked(ctx, 'Powered by TeleAgent × DeepSeek × 6.1Sol', CX, 714, {
      size: 27, weight: 500, tracking: 1.1, color: BRAND.gold, align: 'center',
    });
    ctx.restore();
  }

  // Website remains secondary while the implementation is still being completed.
  const webP = E.outExpo(seg(t, 31.90, 32.50));
  if (webP > 0) {
    ctx.save();
    ctx.globalAlpha = 0.66 * webP;
    drawTracked(ctx, '演示网站：www.demoearth.online', CX, 798, {
      size: 22, tracking: 0.9, color: '#BCD3DB', align: 'center',
    });
    drawTracked(ctx, '持续完善中 · 部分功能尚未完全实装', CX, 838, {
      size: 20, tracking: 0.8, color: '#95AFBC', align: 'center',
    });
    ctx.restore();
  }

  // 4) 最后两秒：一圈很淡的呼吸光，避免画面"死住"
  const last = seg(t, 33.4, 36.0);
  if (last > 0) {
    const breathe = 0.5 + 0.5 * Math.sin((t - 33.4) * 1.1);
    drawGlow(ctx, CX, 520, 560 + 40 * breathe, BRAND.mintDeep, 0.022 * last * (0.6 + 0.4 * breathe));
    strokeRing(ctx, CX, 520, 470 + 30 * breathe, BRAND.gold, 0.02 * last, 1);
  }
}
