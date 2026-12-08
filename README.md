# DemoEarth · AI 场景体验站

**让想象，即刻发生。**

DemoEarth 是面向营业厅和日常体验的 AI 场景演示网站。通过可操作的旅行路线、学情报告、老照片对比和家庭待办，帮助体验者看清 AI 能交付什么，再在 TeleAgent 中结合自己的条件尝试个性化任务。

[在线体验](https://www.demoearth.online/) · [厅店 A4 体验海报](docs/materials/store-ai-guide-a4.png) · [下载离线演示资料和视频](https://github.com/hxpopop/demoearth/releases/tag/public-demo-2026-12)

![DemoEarth 门户首页，展示周末旅行、试卷体检和老照片修复入口](docs/images/home.png)

## 体验场景

- [AI 周末旅行](AI短途旅行.html) — 选择城市和出行条件，查看路线、交通、预算和待核实事项。路线是离线示例，配图为 AI 生成示意。
- [AI 试卷体检](AI试卷体检.html) — 用匿名样卷体验错因定位、知识点地图、代表题讲解和针对性练习。上传的试卷文件仅供本地预览。
- [AI 老照片修复](AI照片修复.html) — 用内置样片对比修复前后，体验家庭影像故事。本地上传用于预览，修复效果由样片展示。
- [AI 家长待办提醒](AI家长待办提醒.html) — 把模拟班级群通知整理成带有来源的家庭待办。此页面可独立打开。

门户收录旅行、试卷和照片三个入口，健康、职场和财富是规划中的场景。各页面以示例数据展示交付形式，体验无需模型 API 密钥。

## 本地运行

下载或克隆仓库，在根目录用 Python 3 启动本地服务。使用新版 Edge 或 Chrome 打开 [本地门户](http://127.0.0.1:8848/)。

```sh
python tools/serve.py 8848
```

[宣传片工程](promo.html)和[参赛视频工程](submission.html)也通过此服务预览。MP4 导出依赖浏览器的 WebCodecs。厅店可从 Release 下载离线 ZIP，解压后直接打开四个独立 HTML。

## 资料与源码

- [演示门户](index.html)与四个场景页面使用 HTML、CSS 和 JavaScript。配图和示例素材在 [assets/](assets/)。
- [视频制作说明](docs/SUBMISSION.md)整理参赛片结构、演示素材与导出步骤。[时间轴](docs/TIMELINE.md)和[制作 Skill](docs/SKILL.md)保留片头的制作方法，渲染和导出源码位于 [src/](src/)。
- [厅店 A4 体验海报](docs/materials/store-ai-guide-a4.png)适合现场陈列，也可随离线 ZIP 分发。

## 许可

项目代码采用 [MIT 许可](LICENSE)。内置依赖保留各自许可与声明，包括 [mp4-muxer](vendor/mp4-muxer.LICENSE) 和页面内嵌的 GSAP。第三方商标、截图和素材适用各自权利条款。
