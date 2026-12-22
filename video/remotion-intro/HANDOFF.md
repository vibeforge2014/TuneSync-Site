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

## TuneSync Showreel（炫技版，2026-12-13 首版，2026-12-19 v2）

42 秒 · 1920×1080 · 60fps · 120 BPM，合成 ID `TuneSync-Showreel`，源码在 `src/showreel/`，成片 `out/TuneSync-Showreel.mp4`（约 -14 LUFS）。

- 全片只有一个主体：App 图标 ⇄ iPhone。`pose.ts` 用弹簧叠加关键帧驱动它的位置、旋转、形变、分层爆炸、手机墙与退景，任意时刻连续。
- 分镜（小节）：0–1 封面汇聚：演示曲库的封面从远处飞来，在第 2 小节前三拍一拍一批压进中心，第三拍压成一张、变成图标 + 字标（`Covers.tsx`，封面画法与 iOS `StoreAlbumArtwork.swift` 相同）· 2–3 点开图标展开成 App，首页按界面层级分层爆炸 · 4–5 来源滚筒（WebDAV…本地文件夹）+ 光迹 · 6–7 拉远成滚动手机墙 · 8–9 播放器（封面卡组划到下一首）+ 真实音频频谱环 · 10–11 整屏歌词按词扫光（每个词按演唱时长推进，`copy.ts` 的 `weights`），唱完后间奏三点呼吸 · 12–13 时间冻结，人声 / 伴奏分身 · 14–15 录音棚：手机播双轨工作台 → EQ，左侧 EQ 曲线在录屏点下「温暖」预设的同一拍弹到预设形状，四个处理模块每两拍点亮 · 16–17 听歌识曲：标签卡从手机屏幕里浮出，10 秒识别窗口扫过波形，两声声呐后标题 / 艺人 / 专辑 / 流派逐个八分音符补全、封面翻出 · 18 八分音符快剪 · 19 收回成图标，字标与下载徽章。
- 录音棚与识曲两段在 `src/showreel/Features.tsx`。识曲在模拟器里跑不了（ShazamKit 需要真机），所以这段是动效示意，手机里播的是整理好的唱片架；卡片数据是演示曲库里的《晚风 · 顾遥》/ Evening Drift · Arden Vale。
- 画面全部来自 `../native-tour/footage` 的真机录屏（演示数据）；`public/showreel/wall/` 是从录屏抽的缩略图，`cover.png` 是播放器里的封面。
- 配乐是原创程序合成：`swiftc -O scripts/showreel-music.swift -o /tmp/showreel-music && /tmp/showreel-music public/showreel/score.wav`（之后转 16-bit：`ffmpeg -i score.wav -c:a pcm_s16le …`）。冲击点、冻结、滚奏与 `timeline.ts` 的 `S` 段落一一对齐，改分镜时两边一起改。

- 英文版合成 `TuneSync-Showreel-EN`，成片 `out/TuneSync-Showreel-EN.mp4`。文案集中在 `src/showreel/copy.ts`；英文录屏在 `public/showreel/en/`（界面与演示数据均为英文）。英文片尾用与官网一致的文字按钮，不用 Apple 官方徽章。

### 重录素材

取景脚本是 iOS 工程的 `TuneSyncUITests/PromoTourUITests.swift`（`test1Browse` / `test2Sing` / `test3Studio`，录音棚用 `-e2e-recording-studio` 演示录音）。

```bash
cd ../native-tour
python3 record.py && PROMO_LANG=en python3 record.py   # 各约 6–10 分钟，需 iPhone 17 模拟器
python3 cut_showreel.py --sheet 270 330               # 按画面内容核对每个镜头的起点
python3 cut_showreel.py && PROMO_LANG=en python3 cut_showreel.py
```

- **不要直接用 ffmpeg `-ss` 切 `raw.mp4`**：simctl 录屏的解码时间戳比显示时间戳落后一百多秒，ffmpeg 会切到别的镜头。`cut_showreel.py` 先用 macOS 自带的 `avconvert` 转出时间正确的 `clean.mov`，再按显示时间 `trim`。
- `PROMO_MARK` 打点只是参考：XCUITest 发出操作到界面响应有几秒不定的延迟，每次重录都要看联系表重新定 `CLIPS` 起点。`eq` 片段的起点要让「温暖」预设落在片段 3.6 秒处（`Hero.tsx` 里 eq 从 3.3 秒播，`Features.tsx` 的 `WARM_AT` 在第 15 小节 +18 帧）。
- 首页布局没变时 `home-still.png`（分层爆炸切片）和 `wall/` 缩略图不用重抽；布局变了要同步改 `Hero.tsx` 的 `SLICES`。

### 官网用的压缩版

官网首页（`src/components/marketing/Showreel.tsx`）播放 `public/video/showreel-{zh-CN,en}[-vertical].{mp4,jpg}`，每个 10–12 MB。改片后重新压一遍，海报取 8.75 秒（来源滚筒停在 Plex）；片长变了同时改 `i18n/messages/*.json` 里 `home.reel.title` 的秒数。

```bash
# 在 TuneSync-Site 根目录；竖屏用 1800k 码率、海报 720:1280
ffmpeg -i video/remotion-intro/out/TuneSync-Showreel.mp4 -c:v libx264 -preset slow -b:v 2200k -maxrate 3000k -bufsize 6000k \
  -profile:v high -pix_fmt yuv420p -c:a aac -b:a 160k -movflags +faststart public/video/showreel-zh-CN.mp4
ffmpeg -ss 8.75 -i video/remotion-intro/out/TuneSync-Showreel.mp4 -frames:v 1 -vf scale=1600:900 -q:v 4 public/video/showreel-zh-CN.jpg
```

```bash
npx remotion render TuneSync-Showreel out/TuneSync-Showreel.mp4 --codec=h264 --crf=16 --audio-bitrate=320k
npx remotion render TuneSync-Showreel-EN out/TuneSync-Showreel-EN.mp4 --codec=h264 --crf=16 --audio-bitrate=320k
npx remotion render TuneSync-Showreel-Vertical out/TuneSync-Showreel-Vertical.mp4 --codec=h264 --crf=16 --audio-bitrate=320k
npx remotion render TuneSync-Showreel-EN-Vertical out/TuneSync-Showreel-EN-Vertical.mp4 --codec=h264 --crf=16 --audio-bitrate=320k
```

- 9:16 竖屏（1080×1920）与横屏共用同一套镜头和配乐，只是构图不同：文字放在上方、手机居中偏下并整体放大 1.3 倍（`pose.ts` 的 `buildKeys(P)` 与 `PORTRAIT_SCALE`）；人声分离段三台手机并排，声波移到手机下方；英文歌词在竖屏里每句折成两行。舞台尺寸统一从 `useStage()` 读取。

## TuneSync 1.0.33 新版本宣传片（2026-12-22）

58.8 秒 · 60fps · 100 BPM，合成 ID `TuneSync-WhatsNew`（1920×1080）与 `TuneSync-WhatsNew-Vertical`（1080×1920），源码在 `src/whatsnew/`，只有中文版。

- 先讲核心功能，1.0.33 的新功能穿插其中，副标题前带「新」标（`score.json` 的 `isNew`）。片头和片尾都不放版本号。背景是 App 的主题极光：`Aurora.tsx` 按 `MusicAuroraBackground.swift` 浅色模式的 3×3 MeshGradient 重绘，配色、漂移公式和淡出遮罩一致，只把漂移调快 3 倍、高度放到 0.95 屏。不要拿演示歌曲的封面做背景，它只出现在播放器和封面位置。
- 分镜（小节）：0 片头 · 2 直连 WebDAV · 4 第三方媒体服务器 · 6 刮削整理 · 8 识别没匹配到的音频 · 10 匹配原版专辑 · 12 逐字歌词 · 14 时间偏移 · 16 端侧人声分离 · 18 歌手页 · 19 手机 → Duo 横 → Duo 竖 → iPad · 22 片尾。核心功能的四段在 `Core.tsx`。
- 人声分离一段，人声音量拧到 0 时配乐的主旋律同步淡出（`gains`，音高 0 = 不发声）。媒体服务器只写名字，不用第三方商标图形。
- `src/whatsnew/score.json` 是唯一的节拍表：文案每个字的点亮时刻和旋律音高都在里面，画面和配乐共用。「歌词慢了半拍」一句，画面和旋律都真的晚 0.4 秒。
- 界面不是录屏：制作时本机没有 iOS 模拟器运行时，而且演示歌词只有逐行时间轴，拍不出逐字扫光。播放器四种布局的坐标按实机截图量取（`Player.tsx` 的 `LAYOUTS`），歌手页和歌词时间胶囊按 SwiftUI 源码复刻，内容都是演示数据。

```bash
node scripts/whatsnew-music.mjs build/whatsnew-raw.wav
ffmpeg -y -i build/whatsnew-raw.wav -af loudnorm=I=-14:TP=-1.2:LRA=9 -ar 48000 -c:a pcm_s16le public/whatsnew/score.wav
npx remotion render TuneSync-WhatsNew out/TuneSync-WhatsNew.mp4 --codec=h264 --crf=15 --audio-bitrate=320k
npx remotion render TuneSync-WhatsNew-Vertical out/TuneSync-WhatsNew-Vertical.mp4 --codec=h264 --crf=15 --audio-bitrate=320k
```
