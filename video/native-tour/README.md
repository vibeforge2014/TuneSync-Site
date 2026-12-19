# TuneSync 真机巡览介绍片

一支 54 秒、1920×1080、60fps 的产品介绍片，全部画面来自 App 的真实运行录屏，不用截图摆拍。素材用的是内置演示数据（`-e2e-store-capture`，内存曲库，原创封面和歌词），不会碰到真实曲库。

成片：`out/TuneSync-NativeTour.mp4`

## 分镜（104 BPM，每 2 小节一个镜头）

| 时间 | 镜头 | 内容 |
| --- | --- | --- |
| 0–4.6s | 片头 | 图标弹入、字标逐字入场、光环扩散，整组冲向镜头后手机从下方翻入 |
| 4.6s | 01 懂你的首页 | 首页滚动 |
| 9.2s | 02 为你推荐 | 推荐卡片缩放展开成详情页 |
| 13.8s | 03 唱片架 | 资料库 3D 唱片架入场并翻动 |
| 18.5s | 04 会呼吸的播放器 | 迷你播放器展开，背景随节拍流动 |
| 23.1s | 05 滑动切歌 | 封面跟手滑动、越过阈值切歌 |
| 27.7s | 06 拖动重排 | 待播列表按住手柄拖动重排 |
| 32.3s | 07 逐字点亮 | 镜头推近歌词，逐字扫光（3 小节） |
| 39.2s | 08 本机人声分离 | 人声圆环：准备 → 伴奏 → 50% |
| 43.8s | 多设备 | iPad、iPhone、折叠屏从纵深弹入 |
| 48.5s | 片尾 | TuneSync Pro |

手机在全片里是同一个对象：镜头切换时只改变它的姿态（各段弹簧位移叠加，任何时刻都连续），屏幕内容用自上而下的柔边光幕切换。背景光、手机辉光和配乐的底鼓同拍呼吸。

## 文件

- `PromoTourUITests.swift` 是取景脚本，位于 iOS 工程的 `TuneSyncUITests/`。它按分镜操作真实界面，并打印 `PROMO_MARK` 时间戳。
- `record.py`：清理状态栏（9:41），先构建，再一边用 `simctl io recordVideo` 录屏一边跑取景脚本。输出 `footage/raw.mp4` 和 `footage/marks.json`。
- `timeline.json`：分镜、文案、手机姿态，以及每个镜头在素材中的偏移和倍速。
- `cut_clips.py`：把录屏切成每个镜头的 60fps 恒帧率片段。
- `compose.swift`：合成器，基于 AVFoundation、Core Image 和 CoreText，没有第三方依赖。
- `music.swift`：程序合成的原创配乐，包括 pad、贝斯、底鼓侧链、拍手、hi-hat、琶音延迟和升调噪声。
- `assets/`：App 图标，以及 iPad 和 Duo 外屏的演示截图。

## 重新生成

```sh
python3 record.py                      # 约 4 分钟，需已启动 iPhone 17 模拟器
python3 cut_clips.py
mkdir -p build
swiftc -O compose.swift -o build/compose && swiftc -O music.swift -o build/music
./build/compose . out/tour-video.mov   # 约 30 秒
./build/compose . build/stills --still 6.5 20 35   # 可选：导出静帧检查构图
./build/music build/soundtrack.wav
D=$(ffprobe -v error -show_entries format=duration -of csv=p=0 out/tour-video.mov)
ffmpeg -y -i out/tour-video.mov -i build/soundtrack.wav \
  -filter_complex "[1:a]atrim=0:$D,afade=t=out:st=$(python3 -c "print($D-1.6)"):d=1.6[a]" \
  -map 0:v -map "[a]" -c:v libx264 -preset slow -crf 19 -tune grain -pix_fmt yuv420p \
  -color_primaries bt709 -color_trc bt709 -colorspace bt709 -movflags +faststart \
  -c:a aac -b:a 256k out/TuneSync-NativeTour.mp4
```

改文案、姿态或节奏时只需要编辑 `timeline.json`，再重跑 `cut_clips.py` 和合成步骤。录屏中各操作的实际耗时受 XCUITest 速度影响；如果重录后镜头错位，可以从 `footage/raw.mp4` 按 `marks.json` 抽帧核对偏移。

`footage/` 与 `build/` 已在 `.gitignore` 中忽略。
