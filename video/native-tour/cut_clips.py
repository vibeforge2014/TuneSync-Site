#!/usr/bin/env python3
"""按 timeline.json 与 footage/marks.json 把录屏切成每个镜头的 60fps 恒帧率片段。"""
import json, os, subprocess
HERE = os.path.dirname(os.path.abspath(__file__))
tl = json.load(open(os.path.join(HERE, "timeline.json")))
FOOT = os.path.join(HERE, "footage-en" if os.environ.get("PROMO_LANG") == "en" else "footage")
marks = json.load(open(os.path.join(FOOT, "marks.json")))["marks"]
bar = 60 / tl["bpm"] * 4
LEAD = 0.5  # 与 compose.swift 的 clipLead 一致
for scene in tl["scenes"]:
    clip = scene.get("clip")
    if not clip:
        continue
    speed = scene.get("speed", 1.0)
    duration = scene["bars"] * bar + LEAD + 0.8
    start = marks[clip] + scene.get("offset", 0) - LEAD * speed
    out = os.path.join(FOOT, f"scene-{scene['id']}.mp4")
    subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-ss", f"{max(0, start):.3f}", "-t", f"{duration * speed:.3f}",
                    "-i", os.path.join(FOOT, "raw.mp4"),
                    "-vf", f"setpts=PTS/{speed},fps=60", "-an", "-c:v", "libx264", "-crf", "10", "-preset", "fast",
                    "-pix_fmt", "yuv420p", out], check=True)
    print(scene["id"], f"{start:.2f}s +{duration:.2f}s x{speed}")
