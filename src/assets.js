/**
 * ASSETS —— 素材预加载
 * 正式渲染前必须完成：字体度量可用、音频已解码（或已合成）。
 * 任何一项没准备好，render(t) 的文字宽度和画面呼吸都会变，导出就会出现首帧抖动。
 */
import { initAudio, AUDIO } from './audio.js';

const FONT_SPECS = [
  '300 108px "Noto Sans SC"',
  '400 42px "Noto Serif SC"',
  '400 22px "Noto Sans SC"',
  '500 22px "Noto Sans SC"',
  '400 12px "Noto Sans SC"',
  '600 11px "Noto Sans SC"',
  '500 15px "Noto Sans SC"',
  '400 10px "Noto Sans SC"',
];

/** 需要预加载的位图 */
const IMAGE_SRC = {
  teleagentMark: 'assets/teleagent-mark.png',
};

export const ASSETS = {
  ready: false,
  fonts: [],
  fontOk: false,
  audio: null,
  audioSource: 'none',
  images: {},
  error: null,

  async preload(onStatus = () => {}) {
    // 1) 字体：先显式 load，再等 fonts.ready，避免首次 measureText 拿到回退字体
    try {
      await Promise.all(FONT_SPECS.map((s) => document.fonts.load(s).catch(() => null)));
      await document.fonts.ready;
      this.fonts = FONT_SPECS;
      this.fontOk = document.fonts.check('300 108px "Noto Sans SC"');
    } catch (e) {
      this.error = e;
    }

    // 2) 位图（TeleAgent 标志）
    await Promise.all(Object.entries(IMAGE_SRC).map(([k, src]) => new Promise((res) => {
      const img = new Image();
      img.onload = () => { this.images[k] = img; res(); };
      img.onerror = () => { res(); };
      img.src = src;
    })));

    // 3) 音频：用户 BGM 优先，否则合成占位垫乐；两种情况都会产出分析结果
    try {
      await initAudio(onStatus);
      this.audio = AUDIO.buffer;
      this.audioSource = AUDIO.source;
    } catch (e) {
      this.error = e;
      onStatus('音频不可用，将以无声预览');
    }

    this.ready = true;
    return this;
  },
};
