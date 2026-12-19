#!/usr/bin/env python3
"""把 record.py 的录屏切成 Showreel 用的镜头片段，写到 ../remotion-intro/public/showreel/[en/]。

simctl recordVideo 写出的 raw.mp4 解码时间戳（DTS）比显示时间戳（PTS）落后一百多秒，
ffmpeg 按 DTS 定位和计时，直接 -ss / trim 会切到别的镜头。所以先用 AVFoundation
（macOS 自带 avconvert）转一遍得到时间正确的 clean.mov，再按 PTS 用 trim 切。

每个镜头的起点是按画面内容定的（XCUITest 打点到界面真正响应之间有几秒不定的延迟），
重录后用 `--sheet` 导出 1 秒一格的联系表核对，再改下面的 CLIPS。

用法：
  python3 cut_showreel.py            # 中文
  PROMO_LANG=en python3 cut_showreel.py
  python3 cut_showreel.py --sheet 270 330   # 导出 270–330 秒的联系表，用来找起点
"""
import os, subprocess, sys

HERE = os.path.dirname(os.path.abspath(__file__))
EN = os.environ.get("PROMO_LANG") == "en"
FOOT = os.path.join(HERE, "footage-en" if EN else "footage")
OUT = os.path.join(HERE, "..", "remotion-intro", "public", "showreel", *(["en"] if EN else []))
CLEAN = os.path.join(FOOT, "clean.mov")

# (镜头, 录屏里的起点秒数, 倍速)；片段统一 9 秒（倍速后）。2026-12-19 录制的取值。
# eq 的起点让「温暖」预设刚好落在片段 3.6 秒处，对应 Hero.tsx 里 eq 的 start 3.3 与 Features.tsx 的 WARM_AT。
CLIPS = {
    "zh": [("home", 271.0, 1.0), ("foryou", 286.0, 1.15), ("library", 309.5, 1.5), ("player", 344.5, 1.0),
           ("swipe", 350.0, 1.0), ("queue", 373.5, 1.15), ("lyrics", 445.5, 1.0), ("karaoke", 459.0, 1.6),
           ("studio", 643.5, 1.0), ("eq", 662.5, 1.0)],
    "en": [("home", 50.5, 1.0), ("foryou", 60.0, 1.15), ("library", 72.8, 1.5), ("player", 98.5, 1.0),
           ("swipe", 100.3, 1.0), ("queue", 119.5, 1.15), ("lyrics", 154.5, 1.0), ("karaoke", 167.0, 1.6),
           ("studio", 215.0, 1.0), ("eq", 231.57, 1.0)],
}
# 静帧：karaoke-freeze 与 karaoke 片段 2.4 秒处一致；cover 取播放器全屏时的封面
STILLS = {"zh": {"freeze": 462.84, "cover": 346.0}, "en": {"freeze": 170.84, "cover": 100.0}}
DURATION = 9.0


def clean():
    if not os.path.exists(CLEAN) or os.path.getmtime(CLEAN) < os.path.getmtime(os.path.join(FOOT, "raw.mp4")):
        subprocess.run(["avconvert", "--source", os.path.join(FOOT, "raw.mp4"), "--preset",
                        "PresetHEVCHighestQuality", "--output", CLEAN, "--replace"], check=True)


def sheet(start, end):
    out = os.path.join(FOOT, f"sheet-{start}.png")
    n = int(end) - int(start)
    subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-i", CLEAN, "-vf",
                    f"trim=start={start}:duration={n},setpts=PTS-STARTPTS,fps=1,scale=100:-2,tile=15x{(n + 14) // 15}",
                    "-frames:v", "1", out], check=True)
    print(out, "（每格 1 秒，从左上角起）")


def cut():
    lang = "en" if EN else "zh"
    clips = CLIPS[lang]
    graph = [f"[0:v]split={len(clips)}" + "".join(f"[s{i}]" for i in range(len(clips)))]
    maps = []
    for i, (name, start, speed) in enumerate(clips):
        graph.append(f"[s{i}]trim=start={start}:duration={DURATION * speed},"
                     f"setpts=(PTS-STARTPTS)/{speed},fps=60[o{i}]")
        maps += ["-map", f"[o{i}]", "-an", "-c:v", "libx264", "-crf", "12", "-preset", "fast",
                 "-pix_fmt", "yuv420p", os.path.join(OUT, f"{name}.mp4")]
    subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-i", CLEAN, "-filter_complex", ";".join(graph), *maps],
                   check=True)
    s = STILLS[lang]
    subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-i", CLEAN, "-ss", str(s["freeze"]), "-frames:v", "1",
                    os.path.join(OUT, "karaoke-freeze.png")], check=True)
    # 封面在 1206×2622 播放器画面中的位置
    subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-i", CLEAN, "-ss", str(s["cover"]), "-frames:v", "1",
                    "-vf", "crop=966:966:120:384,scale=600:600", os.path.join(OUT, "cover.png")], check=True)
    print("wrote", OUT)


if __name__ == "__main__":
    clean()
    if len(sys.argv) > 1 and sys.argv[1] == "--sheet":
        sheet(float(sys.argv[2]), float(sys.argv[3]))
    else:
        cut()
