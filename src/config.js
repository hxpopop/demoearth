/**
 * CONFIG —— 全局参数（唯一事实来源）
 * ---------------------------------------------------------------
 * 品牌与场景取自同目录新版 index.html（DemoEarth · AI 场景探索馆）：
 *   金属金 #E9C98A / 青 #4FE8D0 / 紫 #B79BFF / 琥珀 #FFC46B / 深空底 #04070D
 *   3 个可体验：旅行先知 / 智慧洞察 / 时光回溯
 *   3 个即将到来：健康守护 / 职场启航 / 财富探索
 * 30 秒版结构：想法 → AI 执行 → 真实作品 → 更多场景 → TeleAgent → 品牌
 */

export const CONFIG = {
  W: 1920,
  H: 1080,
  FPS: 30,
  DUR: 36,
  TITLE: 'DemoEarth',
  SUBTITLE: '让 AI 的能力，看得见、用得上。',
  VERSION: 'v6-submission-ready',

  // 设计节拍网格（96 BPM）：品牌点 26.25 s 正好第 42 拍
  BEAT: {
    bpmHint: 96,
    offset: 0,
    mode: 'auto',
  },

  LOOK: {
    grain: 0.036,
    vignette: 0.50,
    captionScrim: 0.40,
    starAlpha: 0.95,
  },

  EXPORT: {
    videoBitrate: 16_000_000,
    audioBitrate: 192_000,
    keyFrameEvery: 2,
    scale: 1,
    fps: 30,
    sink: true,
  },

  /** 声音：接入用户提供的《若如初见》Remix */
  AUDIO: {
    mode: 'auto',
    title: 'We Never (Remix)（若如初见）',
    artist: 'Hi Noise / 秋成',
    trimStart: 0.152,      // 只跳过 152ms，让整片的 0.625s 网格对上歌曲拍点
    gain: 0.84,            // 原曲峰值 +0.23 dBFS（有轻微削波），降 1.5 dB 再编码
    fadeIn: 0.35,
    fadeOut: 1.8,
  },
};

/** 品牌色板（与门户一致） */
export const BRAND = {
  bg0: '#04070D',
  bg1: '#060C16',
  bg2: '#0A1522',
  ink: '#F2F6FD',
  inkDim: 'rgba(228,238,252,0.68)',

  gold: '#E9C98A',
  goldBright: '#F8EAC8',
  goldDeep: '#B08A4E',

  mint: '#4FE8D0',
  mintSoft: '#8FF6E6',
  mintDeep: '#136E68',

  violet: '#B79BFF',
  amber: '#FFC46B',
  ice: '#7FB6D9',
};

export const FONTS = {
  sans: '"Noto Sans SC","HarmonyOS Sans SC","Microsoft YaHei",system-ui,sans-serif',
  serif: '"Noto Serif SC","Songti SC","STSong",serif',
  mono: '"Consolas","Cascadia Mono","SFMono-Regular",monospace',
  tech: '"Bahnschrift","DIN Alternate","Segoe UI",sans-serif',
};

/** 分镜：15s 一个叙事单元，重叠区是交叉过渡（不出现黑帧） */
export const SCENES = [
  { id: 'spark',  t0: 0.0,  t1: 4.97,  label: '01', name: '一个想法' },
  { id: 'planet', t0: 5.0,  t1: 11.05, label: '02', name: 'AI 执行' },
  { id: 'scenes', t0: 11.0, t1: 20.02, label: '03', name: '真实作品' },
  { id: 'agent',  t0: 20.0, t1: 26.05, label: '04', name: 'TeleAgent' },
  { id: 'brand',  t0: 26.0, t1: 31.0,  label: '05', name: '品牌' },
  { id: 'thanks', t0: 30.0, t1: 36.0,  label: '06', name: '感谢观看' },
];

/**
 * 字幕时间轴
 * silent:true 表示只作为时间轴记录，不在画面重复绘制。
 */
export const CAPTIONS = [
  { t0: 0.90, t1: 4.45, eyebrow: 'DEMOEARTH / TELEAGENT 能力展示入口', text: '让 AI 能力，变成身边的服务' },
  { t0: 6.00, t1: 10.60, eyebrow: '02 / 面向厅店体验', text: '从抽象能力，到可体验的场景' },
  { t0: 11.70, t1: 15.25, eyebrow: '03 / 三个场景入口', text: '短途旅行 · 试卷体检 · 老照片修复' },
  { t0: 16.60, t1: 19.25, eyebrow: '04 / 敬请期待', text: '更多场景，连接 TA 技能广场' },
  { t0: 20.80, t1: 23.15, eyebrow: '05 / 能力流程示意', text: '描述需求，调用 Skill，生成结果' },
  { t0: 23.45, t1: 25.55, eyebrow: '06 / 接下来观看实际操作', text: '用真实操作，展示实际效果' },
  {
    t0: 26.25, t1: 26.95, eyebrow: '', text: 'DemoEarth', silent: true,
    note: '品牌名由主标题承担，字幕条不重复',
  },
  {
    t0: 27.15, t1: 30.05, eyebrow: '', text: '让 AI 的能力，看得见、用得上。',
    y: 612, size: 42, family: 'serif', tracking: 2.6, step: 0.028, dur: 0.42,
  },
  {
    t0: 30.6, t1: 35.2, eyebrow: '', text: '感谢观看', silent: true,
    note: '收尾段由 scenes/thanks.js 单独排版（衬线大字 + 英文小字）',
  },
];

/** 可体验场景卡：位置 / 入场时间与门户 01–03 对应 */
export const CARDS = [
  {
    id: 'travel', index: '01', title: '旅行先知', en: 'THE TRAVEL ORACLE',
    sub: 'AI 短途旅行策划师', accent: '#4FE8D0',
    enter: 11.25, x: 505, y: 436, from: { dx: -280, dy: 40, rot: -0.16 },
  },
  {
    id: 'exam', index: '02', title: '智慧洞察', en: "THE SCHOLAR'S EYE",
    sub: 'AI 试卷体检中心', accent: '#B79BFF',
    enter: 12.50, x: 968, y: 352, from: { dx: 0, dy: 150, rot: 0.0 },
  },
  {
    id: 'photo', index: '03', title: '时光回溯', en: 'THE MEMORY KEEPER',
    sub: 'AI 老照片修复馆', accent: '#FFC46B',
    enter: 13.75, x: 1428, y: 436, from: { dx: 280, dy: 40, rot: 0.16 },
  },
];

/** 即将到来的场景（新版门户 group:'future'） */
export const GHOST = [
  { id: 'health', name: '健康守护', role: 'AI 健康管理', accent: '#4FD8C0', enter: 16.55, x: 596 },
  { id: 'career', name: '职场启航', role: 'AI 求职就业', accent: '#8FA8FF', enter: 17.10, x: 960 },
  { id: 'wealth', name: '财富探索', role: 'AI 投资认知', accent: '#E8C98A', enter: 17.65, x: 1324 },
];

/** TeleAgent 段：一句需求 → 三个 Skill → 一件交付物 */
export const AGENT = {
  prompt: '周末想去溧阳，顺路拍一组照片',
  skills: [
    { name: '路线规划', tag: 'Travel', accent: '#4FE8D0' },
    { name: '图像处理', tag: 'Image', accent: '#FFC46B' },
    { name: '文档生成', tag: 'Docs', accent: '#8FA8FF' },
  ],
  result: {
    kicker: '流程示意',
    title: '溧阳 · 2 天 1 夜',
    sub: '周末自驾 · 顺路拍照',
    rows: [
      ['路线', '根据出发地与时间安排行程'],
      ['预算', '按出行偏好整理费用参考'],
      ['交付', '生成可查看的行程方案'],
    ],
    foot: '示意画面 · 实际结果见后续录屏',
  },
};

/** 结尾场景胶囊 */
export const DOCK = [
  { text: '旅行先知', enter: 27.55 },
  { text: '智慧洞察', enter: 27.70 },
  { text: '时光回溯', enter: 27.85 },
];
