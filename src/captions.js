/**
 * 字幕系统：时间轴驱动，逐字浮现，末段渐隐。
 * 与画面解耦——只读 CAPTIONS，不参与场景计算。
 */
import { CAPTIONS, CONFIG, FONTS, BRAND } from './config.js';
import { seg, win, E, clamp, rgba } from './lib/util.js';
import { drawStagger, drawTracked } from './lib/draw.js';

export const CAPTION_BASE_Y = 944;

/** 当前时刻字幕的总可见度（用于字幕托底的强度） */
export function captionPresence(t) {
  let a = 0;
  for (const c of CAPTIONS) {
    if (c.silent) continue;
    a = Math.max(a, win(t, c.t0, c.t1, 0.4, 0.5));
  }
  return a;
}

export function drawCaptions(ctx, t) {
  for (const c of CAPTIONS) {
    if (c.silent) continue;
    const life = win(t, c.t0, c.t1, 0.42, 0.52);
    if (life <= 0.001) continue;

    const baseY = c.y || CAPTION_BASE_Y;
    const size = c.size || 42;
    const family = c.family === 'sans' ? FONTS.sans : FONTS.serif;
    const tracking = c.tracking != null ? c.tracking : 1.8;

    // 眉头标签
    if (c.eyebrow) {
      const ep = E.out3(seg(t, c.t0, c.t0 + 0.7));
      ctx.save();
      ctx.globalAlpha = 0.40 * ep * life;
      drawTracked(ctx, c.eyebrow, CONFIG.W / 2, baseY - 62, {
        size: 12.5, weight: 400, tracking: 5.2, color: BRAND.ink, align: 'center',
      });
      ctx.restore();
      // 标签旁的两段细线
      const lw = 26 * ep;
      ctx.save();
      ctx.strokeStyle = rgba(BRAND.mint, 0.32 * life);
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(CONFIG.W / 2 - 168, baseY - 66);
      ctx.lineTo(CONFIG.W / 2 - 168 + lw, baseY - 66);
      ctx.moveTo(CONFIG.W / 2 + 168, baseY - 66);
      ctx.lineTo(CONFIG.W / 2 + 168 - lw, baseY - 66);
      ctx.stroke();
      ctx.restore();
    }

    // 正文：0.9 秒内逐字浮出
    const prog = clamp(seg(t, c.t0, c.t0 + 0.95));
    const lines = String(c.text).split('\n');
    for (let i = 0; i < lines.length; i++) {
      ctx.save();
      ctx.globalAlpha = life;
      drawStagger(ctx, lines[i], CONFIG.W / 2, baseY + i * (size * 1.34), {
        size,
        weight: c.weight || 400,
        family,
        color: '#F4FCF8',
        tracking,
        align: 'center',
        progress: prog,
        lift: 14,
        step: c.step != null ? c.step : 0.05,
        dur: c.dur != null ? c.dur : 0.6,
        alpha: 1,
        glowColor: rgba(BRAND.mintSoft, 0.30),
        glow: 0.5,
      });
      ctx.restore();
    }
  }
}
