/**
 * 分镜 01 · 一个想法（0 – 5.15 s）
 * 纯黑里的一颗粒子：这是全片的视觉锚点，0.5 秒时必须已经"立住"。
 * 三个抽象图形（旅行 / 学习 / 家庭）绕着它缓慢公转，最后被吸回中心。
 */
import { BRAND } from '../config.js';
import { TAU, clamp, lerp, seg, E, rgba, breathe, hash } from '../lib/util.js';
import { drawGlow, strokeRing } from '../lib/draw.js';

const CX = 960, CY = 540;

/** 环绕图形：半径 / 压扁比例 / 相位 / 角速度 / 出现时间 */
const ORBS = [
  { r: 298, ry: 0.42, phase: 2.30, speed: 0.150, icon: 'travel', tint: BRAND.ice, appear: 0.80, size: 60 },
  { r: 374, ry: 0.38, phase: 4.15, speed: -0.115, icon: 'study', tint: BRAND.mintSoft, appear: 1.42, size: 54 },
  { r: 452, ry: 0.34, phase: 5.60, speed: 0.088, icon: 'family', tint: BRAND.gold, appear: 2.02, size: 50 },
];

function iconPath(ctx, kind, s) {
  ctx.beginPath();
  if (kind === 'travel') {
    // 定位针 + 内部圆点
    ctx.moveTo(0, 0.52 * s);
    ctx.bezierCurveTo(-0.10 * s, 0.26 * s, -0.30 * s, 0.10 * s, -0.30 * s, -0.12 * s);
    ctx.bezierCurveTo(-0.30 * s, -0.30 * s, -0.16 * s, -0.42 * s, 0, -0.42 * s);
    ctx.bezierCurveTo(0.16 * s, -0.42 * s, 0.30 * s, -0.30 * s, 0.30 * s, -0.12 * s);
    ctx.bezierCurveTo(0.30 * s, 0.10 * s, 0.10 * s, 0.26 * s, 0, 0.52 * s);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, -0.13 * s, 0.095 * s, 0, TAU);
    ctx.stroke();
  } else if (kind === 'study') {
    ctx.moveTo(-0.30 * s, -0.38 * s);
    ctx.lineTo(0.30 * s, -0.38 * s);
    ctx.lineTo(0.30 * s, 0.38 * s);
    ctx.lineTo(-0.30 * s, 0.38 * s);
    ctx.closePath();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-0.16 * s, -0.16 * s); ctx.lineTo(0.16 * s, -0.16 * s);
    ctx.moveTo(-0.16 * s, 0.02 * s); ctx.lineTo(0.06 * s, 0.02 * s);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-0.06 * s, 0.22 * s); ctx.lineTo(0.02 * s, 0.29 * s); ctx.lineTo(0.18 * s, 0.12 * s);
    ctx.stroke();
  } else {
    ctx.moveTo(-0.38 * s, -0.02 * s);
    ctx.lineTo(0, -0.38 * s);
    ctx.lineTo(0.38 * s, -0.02 * s);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-0.30 * s, 0.02 * s);
    ctx.lineTo(-0.30 * s, 0.34 * s);
    ctx.lineTo(0.30 * s, 0.34 * s);
    ctx.lineTo(0.30 * s, 0.02 * s);
    ctx.stroke();
    // 心
    const hs = 0.16 * s;
    ctx.beginPath();
    ctx.moveTo(0, 0.24 * s);
    ctx.bezierCurveTo(-hs * 1.4, 0.10 * s, -hs * 0.7, -0.10 * s, 0, 0.04 * s);
    ctx.bezierCurveTo(hs * 0.7, -0.10 * s, hs * 1.4, 0.10 * s, 0, 0.24 * s);
    ctx.stroke();
  }
}

export function drawAct1(ctx, t) {
  if (t > 5.2) return;

  // 弱化的公转参考线
  const guideA = seg(t, 0.5, 1.6) * (1 - seg(t, 4.0, 4.7));
  if (guideA > 0.001) {
    ctx.save();
    for (const o of ORBS) {
      ctx.strokeStyle = rgba(BRAND.ink, 0.045 * guideA);
      ctx.lineWidth = 1;
      ctx.setLineDash([2, 7]);
      ctx.beginPath();
      ctx.ellipse(CX, CY, o.r, o.r * o.ry, -0.08, 0, TAU);
      ctx.stroke();
    }
    ctx.restore();
  }

  // 光圈铺满：不做整体缩放（会把星芒放大成巨型十字），
  // 改用一团不断扩张的光把画面"吃掉"，下一场从光里凝出来。
  const irisP = seg(t, 4.30, 4.88);
  const irisA = 1 - seg(t, 4.86, 5.00);
  const zoomP = irisP;
  ctx.save();

  // 环绕图形
  for (let i = 0; i < ORBS.length; i++) {
    const o = ORBS[i];
    const app = seg(t, o.appear, o.appear + 0.55);
    if (app <= 0) continue;
    const absorb = E.in3(seg(t, 3.92 + i * 0.05, 4.86 + i * 0.04));
    const a = o.phase + o.speed * t;
    const r = o.r * (1 - absorb) * (0.25 + 0.75 * E.out3(app));
    const x = CX + Math.cos(a) * r;
    const y = CY + Math.sin(a) * r * o.ry;
    const depth = Math.sin(a); // -1..1
    const alpha = app * (0.62 + 0.30 * (depth + 1) / 2) * (1 - absorb * 0.85);
    const sc = (0.86 + 0.16 * (depth + 1) / 2) * (1 - absorb * 0.45);

    // 轨道上的"卫星"光点：让图形有落点，而不是漂浮的线条
    if (absorb < 0.6) {
      drawGlow(ctx, x, y, 34, o.tint, 0.16 * alpha);
    }

    ctx.save();
    ctx.translate(x, y);
    ctx.scale(sc, sc);
    ctx.globalAlpha = clamp(alpha, 0, 1);
    ctx.strokeStyle = rgba(o.tint, 0.95);
    ctx.lineWidth = 1.6;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    // 用圆形裁切实现"画出来"的过程
    if (app < 1) {
      ctx.beginPath();
      ctx.arc(0, 0, o.size * 0.62 * E.out3(app), 0, TAU);
      ctx.clip();
    }
    iconPath(ctx, o.icon, o.size);
    ctx.restore();

    // 环绕光点
    if (absorb < 0.9) {
      drawGlow(ctx, x + 10, y - 6, 26, o.tint, 0.10 * app * (1 - absorb));
    }
  }

  // 核心光点：在光圈铺满前退场，避免和下一场的光核叠成"雾"
  const coreFade = 1 - seg(t, 4.74, 4.92);
  const ignite = seg(t, 0.10, 0.75);
  if (ignite > 0 && coreFade > 0.001) {
    ctx.save();
    ctx.globalAlpha = coreFade;
    const ie = E.outExpo(ignite);
    const br = 0.92 + 0.08 * Math.sin(t * 2.1);
    drawGlow(ctx, CX, CY, 430 * ie * br, BRAND.mintSoft, 0.07 * ie);
    drawGlow(ctx, CX, CY, 150 * ie * br, BRAND.mintSoft, 0.40 * ie);
    drawGlow(ctx, CX, CY, 44 * ie, '#E9FFF9', 0.55 * ie);
    drawGlow(ctx, CX, CY, 34 * ie, '#FFFFFF', 0.88 * ie);

    // 一圈贴身的细环：把"光点"变成有设计的"光圈"
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = rgba(BRAND.mintSoft, 0.46 * ie);
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(CX, CY, 76 * ie + 2.2 * Math.sin(t * 1.4), 0, TAU);
    ctx.stroke();
    ctx.strokeStyle = rgba(BRAND.mintSoft, 0.16 * ie);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(CX, CY, 104 * ie, 0, TAU);
    ctx.stroke();
    ctx.restore();

    // 十字星芒：让 0.5 秒这一帧有明确的"锚"（铺满前先退场）
    const flare = 0.42 * ie * (1 - seg(t, 4.02, 4.38));
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const hg = ctx.createLinearGradient(CX - 250, CY, CX + 250, CY);
    hg.addColorStop(0, 'rgba(190,255,240,0)');
    hg.addColorStop(0.5, rgba('#DFFFF7', flare));
    hg.addColorStop(1, 'rgba(190,255,240,0)');
    ctx.fillStyle = hg;
    ctx.fillRect(CX - 250, CY - 0.8, 500, 1.6);
    const vg = ctx.createLinearGradient(CX, CY - 150, CX, CY + 150);
    vg.addColorStop(0, 'rgba(190,255,240,0)');
    vg.addColorStop(0.5, rgba('#DFFFF7', flare * 0.8));
    vg.addColorStop(1, 'rgba(190,255,240,0)');
    ctx.fillStyle = vg;
    ctx.fillRect(CX - 0.8, CY - 150, 1.6, 300);
    ctx.restore();

    // 内核
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(CX, CY, 3.4 * ie, 0, TAU);
    ctx.fill();
    ctx.restore();
    ctx.restore(); // coreFade
  }

  // 涟漪：三圈依次扩散
  for (let k = 0; k < 4; k++) {
    const s0 = 0.22 + k * 0.62;
    const p = seg(t, s0, s0 + 2.30);
    if (p <= 0 || p >= 1) continue;
    const a = 0.17 * Math.pow(1 - p, 1.9) * (1 - seg(t, 4.1, 4.7) * 0.7);
    strokeRing(ctx, CX, CY, 46 + 232 * E.out3(p), BRAND.mintSoft, a, 1.1);
  }

  // 概念被"接住"的一瞬：横向光带
  const band = seg(t, 3.94, 4.62);
  if (band > 0 && band < 1) {
    const len = 1100 * E.out4(band);
    const a = Math.sin(Math.PI * band) * 0.16;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createLinearGradient(CX - len / 2, CY, CX + len / 2, CY);
    g.addColorStop(0, 'rgba(140,255,225,0)');
    g.addColorStop(0.5, rgba('#B9FFEE', a));
    g.addColorStop(1, 'rgba(140,255,225,0)');
    ctx.fillStyle = g;
    ctx.fillRect(CX - len / 2, CY - 1.2, len, 2.4);
    ctx.restore();
  }

  ctx.restore(); // zoom

  // 光圈铺满：白 → 薄荷 → 透明，半径从 80 涨到 2000，覆盖整幅画面
  if (irisP > 0.001 && irisA > 0.001) {
    const R = 80 + 2000 * E.in3(irisP);
    const g = ctx.createRadialGradient(CX, CY, 0, CX, CY, R);
    g.addColorStop(0, `rgba(255,255,255,${1 * irisA})`);
    g.addColorStop(0.30, `rgba(240,255,251,${0.98 * irisA})`);
    g.addColorStop(0.55, `rgba(190,255,240,${0.82 * irisA})`);
    g.addColorStop(0.75, `rgba(110,240,215,${0.40 * irisA})`);
    g.addColorStop(0.90, `rgba(70,220,195,${0.11 * irisA})`);
    g.addColorStop(1, 'rgba(79,232,208,0)');
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(CX, CY, R, 0, TAU);
    ctx.fill();
    ctx.restore();
  }
}
