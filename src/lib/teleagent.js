/**
 * TeleAgent 角标 / 锁标
 * 标志用原生位图（40px 原图，按 ≤40px 绘制保持清晰），
 * 文字用 canvas 绘制（任意尺寸都锐利），避免把小截图放大会发虚。
 */
import { BRAND, FONTS } from '../config.js';
import { clamp, rgba } from './util.js';
import { ASSETS } from '../assets.js';

const MARK = () => ASSETS.images.teleagentMark;

/**
 * @param {object} o
 *   x, y        左上角
 *   h           标志高度
 *   alpha       整体透明度
 *   textSize    英文尺寸（默认 h*0.54）
 *   subSize     中文尺寸（默认 h*0.34）
 *   sub         是否显示「星辰超级智能体」
 *   align       'left' | 'right'（right 时 x 为右边界）
 */
export function drawTeleAgentLockup(ctx, o) {
  const {
    x, y, h = 30, alpha = 1, textSize = null, subSize = null,
    sub = true, align = 'left',
  } = o;
  const img = MARK();
  if (!img || alpha <= 0.003) return 0;

  const ts = textSize || h * 0.54;
  const ss = subSize || h * 0.34;
  const gap = h * 0.28;

  const en = 'TeleAgent';
  const zh = '星辰超级智能体';
  ctx.save();
  ctx.font = `500 ${ts}px ${FONTS.sans}`;
  const enW = ctx.measureText(en).width;
  ctx.font = `400 ${ss}px ${FONTS.sans}`;
  const zhW = sub ? ctx.measureText(zh).width : 0;
  const textW = Math.max(enW, zhW);

  const totalW = h + gap + textW;
  const x0 = align === 'center' ? x - totalW / 2 : align === 'right' ? x - totalW : x;

  ctx.globalAlpha = clamp(alpha, 0, 1);

  // 标志（原图 40px，保持等比）
  ctx.drawImage(img, x0, y, h, h);

  // 文字
  const tx = x0 + h + gap;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#F2F6FD';
  ctx.font = `500 ${ts}px ${FONTS.sans}`;
  ctx.fillText(en, tx, y + h * (sub ? 0.52 : 0.66));

  if (sub) {
    ctx.fillStyle = rgba(BRAND.ink, 0.55);
    ctx.font = `400 ${ss}px ${FONTS.sans}`;
    ctx.fillText(zh, tx, y + h * 0.94);
  }

  ctx.restore();
  return totalW;
}

/** 角标尺寸（不绘制，只算宽度） */
export function measureTeleAgent(ctx, h = 30, sub = true) {
  const ts = h * 0.54, ss = h * 0.34;
  ctx.save();
  ctx.font = `500 ${ts}px ${FONTS.sans}`;
  const en = ctx.measureText('TeleAgent').width;
  ctx.font = `400 ${ss}px ${FONTS.sans}`;
  const zh = sub ? ctx.measureText('星辰超级智能体').width : 0;
  ctx.restore();
  return h + h * 0.28 + Math.max(en, zh);
}
