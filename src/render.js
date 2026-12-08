/**
 * render(t) —— 全片唯一入口。
 * 纯函数：同一 t 永远得到同一帧（无 Math.random、无上一帧状态）。
 * 场景在这里按时间分派，转场在重叠区完成。
 */
import { CONFIG, SCENES } from './config.js';
import { seg, E, clamp, rgba, smooth } from './lib/util.js';
import { drawBackground, drawStars, drawGrain, drawVignette, drawScrim } from './lib/draw.js';
import { drawAct1 } from './scenes/act1.js';
import { drawAct2 } from './scenes/act2.js';
import { drawAct3 } from './scenes/act3.js';
import { drawAct4 } from './scenes/act4.js';
import { drawBrand } from './scenes/brand.js';
import { drawThanks } from './scenes/thanks.js';
import { drawCaptions, captionPresence } from './captions.js';
import { drawTeleAgentLockup } from './lib/teleagent.js';

const SCENE_FN = {
  spark: drawAct1,
  planet: drawAct2,
  scenes: drawAct3,
  agent: drawAct4,
  brand: drawBrand,
  thanks: drawThanks,
};

/** 转场闪光：光点铺满 → 白场 → 星球凝出；品牌落点再给一次金闪 */
function drawFlash(ctx, t) {
  let a = 0;
  let cx = 960, cy = 540;

  const rise = seg(t, 4.74, 4.90);
  const fall = seg(t, 4.90, 5.10);
  const f1 = Math.pow(rise, 1.6) * (1 - fall) * 0.80;
  if (f1 > a) { a = f1; cx = 960; cy = 540; }

  const rise2 = seg(t, 26.14, 26.26);
  const fall2 = seg(t, 26.26, 26.62);
  const f2 = rise2 * (1 - fall2) * 0.10;
  if (f2 > a) { a = f2; cx = 960; cy = 430; }

  if (a <= 0.001) return;

  // 紧实的光核：半径小、中心亮、边缘快速衰减 —— 避免整屏"灰雾"
  const R = f1 > 0.01 ? 640 : 520;
  const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, R);
  g.addColorStop(0, `rgba(255,255,255,${a})`);
  g.addColorStop(0.16, `rgba(255,250,236,${a * 0.72})`);
  g.addColorStop(0.38, `rgba(233,201,138,${a * 0.30})`);
  g.addColorStop(0.66, `rgba(160,120,60,${a * 0.06})`);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.save();
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, CONFIG.W, CONFIG.H);
  ctx.restore();
}

/** 常驻角标：整片悬浮，TeleAgent 段加亮，品牌段让位 */
function badgeAlpha(t) {
  const keys = [
    [0.00, 0.00], [0.55, 0.00], [1.35, 0.46], [19.90, 0.46],
    [20.90, 0.68], [25.90, 0.68], [26.80, 0.28], [29.90, 0.28],
    [30.80, 0.50], [35.20, 0.50], [35.95, 0.00], [36.00, 0.00],
  ];
  for (let i = 0; i < keys.length - 1; i++) {
    const [t0, a0] = keys[i], [t1, a1] = keys[i + 1];
    if (t >= t0 && t <= t1) return a0 + (a1 - a0) * ((t - t0) / (t1 - t0 || 1));
  }
  return 0;
}

function drawBrandBadge(ctx, t) {
  const a = badgeAlpha(t);
  if (a <= 0.003) return;
  drawTeleAgentLockup(ctx, {
    x: CONFIG.W - 30,
    y: 30,
    h: 34,
    alpha: a,
    textSize: 17,
    subSize: 11,
    sub: true,
    align: 'right',
  });
}

/**
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} t 绝对时间（秒）
 * @param {object} opts {scale, fx}
 */
export function render(ctx, t, opts = {}) {
  const { W, H } = CONFIG;
  const scale = opts.scale || 1;
  const fx = opts.fx || null;

  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
  ctx.clearRect(0, 0, W, H);

  // 背景与星尘
  drawBackground(ctx, t);
  drawStars(ctx, t, 0.35 + 0.65 * seg(t, 0.15, 1.4));

  // 场景
  for (const s of SCENES) {
    if (opts.endingOnly && s.id !== 'thanks') continue;
    if (t >= s.t0 && t < s.t1) {
      const fn = SCENE_FN[s.id];
      if (fn) fn(ctx, t, fx, opts);
    }
  }

  // 转场
  drawFlash(ctx, t);

  // 字幕托底 + 字幕
  const present = opts.endingOnly ? 0 : captionPresence(t);
  if (present > 0.01) drawScrim(ctx, CONFIG.LOOK.captionScrim * present);
  if (!opts.endingOnly) drawCaptions(ctx, t);

  // 质感层
  drawGrain(ctx, t, CONFIG.LOOK.grain);
  drawVignette(ctx, CONFIG.LOOK.vignette);

  // 常驻 TeleAgent 角标（压在最上层，字幕之外不与任何元素抢位）
  drawBrandBadge(ctx, t);

  // 收尾：最后 1.2 秒淡出到近黑，给播放器一个干净的落点
  if (t > CONFIG.DUR - 1.2) {
    const k = seg(t, CONFIG.DUR - 1.2, CONFIG.DUR);
    ctx.save();
    ctx.fillStyle = `rgba(2,4,7,${0.85 * smooth(k)})`;
    ctx.fillRect(0, 0, W, H);
    ctx.restore();
  }
}
