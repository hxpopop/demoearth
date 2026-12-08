/**
 * 分镜 04 · TeleAgent（20 – 26 s）
 * 上一段是"能力"，这一段讲"谁把它们串起来"：
 * 一句需求 → 三个 Skill 依次点亮 → 生成一件真实交付物 → 化光上升，交给品牌。
 */
import { BRAND, FONTS, AGENT, CONFIG } from '../config.js';
import { TAU, clamp, lerp, seg, E, rgba, hash } from '../lib/util.js';
import { drawGlow, drawSoftEllipse, rr, drawTracked } from '../lib/draw.js';
import { drawTeleAgentLockup } from '../lib/teleagent.js';
import { drawGlobe, drawOrbit } from '../lib/planet.js';
import { planetState, ringState, RINGS } from '../lib/world.js';

const CX = 960;
const FIELD_X0 = 340;
const FIELD_X1 = 1580;
const FIELD_Y = 462;
const FIELD_H = 96;
const TEXT_BASE = 524;
const TEXT_SIZE = 33;
const CHIP_Y = 660;
const CHIP_W = 230;
const CHIP_H = 62;
const CHIP_X = [606, 960, 1314];

const CARD_W = 760;
const CARD_H = 352;

/* 交付卡消散时的粒子（确定性） */
const DUST = (() => {
  const out = [];
  for (let i = 0; i < 52; i++) {
    out.push({
      x: (hash(i * 13 + 3) - 0.5) * CARD_W * 0.92,
      y: (hash(i * 29 + 7) - 0.5) * CARD_H * 0.9,
      rise: 90 + hash(i * 7 + 11) * 230,
      delay: hash(i * 17 + 5) * 0.45,
      size: 1 + hash(i * 23 + 9) * 1.8,
    });
  }
  return out;
})();

function drawChip(ctx, i, t) {
  const def = AGENT.skills[i];
  const p = E.outExpo(seg(t, 22.15 + i * 0.1, 22.75 + i * 0.1));
  const fade = 1 - seg(t, 23.62 + i * 0.03, 23.98 + i * 0.03);
  if (p <= 0.001 || fade <= 0.001) return;

  const on = seg(t, 23.02 + i * 0.17, 23.30 + i * 0.17);
  const pulse = t > 23.02 + i * 0.17 ? Math.exp(-(t - (23.02 + i * 0.17)) / 0.4) : 0;
  const x = CHIP_X[i] + (1 - p) * 18;
  const y = CHIP_Y + (1 - p) * 16;

  ctx.save();
  ctx.globalAlpha = p * fade;

  // 连接线：从芯片顶部连到输入框底部
  const la = 0.12 + 0.38 * on;
  const lg = ctx.createLinearGradient(0, y - CHIP_H / 2, 0, FIELD_Y + FIELD_H);
  lg.addColorStop(0, rgba(def.accent, la));
  lg.addColorStop(1, rgba(def.accent, la * 0.15));
  ctx.strokeStyle = lg;
  ctx.lineWidth = 1;
  ctx.setLineDash([3, 7]);
  ctx.lineDashOffset = -t * 20;
  ctx.beginPath();
  ctx.moveTo(CHIP_X[i], y - CHIP_H / 2);
  ctx.lineTo(CHIP_X[i], FIELD_Y + FIELD_H + 2);
  ctx.stroke();
  ctx.setLineDash([]);

  // 光点沿线上行
  if (on > 0.1) {
    const q = ((t * 0.55 + i * 0.3) % 1);
    const py = lerp(FIELD_Y + FIELD_H, y - CHIP_H / 2, q);
    ctx.fillStyle = rgba(def.accent, 0.7 * on * (1 - q * 0.6));
    ctx.beginPath();
    ctx.arc(CHIP_X[i], py, 1.8, 0, TAU);
    ctx.fill();
  }

  // 胶囊
  const g = ctx.createLinearGradient(x - CHIP_W / 2, y, x + CHIP_W / 2, y);
  g.addColorStop(0, 'rgba(12,20,30,0.86)');
  g.addColorStop(1, 'rgba(8,14,22,0.82)');
  ctx.fillStyle = g;
  rr(ctx, x - CHIP_W / 2, y - CHIP_H / 2, CHIP_W, CHIP_H, CHIP_H / 2);
  ctx.fill();

  ctx.strokeStyle = rgba(def.accent, 0.22 + 0.5 * on + 0.3 * pulse);
  ctx.lineWidth = 1;
  ctx.stroke();

  // 左侧状态点
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.fillStyle = rgba(def.accent, 0.85);
  ctx.beginPath();
  ctx.arc(x - CHIP_W / 2 + 26, y, 3.2 + 1.2 * pulse, 0, TAU);
  ctx.fill();
  ctx.restore();

  // 文案
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = rgba(BRAND.ink, 0.90);
  ctx.font = `500 18px ${FONTS.sans}`;
  ctx.fillText(def.name, x - CHIP_W / 2 + 44, y - 2);

  ctx.fillStyle = rgba(BRAND.ink, 0.34);
  ctx.font = `400 11px ${FONTS.mono}`;
  ctx.fillText(def.tag.toUpperCase(), x - CHIP_W / 2 + 44, y + 15);

  ctx.restore();
}

function drawResultCard(ctx, t) {
  const p = E.outExpo(seg(t, 23.78, 24.52));
  const out = seg(t, 25.32, 26.02);
  if (p <= 0.001 || out >= 1) return;
  const alpha = p * (1 - out);
  const yOff = (1 - p) * 30;
  const scale = lerp(0.96, 1, p) * (1 - out * 0.02);

  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(CX, 566 + yOff);
  ctx.scale(scale, scale);
  ctx.translate(-CARD_W / 2, -CARD_H / 2);

  // 卡面
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.65)';
  ctx.shadowBlur = 60;
  ctx.shadowOffsetY = 26;
  const g = ctx.createLinearGradient(0, 0, CARD_W * 0.4, CARD_H);
  g.addColorStop(0, 'rgba(14,24,35,0.97)');
  g.addColorStop(1, 'rgba(7,13,21,0.97)');
  ctx.fillStyle = g;
  rr(ctx, 0, 0, CARD_W, CARD_H, 20);
  ctx.fill();
  ctx.restore();

  // 顶部金线
  const lg = ctx.createLinearGradient(0, 0, CARD_W, 0);
  lg.addColorStop(0, rgba(BRAND.gold, 0.05));
  lg.addColorStop(0.45, rgba(BRAND.gold, 0.55));
  lg.addColorStop(1, rgba(BRAND.gold, 0.05));
  ctx.strokeStyle = lg;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(20, 1);
  ctx.lineTo(CARD_W - 20, 1);
  ctx.stroke();

  // 左侧文字
  const kp = seg(t, 24.02, 24.35);
  ctx.globalAlpha = alpha * kp;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = rgba(BRAND.gold, 0.75);
  ctx.font = `500 12px ${FONTS.mono}`;
  ctx.fillText(AGENT.result.kicker, 34, 48);
  const dw = 64;
  ctx.strokeStyle = rgba(BRAND.gold, 0.28);
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(34 + 82, 44);
  ctx.lineTo(34 + 82 + dw, 44);
  ctx.stroke();

  const tp = seg(t, 24.08, 24.45);
  ctx.globalAlpha = alpha * tp;
  ctx.fillStyle = '#F7FBF8';
  ctx.font = `500 40px ${FONTS.serif}`;
  ctx.fillText(AGENT.result.title, 34, 104);

  ctx.fillStyle = rgba(BRAND.ink, 0.45);
  ctx.font = `400 15px ${FONTS.sans}`;
  ctx.fillText(AGENT.result.sub, 34, 132);

  // 三行结果
  for (let i = 0; i < AGENT.result.rows.length; i++) {
    const rp = seg(t, 24.24 + i * 0.11, 24.55 + i * 0.11);
    const ry = 190 + i * 44;
    ctx.globalAlpha = alpha * rp;
    ctx.fillStyle = rgba(BRAND.mint, 0.85);
    ctx.beginPath();
    ctx.arc(38, ry - 5, 2.2, 0, TAU);
    ctx.fill();

    ctx.fillStyle = rgba(BRAND.ink, 0.35);
    ctx.font = `400 12px ${FONTS.sans}`;
    ctx.fillText(AGENT.result.rows[i][0], 54, ry);

    ctx.fillStyle = rgba(BRAND.ink, 0.88);
    ctx.font = `400 16px ${FONTS.sans}`;
    ctx.fillText(AGENT.result.rows[i][1], 54, ry + 20);

    ctx.strokeStyle = rgba(BRAND.ink, 0.07);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(34, ry + 32);
    ctx.lineTo(386, ry + 32);
    ctx.stroke();
  }

  ctx.globalAlpha = alpha * seg(t, 24.6, 24.9);
  ctx.fillStyle = rgba(BRAND.ink, 0.46);
  ctx.font = `400 12px ${FONTS.sans}`;
  ctx.fillText(AGENT.result.foot, 34, CARD_H - 20);

  // 右侧小地图
  const mp = seg(t, 24.15, 24.6);
  ctx.globalAlpha = alpha * mp;
  const mx = 444, my = 22, mw = 286, mh = 308;
  ctx.fillStyle = 'rgba(7,16,24,0.9)';
  rr(ctx, mx, my, mw, mh, 14);
  ctx.fill();
  ctx.strokeStyle = rgba(BRAND.mint, 0.16);
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.save();
  ctx.beginPath();
  rr(ctx, mx, my, mw, mh, 14);
  ctx.clip();

  // 等高线
  ctx.strokeStyle = rgba(BRAND.ice, 0.13);
  for (let i = 0; i < 4; i++) {
    ctx.beginPath();
    const cy = my + 52 + i * 52;
    ctx.moveTo(mx - 8, cy);
    ctx.bezierCurveTo(mx + mw * 0.3, cy - 26, mx + mw * 0.62, cy + 22, mx + mw + 8, cy - 6);
    ctx.stroke();
  }
  // 湖
  const lake = ctx.createRadialGradient(mx + mw * 0.62, my + 120, 2, mx + mw * 0.62, my + 120, 70);
  lake.addColorStop(0, rgba(BRAND.mint, 0.34));
  lake.addColorStop(1, rgba(BRAND.mint, 0));
  ctx.fillStyle = lake;
  ctx.beginPath();
  ctx.ellipse(mx + mw * 0.62, my + 120, 74, 34, -0.2, 0, TAU);
  ctx.fill();
  ctx.restore();

  // 路线（画在裁切之外，点本来就落在面板内）
  const pts = [
    [mx + 52, my + mh - 62],
    [mx + 96, my + 150],
    [mx + 150, my + 118],
    [mx + 206, my + mh - 86],
  ];
  const rp = E.out3(seg(t, 24.3, 25.0));
  ctx.globalAlpha = alpha * rp;
  ctx.strokeStyle = rgba(BRAND.mintSoft, 0.85);
  ctx.lineWidth = 1.8;
  ctx.setLineDash([5, 6]);
  ctx.lineDashOffset = -t * 22;
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.stroke();
  ctx.setLineDash([]);

  for (let i = 0; i < pts.length; i++) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = i === 0 ? rgba(BRAND.gold, 0.95) : rgba(BRAND.mintSoft, 0.95);
    ctx.beginPath();
    ctx.arc(pts[i][0], pts[i][1], i === 0 ? 3.4 : 2.6, 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  ctx.globalAlpha = alpha * seg(t, 24.5, 24.85);
  ctx.fillStyle = rgba(BRAND.ink, 0.34);
  ctx.font = `400 11.5px ${FONTS.sans}`;
  ctx.fillText('3 个停留点 · 1 条环线', mx + 16, my + mh - 18);

  // 边框
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = 'rgba(255,255,255,0.10)';
  ctx.lineWidth = 1;
  rr(ctx, 0.5, 0.5, CARD_W - 1, CARD_H - 1, 20);
  ctx.stroke();

  ctx.restore();
}

function drawDust(ctx, t) {
  const d = seg(t, 25.32, 26.1);
  if (d <= 0 || d >= 1) return;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const p of DUST) {
    const local = clamp((d - p.delay) / (1 - p.delay));
    if (local <= 0) continue;
    const x = CX + p.x * (1 + local * 0.25);
    const y = 566 + p.y - p.rise * E.out3(local);
    ctx.fillStyle = rgba(BRAND.goldBright, 0.5 * (1 - local));
    ctx.beginPath();
    ctx.arc(x, y, p.size * (1 - local * 0.5), 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

export function drawAct4(ctx, t, fx) {
  if (t < 19.95 || t > 26.2) return;
  const p = planetState(t);
  const env = fx ? fx.env(t) : 0;

  // 背景：星球退到远处
  if (t < 26.0) {
    const dim = 1 - 0.52 * seg(t, 20.2, 21.4);
    drawSoftEllipse(ctx, 960, 1140, 980, 340, '#0F5E52', 0.18 * dim);
    for (let i = 0; i < RINGS.length; i++) {
      const rs = ringState(t, i);
      drawOrbit(ctx, {
        ...rs, alpha: 0.9 * dim, count: RINGS[i].count, speed: RINGS[i].speed * 0.8,
        t, settle: rs.settle, front: false, color: RINGS[i].color, seed: i + 1, showLine: true,
      });
    }
    drawGlobe(ctx, { cx: p.cx, cy: p.cy, r: p.r, rot: p.rot, t, alpha: dim, reveal: 1, scan: 0 });
    for (let i = 0; i < RINGS.length; i++) {
      const rs = ringState(t, i);
      drawOrbit(ctx, {
        ...rs, alpha: 0.9 * dim, count: RINGS[i].count, speed: RINGS[i].speed * 0.8,
        t, settle: rs.settle, front: true, color: RINGS[i].color, seed: i + 1, showLine: false,
      });
    }
  }

  // 底部压暗：把星球推到背景，保证文字干净
  const veil = seg(t, 20.2, 21.4);
  if (veil > 0.001) {
    const vg = ctx.createLinearGradient(0, 700, 0, CONFIG.H);
    vg.addColorStop(0, 'rgba(3,6,10,0)');
    vg.addColorStop(1, `rgba(3,6,10,${0.55 * veil})`);
    ctx.save();
    ctx.fillStyle = vg;
    ctx.fillRect(0, 700, CONFIG.W, CONFIG.H - 700);
    ctx.restore();
  }

  // TeleAgent 锁标（整段悬浮，交付卡出现时上移让位，不被压住）
  const markP = E.outExpo(seg(t, 20.30, 20.95));
  if (markP > 0.002) {
    const lift = E.io3(seg(t, 23.30, 23.95));
    drawTeleAgentLockup(ctx, {
      x: CX,
      y: 292 - 26 * lift,
      h: 52 * markP,
      alpha: markP * (0.95 - 0.35 * lift),
      textSize: 26,
      subSize: 15,
      sub: true,
      align: 'center',
    });
  }

  // 输入框（一句话需求）
  const lineP = E.outExpo(seg(t, 20.55, 21.15));
  const lineOut = 1 - seg(t, 23.62, 24.0);
  if (lineP > 0.001 && lineOut > 0.001) {
    const a = lineP * lineOut;
    const w = (FIELD_X1 - FIELD_X0) * lineP;
    const x0 = CX - w / 2, x1 = CX + w / 2;
    const fy = FIELD_Y, fh = FIELD_H;

    // 输入框本体
    const fg = ctx.createLinearGradient(x0, fy, x0, fy + fh);
    fg.addColorStop(0, `rgba(14,23,34,${0.88 * a})`);
    fg.addColorStop(1, `rgba(8,14,22,${0.78 * a})`);
    ctx.fillStyle = fg;
    rr(ctx, x0, fy, w, fh, 16);
    ctx.fill();

    const bg = ctx.createLinearGradient(x0, 0, x1, 0);
    bg.addColorStop(0, rgba(BRAND.gold, 0.10 * a));
    bg.addColorStop(0.5, rgba(BRAND.gold, 0.34 * a));
    bg.addColorStop(1, rgba(BRAND.gold, 0.10 * a));
    ctx.strokeStyle = bg;
    ctx.lineWidth = 1;
    ctx.stroke();

    // 顶部一道细高光
    const hl = ctx.createLinearGradient(x0, 0, x1, 0);
    hl.addColorStop(0, rgba('#FFFFFF', 0));
    hl.addColorStop(0.5, rgba('#FFFFFF', 0.10 * a));
    hl.addColorStop(1, rgba('#FFFFFF', 0));
    ctx.strokeStyle = hl;
    ctx.beginPath();
    ctx.moveTo(x0 + 18, fy + 0.5);
    ctx.lineTo(x1 - 18, fy + 0.5);
    ctx.stroke();

    // 占位提示：避免空输入框那一拍太干
    const ph = (1 - seg(t, 20.96, 21.18)) * a;
    if (ph > 0.005) {
      ctx.save();
      ctx.globalAlpha = 0.24 * ph;
      ctx.font = `400 27px ${FONTS.sans}`;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'alphabetic';
      ctx.fillStyle = BRAND.ink;
      ctx.fillText('描述你的需求，TeleAgent 会把它拆成可执行的步骤', FIELD_X0 + 34, TEXT_BASE);
      ctx.restore();
    }

    // 打字
    const chars = [...AGENT.prompt];
    const tp = clamp((t - 20.95) / 1.15);
    const n = Math.floor(tp * chars.length);
    const shown = chars.slice(0, n).join('');

    ctx.save();
    ctx.globalAlpha = a;
    ctx.font = `400 ${TEXT_SIZE}px ${FONTS.sans}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = rgba(BRAND.ink, 0.96);
    ctx.fillText(shown, FIELD_X0 + 34, TEXT_BASE);

    // 光标
    const cw = ctx.measureText(shown).width;
    const blink = t > 22.15 ? 0.0 : (Math.sin(t * 8) > -0.2 ? 1 : 0.05);
    ctx.fillStyle = rgba(BRAND.gold, 0.9 * blink);
    ctx.fillRect(FIELD_X0 + 34 + cw + 2, TEXT_BASE - TEXT_SIZE * 0.82, 2.2, TEXT_SIZE * 0.96);
    ctx.restore();

    // 发送键：需求说完后亮起
    const sendOn = seg(t, 22.05, 22.45);
    const sx = FIELD_X1 - 40, sy = FIELD_Y + FIELD_H / 2;
    ctx.save();
    ctx.globalAlpha = a;
    ctx.fillStyle = `rgba(255,255,255,${0.04 + 0.10 * sendOn})`;
    ctx.beginPath();
    ctx.arc(sx, sy, 19, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = rgba(BRAND.gold, 0.25 + 0.5 * sendOn);
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.strokeStyle = rgba(sendOn > 0.5 ? BRAND.goldBright : BRAND.ink, 0.75);
    ctx.lineWidth = 1.4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(sx - 5, sy);
    ctx.lineTo(sx + 5, sy);
    ctx.moveTo(sx + 1, sy - 4);
    ctx.lineTo(sx + 5, sy);
    ctx.lineTo(sx + 1, sy + 4);
    ctx.stroke();
    ctx.restore();
  }

  // 三个 Skill
  for (let i = 0; i < AGENT.skills.length; i++) drawChip(ctx, i, t);

  // 交付卡
  drawResultCard(ctx, t);
  drawDust(ctx, t);

  // 收尾：一道向上的光柱，把画面交给品牌
  const col = seg(t, 25.45, 26.15);
  if (col > 0) {
    const cg = ctx.createLinearGradient(0, 900, 0, 260);
    cg.addColorStop(0, rgba(BRAND.gold, 0));
    cg.addColorStop(0.5, rgba(BRAND.goldBright, 0.10 * col));
    cg.addColorStop(1, rgba(BRAND.gold, 0));
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = cg;
    ctx.fillRect(CX - 150 * col, 260, 300 * col, 640);
    ctx.restore();
  }

  // 环境呼吸
  if (env > 0) {
    drawGlow(ctx, CX, 520, 600, BRAND.mintDeep, 0.02 * env);
  }
}
