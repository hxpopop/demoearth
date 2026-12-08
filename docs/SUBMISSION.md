# DemoEarth 视频工程

[参赛视频工程](../submission.html)将动画片头、约 69 秒的门户操作、三张 TeleAgent Skill 界面截图和片尾编排成约 2 分 40 秒的 WebCodecs 视频。[片头工程](../promo.html)可单独预览。

## 内容

1. **00:00–00:35** 片头和三个主要演示场景概览。
2. **00:35–01:44** 周末旅行、试卷体检、老照片修复和更多场景入口的实际操作。
3. **01:44–02:30** 示例数据如何整理为 Skill，以及如何结合个性化输入使用 TeleAgent。
4. **02:30–02:40** 片尾署名及网站入口。

Skill 截图展示任务说明和能力入口。录屏展示网站中的预置体验数据。真实任务的结果随日期、预算、题目、照片和偏好而变。

## 预览和导出

在项目根目录运行 `python tools/serve.py 8848`，在 Edge 或 Chrome 打开 [参赛视频工程](http://127.0.0.1:8848/submission.html)。工程自动读取 [assets/submission/](../assets/submission/) 下的脱敏录屏和三张截图，也可以在页面中替换素材。点击「导出 MP4」生成 1920 × 1080、30 fps 的视频，输出位于本地的 `out/`。浏览器需要支持 WebCodecs 的 H.264 和 AAC 编码。

公开录屏省去系统任务栏、浏览器工具栏和原始音轨。[Release](https://github.com/hxpopop/demoearth/releases/tag/public-demo-2026-12) 提供参赛长版与 36 秒片头的无配乐预览。自行导出时，可将有权使用的音频文件放在 `assets/bgm.mp3`。
