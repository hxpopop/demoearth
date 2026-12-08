/**
 * 场景卡片：三张"真实作品"缩略卡（程序化绘制的小 UI，不依赖外部图片）
 * 缩略图内容 = 该 Demo 交付物的形状语言：
 *   旅行 → 路线图 / 试卷 → 批改纸 / 照片 → 前后对比
 * 想换成真实截图时，改 thumb 里对应的绘制函数即可（尺寸 440×186）。
 */
import { BRAND, FONTS } from '../config.js';
import { TAU, clamp, rgba, hash, E, seg } from './util.js';
import { rr, drawGlow, drawTracked, hairline } from './draw.js';

export const CARD_W = 440;
export const CARD_H = 286;
const THUMB_H = 186;
const PAD = 22;

/* ------------------------------------------------------------ 缩略图 A：旅行 */

function thumbTravel(ctx, x, y, w, h, ta) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();

  const bg = ctx.createLinearGradient(x, y, x + w, y + h);
  bg.addColorStop(0, '#102A38');
  bg.addColorStop(0.6, '#0B1E2B');
  bg.addColorStop(1, '#081522');
  ctx.fillStyle = bg;
  ctx.fillRect(x, y, w, h);

  // 等高线
  ctx.strokeStyle = rgba(BRAND.ice, 0.16);
  ctx.lineWidth = 1;
  for (let i = 0; i < 6; i++) {
    ctx.beginPath();
    const cy = y + 28 + i * 30;
    ctx.moveTo(x - 10, cy);
    ctx.bezierCurveTo(x + w * 0.3, cy - 22, x + w * 0.66, cy + 20, x + w + 10, cy - 8);
    ctx.stroke();
  }

  // 湖面
  const lake = ctx.createRadialGradient(x + w * 0.62, y + h * 0.52, 4, x + w * 0.62, y + h * 0.52, 108);
  lake.addColorStop(0, rgba(BRAND.mint, 0.52));
  lake.addColorStop(0.55, rgba(BRAND.mint, 0.20));
  lake.addColorStop(1, rgba(BRAND.mint, 0));
  ctx.fillStyle = lake;
  ctx.beginPath();
  ctx.ellipse(x + w * 0.62, y + h * 0.52, 108, 52, -0.22, 0, TAU);
  ctx.fill();

  // 路线
  const pts = [
    [x + 62, y + h - 44],
    [x + 128, y + 96],
    [x + 214, y + 118],
    [x + 296, y + 62],
    [x + w - 54, y + 58],
  ];
  const draw = clamp(ta / 0.85);
  ctx.save();
  ctx.strokeStyle = rgba(BRAND.mintSoft, 1);
  ctx.lineWidth = 2;
  ctx.lineJoin = 'round';
  ctx.setLineDash([5, 6]);
  ctx.lineDashOffset = -ta * 26;
  ctx.beginPath();
  const total = pts.length - 1;
  const upto = draw * total;
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i <= Math.floor(upto); i++) {
    const p = pts[i];
    ctx.lineTo(p[0], p[1]);
  }
  const fi = Math.floor(upto);
  if (fi < total && draw > 0) {
    const p = pts[fi], q = pts[fi + 1], f = upto - fi;
    ctx.lineTo(p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f);
  }
  ctx.stroke();
  ctx.setLineDash([]);

  // 终点光晕
  const end = pts[pts.length - 1];
  drawGlow(ctx, end[0], end[1], 26, BRAND.mintSoft, 0.30 * draw);
  ctx.restore();

  // 钉子
  const pins = [[pts[0][0], pts[0][1], '起'], [end[0], end[1], '终']];
  for (const [px, py, label] of pins) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = rgba(BRAND.mintSoft, 0.95);
    ctx.beginPath();
    ctx.arc(px, py, 3.2, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = rgba(BRAND.mintSoft, 0.42);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(px, py, 8.5 + Math.sin(ta * 2 + px) * 1.6, 0, TAU);
    ctx.stroke();
    ctx.restore();
    ctx.font = `500 10px ${FONTS.sans}`;
    ctx.fillStyle = rgba(BRAND.ink, 0.55);
    ctx.textAlign = 'center';
    ctx.fillText(label, px, py - 16);
  }

  // 标签
  chip(ctx, x + 16, y + 14, '周末 · 江苏 2 天 1 夜', { size: 10.5, color: rgba(BRAND.ink, 0.80), bg: 'rgba(10,24,32,0.78)', border: rgba(BRAND.mint, 0.28) });

  // 右上罗盘
  ctx.save();
  ctx.translate(x + w - 34, y + 32);
  ctx.strokeStyle = rgba(BRAND.ice, 0.30);
  ctx.lineWidth = 1;
  ctx.beginPath(); ctx.arc(0, 0, 11, 0, TAU); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(0, -7); ctx.lineTo(2.6, 2.6); ctx.lineTo(0, 1); ctx.lineTo(-2.6, 2.6); ctx.closePath();
  ctx.fillStyle = rgba(BRAND.mintSoft, 0.65); ctx.fill();
  ctx.restore();

  // 底部渐隐
  const fade = ctx.createLinearGradient(0, y + h - 44, 0, y + h);
  fade.addColorStop(0, 'rgba(6,12,18,0)');
  fade.addColorStop(1, 'rgba(6,12,18,0.85)');
  ctx.fillStyle = fade;
  ctx.fillRect(x, y + h - 44, w, 44);
  ctx.restore();
}

/* ------------------------------------------------------------ 缩略图 B：试卷 */

function thumbExam(ctx, x, y, w, h, ta) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();

  const bg = ctx.createLinearGradient(x, y, x + w, y + h);
  bg.addColorStop(0, '#101826');
  bg.addColorStop(1, '#080E18');
  ctx.fillStyle = bg;
  ctx.fillRect(x, y, w, h);

  // 纸张
  const pw = 246, ph = 156;
  const px = x + 16, py = y + 15;
  ctx.save();
  ctx.translate(px + pw / 2, py + ph / 2);
  ctx.rotate(-0.018);
  ctx.translate(-(px + pw / 2), -(py + ph / 2));

  ctx.shadowColor = 'rgba(0,0,0,0.6)';
  ctx.shadowBlur = 24;
  ctx.shadowOffsetY = 10;
  const paper = ctx.createLinearGradient(px, py, px + pw, py + ph);
  paper.addColorStop(0, '#FCF9F1');
  paper.addColorStop(1, '#EAE4D4');
  ctx.fillStyle = paper;
  rr(ctx, px, py, pw, ph, 3);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;

  // 页眉
  ctx.fillStyle = '#2A3440';
  ctx.font = `600 10.5px ${FONTS.sans}`;
  ctx.textAlign = 'left';
  ctx.fillText('数学 · 第三单元', px + 12, py + 19);
  ctx.fillStyle = '#9AA3AC';
  ctx.font = `400 8.5px ${FONTS.sans}`;
  ctx.fillText('姓名 ______', px + pw - 74, py + 19);
  ctx.strokeStyle = 'rgba(40,50,60,0.18)';
  ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(px + 12, py + 27); ctx.lineTo(px + pw - 12, py + 27); ctx.stroke();

  // 题目行
  for (let i = 0; i < 5; i++) {
    const ry = py + 42 + i * 16;
    ctx.strokeStyle = 'rgba(42,52,64,0.34)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(px + 14, ry);
    ctx.lineTo(px + 14 + (i % 3 === 0 ? 56 : 40), ry);
    ctx.stroke();
    for (let k = 0; k < 3; k++) {
      ctx.strokeStyle = 'rgba(42,52,64,0.18)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(px + 92 + k * 17, ry - 3, 4, 0, TAU);
      ctx.stroke();
    }
  }

  // 红笔批改
  const ticks = [0.28, 0.44, 0.60];
  ctx.strokeStyle = '#D2453C';
  ctx.lineWidth = 2;
  ctx.lineCap = 'round';
  for (let i = 0; i < 3; i++) {
    const p = clamp((ta - ticks[i]) / 0.22);
    if (p <= 0) continue;
    const tx = px + pw - 22, ty = py + 42 + i * 16;
    ctx.globalAlpha = p;
    ctx.beginPath();
    ctx.moveTo(tx - 6.5, ty - 2.6);
    ctx.lineTo(tx - 2.2, ty + 1.6);
    ctx.lineTo(tx + 6, ty - 7);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  // 圈出错题
  const circ = clamp((ta - 0.74) / 0.35);
  if (circ > 0) {
    ctx.strokeStyle = '#D2453C';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.ellipse(px + 112, py + 42 + 2 * 16 - 5, 30, 11, -0.05, -0.3, -0.3 + TAU * circ);
    ctx.stroke();
  }

  // 分数
  const sp = clamp((ta - 0.92) / 0.3);
  if (sp > 0) {
    ctx.save();
    ctx.globalAlpha = sp;
    ctx.translate(px + pw - 34, py + ph - 26);
    ctx.rotate(-0.12);
    ctx.strokeStyle = 'rgba(210,69,60,0.92)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 19, -0.4, -0.4 + TAU * E.out3(sp));
    ctx.stroke();
    ctx.fillStyle = '#D2453C';
    ctx.font = `700 19px ${FONTS.serif}`;
    ctx.textAlign = 'center';
    ctx.fillText('92', 0, 6.5);
    ctx.restore();
  }
  ctx.restore();

  // 右侧信息列（与纸张留出间距，不再压字）
  const cx0 = x + w - 148;
  const items = [
    ['错题归类', '12 道'],
    ['薄弱点', '分数应用'],
    ['建议', '先补 3 类'],
  ];
  for (let i = 0; i < items.length; i++) {
    const p = clamp((ta - 0.46 - i * 0.12) / 0.3);
    const iy = y + 48 + i * 44;
    ctx.globalAlpha = p;
    ctx.fillStyle = rgba(BRAND.ink, 0.36);
    ctx.font = `400 9.5px ${FONTS.sans}`;
    ctx.textAlign = 'left';
    ctx.fillText(items[i][0], cx0, iy);
    ctx.fillStyle = i === 2 ? rgba(BRAND.amber, 0.9) : rgba(BRAND.ink, 0.88);
    ctx.font = `500 11.5px ${FONTS.sans}`;
    ctx.fillText(items[i][1], cx0, iy + 15);
    ctx.strokeStyle = rgba(BRAND.ink, 0.09);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(cx0, iy + 23); ctx.lineTo(x + w - 18, iy + 23); ctx.stroke();
  }
  ctx.globalAlpha = 1;

  const fade = ctx.createLinearGradient(0, y + h - 34, 0, y + h);
  fade.addColorStop(0, 'rgba(6,12,18,0)');
  fade.addColorStop(1, 'rgba(6,12,18,0.80)');
  ctx.fillStyle = fade;
  ctx.fillRect(x, y + h - 34, w, 34);
  ctx.restore();
}

/* ------------------------------------------------------------ 缩略图 C：老照片 */

const PAL = {
  before: {
    sky0: '#A08F70', sky1: '#5A5140', sun: '#DCCAA2',
    hill1: '#514A38', hill2: '#2A251C', fig: '#16130E',
    haze: 'rgba(150,132,100,0.20)', vig: 0.52,
  },
  after: {
    sky0: '#FFD9AC', sky1: '#DE6F45', sun: '#FFF6DE',
    hill1: '#2E7A69', hill2: '#0D3733', fig: '#121010',
    haze: 'rgba(255,186,130,0.18)', vig: 0.18,
  },
};

function photoScene(ctx, x, y, w, h, pal, seed = 1) {
  const sky = ctx.createLinearGradient(x, y, x, y + h);
  sky.addColorStop(0, pal.sky0);
  sky.addColorStop(0.62, pal.sky1);
  sky.addColorStop(1, pal.hill2);
  ctx.fillStyle = sky;
  ctx.fillRect(x, y, w, h);

  // 太阳
  const sx = x + w * 0.72, sy = y + h * 0.30;
  const sun = ctx.createRadialGradient(sx, sy, 2, sx, sy, h * 0.55);
  sun.addColorStop(0, rgba(pal.sun, 0.95));
  sun.addColorStop(0.12, rgba(pal.sun, 0.55));
  sun.addColorStop(1, rgba(pal.sun, 0));
  ctx.fillStyle = sun;
  ctx.fillRect(x, y, w, h);

  // 远山 / 近山
  ctx.fillStyle = pal.hill1;
  ctx.beginPath();
  ctx.moveTo(x, y + h * 0.72);
  ctx.bezierCurveTo(x + w * 0.22, y + h * 0.50, x + w * 0.40, y + h * 0.66, x + w * 0.58, y + h * 0.60);
  ctx.bezierCurveTo(x + w * 0.76, y + h * 0.55, x + w * 0.88, y + h * 0.66, x + w, y + h * 0.58);
  ctx.lineTo(x + w, y + h); ctx.lineTo(x, y + h); ctx.closePath();
  ctx.fill();

  ctx.fillStyle = pal.hill2;
  ctx.beginPath();
  ctx.moveTo(x, y + h * 0.86);
  ctx.bezierCurveTo(x + w * 0.26, y + h * 0.74, x + w * 0.46, y + h * 0.86, x + w * 0.68, y + h * 0.78);
  ctx.bezierCurveTo(x + w * 0.84, y + h * 0.73, x + w * 0.94, y + h * 0.80, x + w, y + h * 0.76);
  ctx.lineTo(x + w, y + h); ctx.lineTo(x, y + h); ctx.closePath();
  ctx.fill();

  // 人物剪影（逆光）
  const fx = x + w * 0.40, fy = y + h * 0.70;
  ctx.fillStyle = pal.fig;
  ctx.beginPath();
  ctx.arc(fx, fy - 34, 9.5, 0, TAU);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(fx - 15, fy + 62);
  ctx.bezierCurveTo(fx - 14, fy - 6, fx - 8, fy - 22, fx, fy - 22);
  ctx.bezierCurveTo(fx + 8, fy - 22, fx + 14, fy - 6, fx + 15, fy + 62);
  ctx.closePath();
  ctx.fill();

  // 光束
  const beam = ctx.createLinearGradient(x + w * 0.72, y, x + w * 0.28, y + h);
  beam.addColorStop(0, rgba(pal.sun, 0.32));
  beam.addColorStop(0.55, rgba(pal.sun, 0.06));
  beam.addColorStop(1, rgba(pal.sun, 0));
  ctx.fillStyle = beam;
  ctx.fillRect(x, y, w, h);

  // 划痕（只在"修复前"）
  if (pal.vig > 0.4) {
    for (let i = 0; i < 7; i++) {
      const lx = x + hash(seed * 17 + i) * w;
      const ly = y + hash(seed * 29 + i) * h;
      ctx.strokeStyle = `rgba(255,246,224,${0.05 + hash(i * 5) * 0.10})`;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(lx, ly);
      ctx.lineTo(lx + (hash(i) - 0.5) * 14, ly + 12 + hash(i * 3) * 22);
      ctx.stroke();
    }
  }

  // 暗角
  const vg = ctx.createRadialGradient(x + w * 0.5, y + h * 0.45, h * 0.2, x + w * 0.5, y + h * 0.5, h * 0.95);
  vg.addColorStop(0, 'rgba(0,0,0,0)');
  vg.addColorStop(1, `rgba(0,0,0,${pal.vig})`);
  ctx.fillStyle = vg;
  ctx.fillRect(x, y, w, h);
}

function thumbPhoto(ctx, x, y, w, h, ta) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();

  // 以"修复后"为底，左侧用蒙版切出"修复前"
  photoScene(ctx, x, y, w, h, PAL.after, 3);

  const split = 0.52 + Math.sin(ta * 0.55) * 0.022;
  const sx = x + w * split;

  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, sx - x, h);
  ctx.clip();
  photoScene(ctx, x, y, w, h, PAL.before, 7);
  // 老照片的暖灰罩
  ctx.fillStyle = 'rgba(84,72,52,0.16)';
  ctx.fillRect(x, y, sx - x, h);
  ctx.restore();

  // 分割线
  ctx.save();
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(sx, y);
  ctx.lineTo(sx, y + h);
  ctx.stroke();
  ctx.fillStyle = 'rgba(12,20,26,0.72)';
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.beginPath();
  ctx.arc(sx, y + h * 0.5, 11, 0, TAU);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.font = `600 9px ${FONTS.sans}`;
  ctx.textAlign = 'center';
  ctx.fillText('‹ ›', sx, y + h * 0.5 + 3.4);
  ctx.restore();

  // 文字标签
  ctx.font = `400 10px ${FONTS.sans}`;
  ctx.fillStyle = 'rgba(255,255,255,0.72)';
  ctx.textAlign = 'left';
  ctx.fillText('修复前', x + 14, y + h - 12);
  ctx.textAlign = 'right';
  ctx.fillText('修复后', x + w - 14, y + h - 12);

  // 修复后的微光
  drawGlow(ctx, x + w * 0.78, y + h * 0.3, 90, BRAND.gold, 0.10);

  // 底部渐隐
  const fade = ctx.createLinearGradient(0, y + h - 40, 0, y + h);
  fade.addColorStop(0, 'rgba(6,12,18,0)');
  fade.addColorStop(1, 'rgba(6,12,18,0.82)');
  ctx.fillStyle = fade;
  ctx.fillRect(x, y + h - 40, w, 40);
  ctx.restore();
}

/* ------------------------------------------------------------ 卡片外壳 */

function chip(ctx, x, y, text, o = {}) {
  const size = o.size || 10.5;
  ctx.save();
  ctx.font = `400 ${size}px ${FONTS.sans}`;
  const tw = ctx.measureText(text).width;
  const padX = 9, hgt = size + 13;
  ctx.fillStyle = o.bg || 'rgba(255,255,255,0.06)';
  rr(ctx, x, y, tw + padX * 2, hgt, hgt / 2);
  ctx.fill();
  if (o.border) {
    ctx.strokeStyle = o.border;
    ctx.lineWidth = 1;
    ctx.stroke();
  }
  ctx.fillStyle = o.color || rgba(BRAND.ink, 0.7);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x + padX, y + hgt / 2 + 0.5);
  ctx.restore();
}

const THUMBS = { travel: thumbTravel, exam: thumbExam, photo: thumbPhoto };

/**
 * @param {object} def   config.CARDS 里的一条
 * @param {object} s     {x,y,scale,alpha,rot,t,accent}
 */
export function drawCard(ctx, def, s) {
  const { x, y, scale = 1, alpha = 1, rot = 0, t = 0, accent = BRAND.mint } = s;
  if (alpha <= 0.004) return;
  const ta = t - def.enter;

  ctx.save();
  ctx.globalAlpha = clamp(alpha, 0, 1);
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.scale(scale, scale);
  ctx.translate(-CARD_W / 2, -CARD_H / 2);

  // 投影 + 玻璃面
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.6)';
  ctx.shadowBlur = 46;
  ctx.shadowOffsetY = 22;
  const glass = ctx.createLinearGradient(0, 0, CARD_W * 0.4, CARD_H);
  glass.addColorStop(0, 'rgba(15,26,38,0.96)');
  glass.addColorStop(0.55, 'rgba(9,17,26,0.95)');
  glass.addColorStop(1, 'rgba(6,12,19,0.96)');
  ctx.fillStyle = glass;
  rr(ctx, 0, 0, CARD_W, CARD_H, 18);
  ctx.fill();
  ctx.restore();

  // 顶部高光
  ctx.save();
  ctx.beginPath();
  rr(ctx, 0, 0, CARD_W, CARD_H, 18);
  ctx.clip();
  const top = ctx.createLinearGradient(0, 0, 0, 120);
  top.addColorStop(0, 'rgba(255,255,255,0.075)');
  top.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = top;
  ctx.fillRect(0, 0, CARD_W, 120);
  ctx.restore();

  // 缩略图
  ctx.save();
  ctx.beginPath();
  rr(ctx, 0, 0, CARD_W, CARD_H, 18);
  ctx.clip();
  const thumb = THUMBS[def.id];
  if (thumb) thumb(ctx, 0, 0, CARD_W, THUMB_H, ta, t);
  ctx.restore();

  // 缩略图与信息的过渡
  const div = ctx.createLinearGradient(0, THUMB_H - 22, 0, THUMB_H + 2);
  div.addColorStop(0, 'rgba(8,15,23,0)');
  div.addColorStop(1, 'rgba(8,15,23,0.92)');
  ctx.fillStyle = div;
  ctx.fillRect(0, THUMB_H - 22, CARD_W, 24);

  // 底部信息
  ctx.font = `500 12px ${FONTS.mono}`;
  ctx.fillStyle = rgba(accent, 0.62);
  ctx.textAlign = 'left';
  ctx.fillText(def.index, PAD, THUMB_H + 30);

  ctx.font = `500 23px ${FONTS.sans}`;
  ctx.fillStyle = rgba(BRAND.ink, 0.95);
  ctx.fillText(def.title, PAD, THUMB_H + 60);

  ctx.font = `400 12.5px ${FONTS.sans}`;
  ctx.fillStyle = rgba(BRAND.ink, 0.40);
  ctx.fillText(def.sub, PAD, THUMB_H + 82);

  // 右侧箭头
  const ax = CARD_W - PAD - 13, ay = THUMB_H + 52;
  ctx.strokeStyle = rgba(BRAND.ink, 0.22);
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(ax, ay, 15, 0, TAU);
  ctx.stroke();
  ctx.strokeStyle = rgba(accent, 0.85);
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.moveTo(ax - 4.5, ay);
  ctx.lineTo(ax + 4.5, ay);
  ctx.moveTo(ax + 1, ay - 3.6);
  ctx.lineTo(ax + 4.6, ay);
  ctx.lineTo(ax + 1, ay + 3.6);
  ctx.stroke();

  // 边框
  ctx.strokeStyle = 'rgba(255,255,255,0.10)';
  ctx.lineWidth = 1;
  rr(ctx, 0.5, 0.5, CARD_W - 1, CARD_H - 1, 18);
  ctx.stroke();

  // 顶部强调线：入场时从左往右画出，之后随节拍轻微呼吸
  const lp = clamp(ta / 0.7);
  if (lp > 0) {
    const g = ctx.createLinearGradient(0, 0, CARD_W, 0);
    g.addColorStop(0, rgba(accent, 0));
    g.addColorStop(0.5, rgba(accent, 0.75));
    g.addColorStop(1, rgba(accent, 0));
    ctx.strokeStyle = g;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(CARD_W * 0.5 - (CARD_W * 0.5) * lp, 1);
    ctx.lineTo(CARD_W * 0.5 + (CARD_W * 0.5) * lp, 1);
    ctx.stroke();
  }

  // 入场扫光
  const sweep = (t - def.enter) / 0.75;
  if (sweep > 0 && sweep < 1) {
    const sx = lerpNum(-260, CARD_W + 260, E.io3(sweep));
    ctx.save();
    ctx.beginPath();
    rr(ctx, 0, 0, CARD_W, CARD_H, 18);
    ctx.clip();
    const g = ctx.createLinearGradient(sx - 140, 0, sx + 140, CARD_H);
    g.addColorStop(0, 'rgba(255,255,255,0)');
    g.addColorStop(0.5, 'rgba(220,255,246,0.10)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, CARD_W, CARD_H);
    ctx.restore();
  }

  ctx.restore();
}

function lerpNum(a, b, p) { return a + (b - a) * p; }

export { chip };
