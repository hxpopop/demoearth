/**
 * 绘制基础设施：背景、颗粒、暗角、文字、辉光、圆角矩形
 * 所有函数只依赖传入的 t 与参数，保持确定性。
 */
import { BRAND, FONTS, CONFIG } from '../config.js';
import { clamp, lerp, seg, smooth, E, rgba, hash, rng, TAU, breathe } from './util.js';
import { glowSprite, grainTile, vignetteSprite, scrimSprite, ellipseGlow } from './sprites.js';

const W = CONFIG.W, H = CONFIG.H;

/* ------------------------------------------------------------------ 背景 */

/** 远景星尘：模块加载时一次性生成（确定性），渲染时只做三角函数 */
const STARS = (() => {
  const rnd = rng(20261020);
  const out = [];
  for (let i = 0; i < 170; i++) {
    const x = rnd() * W;
    const y = rnd() * H;
    out.push({
      x, y,
      r: 0.6 + rnd() * 1.7,
      a: 0.05 + Math.pow(rnd(), 2.4) * 0.5,
      ph: rnd() * TAU,
      sp: 0.25 + rnd() * 0.6,
      warm: rnd() > 0.82,
    });
  }
  return out;
})();

const BG_KEYS = [
  { t: 0.0, top: '#03060A', bot: '#05090F' },
  { t: 5.0, top: '#050C13', bot: '#07131C' },
  { t: 11.2, top: '#04080E', bot: '#061019' },
  { t: 20.0, top: '#03070C', bot: '#050D15' },
];

function bgColors(t) {
  let a = BG_KEYS[0], b = BG_KEYS[BG_KEYS.length - 1];
  for (let i = 0; i < BG_KEYS.length - 1; i++) {
    if (t >= BG_KEYS[i].t && t <= BG_KEYS[i + 1].t) { a = BG_KEYS[i]; b = BG_KEYS[i + 1]; break; }
  }
  const p = smooth(seg(t, a.t, b.t || a.t + 0.001));
  return {
    top: mix(a.top, b.top, p),
    bot: mix(a.bot, b.bot, p),
  };
}

function mix(c1, c2, p) {
  const a = parseInt(c1.slice(1), 16), b = parseInt(c2.slice(1), 16);
  const r = Math.round(lerp((a >> 16) & 255, (b >> 16) & 255, p));
  const g = Math.round(lerp((a >> 8) & 255, (b >> 8) & 255, p));
  const bl = Math.round(lerp(a & 255, b & 255, p));
  return `rgb(${r},${g},${bl})`;
}

export function drawBackground(ctx, t) {
  const c = bgColors(t);
  const g = ctx.createLinearGradient(0, 0, W * 0.25, H);
  g.addColorStop(0, c.top);
  g.addColorStop(1, c.bot);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  // 大气色池：只用极低透明度、超大半径的柔和渐变，
  // 避免出现像"镜头脏点"的独立色块（这是上一版最大的观感问题）。
  const w1 = 1 - seg(t, 4.4, 5.8);
  const w2 = seg(t, 4.8, 5.9) * (1 - seg(t, 10.6, 12.2));
  const w3 = seg(t, 10.8, 12.4);

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  if (w1 > 0.001) {
    pool(ctx, W / 2 + Math.sin(t * 0.21) * 30, H * 0.5, 1180, '#0C4E4A', 0.10 * w1);
  }
  if (w2 > 0.001) {
    pool(ctx, W / 2 + Math.sin(t * 0.2) * 34, 470, 1250, '#0B4A4A', 0.13 * w2);
    pool(ctx, W / 2, 980, 1100, '#0A3240', 0.10 * w2);
  }
  if (w3 > 0.001) {
    pool(ctx, W / 2, 1290, 1500, '#0C4A44', 0.16 * w3);
    pool(ctx, W / 2, 1200, 900, '#116A5E', 0.05 * w3);
  }
  ctx.restore();
}

/** 超大半径柔和色池（比精灵贴图更平滑，不会出现圆形边界） */
function pool(ctx, x, y, r, color, alpha) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, rgba(color, alpha));
  g.addColorStop(0.34, rgba(color, alpha * 0.55));
  g.addColorStop(0.62, rgba(color, alpha * 0.20));
  g.addColorStop(0.84, rgba(color, alpha * 0.05));
  g.addColorStop(1, rgba(color, 0));
  ctx.fillStyle = g;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
}

/** 星尘：极低透明度，只在暗部可辨 */
export function drawStars(ctx, t, alpha = 1) {
  const a0 = alpha * CONFIG.LOOK.starAlpha;
  if (a0 <= 0.001) return;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const s of STARS) {
    const tw = 0.55 + 0.45 * Math.sin(t * s.sp + s.ph);
    const a = s.a * tw * a0;
    if (a < 0.012) continue;
    ctx.fillStyle = s.warm ? rgba(BRAND.gold, a) : rgba('#CFE9F2', a);
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.r, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

/** 胶片颗粒：每帧用 (t) 决定偏移，保证同一 t 结果一致 */
export function drawGrain(ctx, t, strength = CONFIG.LOOK.grain) {
  const tile = grainTile();
  const ox = (hash(Math.floor(t * 30) * 3 + 1) * 256) | 0;
  const oy = (hash(Math.floor(t * 30) * 7 + 5) * 256) | 0;
  ctx.save();
  ctx.globalAlpha = strength;
  for (let y = -oy; y < H; y += 256) {
    for (let x = -ox; x < W; x += 256) ctx.drawImage(tile, x, y);
  }
  ctx.restore();
}

export function drawVignette(ctx, strength = CONFIG.LOOK.vignette) {
  ctx.drawImage(vignetteSprite(W, H, strength), 0, 0);
}

export function drawScrim(ctx, alpha = CONFIG.LOOK.captionScrim) {
  if (alpha <= 0.001) return;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.drawImage(scrimSprite(W, H), 0, 0);
  ctx.restore();
}

/* ------------------------------------------------------------------ 光效 */

/** 加色辉光：以 r 为半径画一张缓存精灵 */
export function drawGlow(ctx, x, y, r, color, alpha = 1, squashY = 1) {
  const s = glowSprite(color);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = clamp(alpha, 0, 1);
  ctx.translate(x, y);
  if (squashY !== 1) ctx.scale(1, squashY);
  ctx.drawImage(s, -r, -r, r * 2, r * 2);
  ctx.restore();
}

export function drawSoftEllipse(ctx, x, y, rx, ry, color, alpha = 1) {
  const s = ellipseGlow(color);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = clamp(alpha, 0, 1);
  ctx.drawImage(s, x - rx, y - ry, rx * 2, ry * 2);
  ctx.restore();
}

/** 细圆环（冲击波 / 轨道线） */
export function strokeRing(ctx, x, y, r, color, alpha = 1, width = 1) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.strokeStyle = rgba(color, clamp(alpha, 0, 1));
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.arc(x, y, Math.max(0.5, r), 0, TAU);
  ctx.stroke();
  ctx.restore();
}

/* ------------------------------------------------------------------ 形状 */

export function rr(ctx, x, y, w, h, r) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.arcTo(x + w, y, x + w, y + rad, rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.arcTo(x + w, y + h, x + w - rad, y + h, rad);
  ctx.lineTo(x + rad, y + h);
  ctx.arcTo(x, y + h, x, y + h - rad, rad);
  ctx.lineTo(x, y + rad);
  ctx.arcTo(x, y, x + rad, y, rad);
  ctx.closePath();
}

export function hairline(ctx, x1, x2, y, color, alpha = 1) {
  ctx.save();
  ctx.strokeStyle = rgba(color, clamp(alpha, 0, 1));
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(x1, y + 0.5);
  ctx.lineTo(x2, y + 0.5);
  ctx.stroke();
  ctx.restore();
}

/* ------------------------------------------------------------------ 文字 */

export function fontOf(size, weight = 400, family = FONTS.sans, style = 'normal') {
  return `${style} ${weight} ${size}px ${family}`;
}

/** 逐字排布（英文宽字距 / 中文标题都走这一条），返回总宽度 */
export function trackedWidth(ctx, text, tracking = 0) {
  let w = 0;
  for (const ch of text) w += ctx.measureText(ch).width + tracking;
  return w - (text.length ? tracking : 0);
}

export function drawTracked(ctx, text, x, y, o = {}) {
  const {
    size = 48, weight = 400, family = FONTS.sans, color = BRAND.ink,
    tracking = 0, align = 'center', alpha = 1, style = 'normal', baseline = 'alphabetic',
  } = o;
  ctx.save();
  ctx.font = fontOf(size, weight, family, style);
  ctx.textAlign = 'left';
  ctx.textBaseline = baseline;
  ctx.fillStyle = color;
  ctx.globalAlpha = clamp(alpha, 0, 1);
  const total = trackedWidth(ctx, text, tracking);
  let cur = align === 'center' ? x - total / 2 : align === 'right' ? x - total : x;
  for (const ch of text) {
    ctx.fillText(ch, cur, y);
    cur += ctx.measureText(ch).width + tracking;
  }
  ctx.restore();
  return total;
}

/** 逐字浮现：alpha + 轻微上浮，progress 0→1 */
export function drawStagger(ctx, text, x, y, o = {}) {
  const {
    size = 44, weight = 400, family = FONTS.serif, color = BRAND.ink,
    tracking = 0, align = 'center', progress = 1, lift = 12,
    step = 0.055, dur = 0.62, alpha = 1, glowColor = null, glow = 0,
  } = o;
  ctx.save();
  ctx.font = fontOf(size, weight, family);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  const total = trackedWidth(ctx, text, tracking);
  let cur = align === 'center' ? x - total / 2 : align === 'right' ? x - total : x;
  const chars = [...text];
  for (let i = 0; i < chars.length; i++) {
    const p = clamp((progress - i * step) / dur);
    if (p > 0.001) {
      ctx.globalAlpha = clamp(p * alpha, 0, 1);
      ctx.fillStyle = color;
      if (glowColor && glow > 0) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = clamp(p * alpha * glow, 0, 1);
        ctx.fillStyle = glowColor;
        ctx.fillText(chars[i], cur, y + (1 - p) * lift);
        ctx.restore();
        ctx.globalAlpha = clamp(p * alpha, 0, 1);
        ctx.fillStyle = color;
      }
      ctx.fillText(chars[i], cur, y + (1 - p) * lift);
    }
    cur += ctx.measureText(chars[i]).width + tracking;
  }
  ctx.restore();
  return total;
}

/* ------------------------------------------------------------------ 镜头 */

/** 以 (fx,fy) 为焦点缩放：用于"推进到细节 → 铺满画面"的转场 */
export function cameraPush(ctx, fx, fy, scale, cx = W / 2, cy = H / 2) {
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);
  ctx.translate(-fx, -fy);
}

export { breathe, TAU };
