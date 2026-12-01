# TuneSync 产品介绍视频交接

这份交接用于继续编辑 TuneSync 的简体中文产品介绍片。当前版本为 **24 秒、1920 × 1080、30 fps**，采用 **Google Flow（Veo 3.1）快节奏真实生活实拍 + Remotion Retina 实机界面混剪** 结构，主合成 ID 为 `TuneSync-Intro`。片尾文案是「已上架 App Store」，下方是 Apple 官方简体中文下载徽章。

## 工程和预览

源码和媒体素材位于 `video/remotion-intro` 目录：

```bash
cd video/remotion-intro
```

- [整片 Studio 预览](http://localhost:3001/TuneSync-Intro)
- [Low Tide Lantern 配乐版预览](http://localhost:3001/TuneSync-Low-Tide-Lantern)
- [片尾独立预览](http://localhost:3001/Closing)
- 本机验证使用 Node.js 24.14.1，Remotion 依赖锁定在 4.0.547。需要重启预览时执行：

```bash
npm ci
npm run dev -- --no-open --port=3001
```

## 时间轴与实拍+界面混剪调度

相邻镜头通过 12 帧（半长 6 帧）定制空间/光学转场衔接，五个转场的中心严格落在 4、8、12、16、20 秒，与 120 BPM 配乐重拍和音效点完全对齐。全片 8 张实机截图均统一洁净 `9:41` 状态栏（`1206 × 2622` 原生分辨率），并由 `src/visuals.tsx` 中的 `LiveClip` 组件精确裁切、去音、调色与方向压暗叠合两段实拍素材（均已校验零串帧）。

| 时间 | 场景文件 | 镜头调度与转场 |
| --- | --- | --- |
| 0–4 秒 | `src/scenes/Opening.tsx` | 开场 0–1.5s 接入 `flow-clip-a.mp4` 阳光简约室内戴耳机实拍钩子（镜像构图留出左侧标题区），卡拍弹出 `TuneSync` 与「你的 NAS 无损音乐播放器」，1.3s 起快速转入黑曜石珊瑚边光下的 3D Hero 实机 `home.webp`。 |
| 4 秒切点 | `studioTrack` | 纯 GPU 影棚轨道横移跟拍（带 1D 水平快门运动模糊），自然衔接第二幕。 |
| 4–8 秒 | `src/scenes/Sources.tsx` | 「01 · 多端接入 / 音乐在哪，就从哪听」，先以 `flow-clip-c.mp4` 暗调金属声卡旋钮微距实拍起幅（右向压暗突显右侧标题），Beat 2 卡拍切入 `sources.webp`（WebDAV / SMB / Plex / Jellyfin / Emby / Navidrome）扫描光效与 6s 拉远全景。 |
| 8 秒切点 | `depthSlide` | 空间纵深接力，前幕退入暗部纵深，后幕携珊瑚光学切边顺滑滑入。 |
| 8–12 秒 | `src/scenes/Library.tsx` | 「02 · 后台整理 / 边扫描，边听歌」，先以 `flow-clip-c.mp4` 夜间沙发珊瑚落地灯戴耳机听歌实拍点题，Beat 2 切入前景 `metadata.webp`（`0 失败` 与实时推进珊瑚色刮削进度条），10s 重拍触发 f/1.8 变焦（Rack Focus）合焦至真实中文专辑墙 `albums.webp`。 |
| 12 秒切点 | `spatialPrism` | 3D 玻璃棱镜折面，前后两幕沿发光珊瑚色竖向棱线在暗空间中严丝合缝转出。 |
| 12–16 秒 | `src/scenes/Listening.tsx` | 「03 · 无损歌词 / 无损听歌，歌词跟上」，先以 `flow-clip-c.mp4` 0.62× 丝滑慢动作钛金属 Hi-Fi 耳机（珊瑚+靛蓝边光）特写起幅，衔接《晚风 · 顾遥》`player.webp` 与峰值频谱；14s 高潮重拍触发 3D 翻镜切入滚动简体中文歌词 `lyrics.webp`，切点前字幕优雅退场。 |
| 16 秒切点 | `waveformWipe` | 160 点平滑 OLED 发光声波曲线自下而上切幕带出 K 歌舞台。 |
| 16–20 秒 | `src/scenes/Karaoke.tsx` | 「04 · K 歌录音 / 跟着伴奏唱，录下自己的版本」，0–1.6s 双镜头快节奏实拍蒙太奇（`flow-clip-a.mp4` 珊瑚光录音室对电容麦欢唱 → `flow-clip-c.mp4` 转动混音旋钮闪切），卡拍无缝切入双机 `karaoke.webp` 与 `studio.webp`（1206×2622《后期混音》双轨波形 + 实时走动播放头）。 |
| 20 秒切点 | `squirclePortal` | 居中 TuneSync 圆角方框（Squircle）向四周平滑绽放，展开米白画廊片尾。 |
| 20–24 秒 | `src/scenes/Closing.tsx` | 米白色片尾，TuneSync 图标和名称居中，「已上架 App Store」下方放黑色官方简体中文下载徽章。徽章在末次转场结束后固定清晰显示，背景声波环随 22s–23.5s 尾音自然静止。 |

## 编辑入口和素材

- `src/Root.tsx` 注册主合成（`TuneSync-Intro`）、备选配乐合成（`TuneSync-Low-Tide-Lantern`）、无字幕干净底片（`TuneSync-Flow-Clean`）与六个独立镜头。
- `src/Composition.tsx` 管理镜头顺序、5 套自定义转场和配乐切换。
- `src/transitions.tsx` 实现 `studioTrack`、`depthSlide`、`spatialPrism`、`waveformWipe`、`squirclePortal` 五套原创转场。
- `src/timing.ts` 定义 120 BPM 节拍、重拍脉冲与片尾衰减函数。`src/SignalField.tsx` 管理声学刻度盘、扩散波纹与多形态频谱仪表。
- `src/visuals.tsx` 和 `src/film.css` 提供 `LiveClip` 实拍混剪层（基于 `@remotion/media` `<Video muted />`，带精确 `trimBefore`、方向渐变暗幕与电影调色）、3D 视差舞台、35mm 微颗粒和手机框组件。
- `public/product/flow-clip-a.mp4`（2.3 MB，1280×720 24fps）与 `public/product/flow-clip-c.mp4`（1.8 MB，1280×720 24fps）为 Google Flow（Veo 3.1 - Fast）生成的快节奏真实生活与硬件实拍素材，已精确测算内部镜切时间点并留足安全余量。
- `public/product/score-tech.mp3` 为 24 秒、48 kHz 立体声 320 kbps 科技感轻快电音配乐（`TuneSync-Low-Tide-Lantern` 使用 `public/product/low-tide-lantern-preview.wav`，原曲由 WSOS 以 CC0 1.0 发布：[曲目](https://wsos.app/music/low-tide-lantern) · [授权清单](https://wsos.app/media/music/LICENSES.json)）。
- `public/product/albums.webp` 为项目真实中文专辑墙截图；`public/product/app-store-download-zh-cn.svg` 为 Apple 官方简体中文下载徽章，按原始比例缩放并留足周边空间。

## 验证和导出

全片 8 张实机截图均已统一为 **1206 × 2622 原生高清 `9:41` 简体中文素材**，并与两段实拍素材完成色温、压暗与构图 eye-line 统一对齐。

已通过 `npm run lint`（ESLint + TypeScript）、全片关键帧核验、Remotion Studio 720 帧播放验证，并已导出 **CRF 12 高码率母版成片** `out/TuneSync-Intro.mp4` 及静帧 `out/TuneSync-cover.png`、`out/TuneSync-ending.png`。

2026-11-28 归档了《Low Tide Lantern》配乐版，文件为 `out/archive/2026-11-28-low-tide-lantern/TuneSync-Intro-Low-Tide-Lantern.mp4`。

```bash
npm run lint
npx remotion still TuneSync-Intro out/TuneSync-cover.png --frame=75
npx remotion still TuneSync-Intro out/TuneSync-ending.png --frame=668
npx remotion render TuneSync-Intro out/TuneSync-Intro.mp4 --codec=h264 --crf=12 --audio-bitrate=320k
```
