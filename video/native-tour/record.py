#!/usr/bin/env python3
"""录制真机巡览素材：simctl 录屏 + PromoTourUITests 分镜脚本，输出 footage/raw.mp4 与 footage/marks.json。"""
import json, os, re, signal, subprocess, sys, time

UDID = sys.argv[1] if len(sys.argv) > 1 else "A4B0CF06-AFC0-4277-8EF9-1197E24DF327"
APP = "/Users/qz/Desktop/TuneSync/ios-native/TuneSync"
HERE = os.path.dirname(os.path.abspath(__file__))
# PROMO_LANG=en 录英文界面，素材写到 footage-en/；默认中文写到 footage/
LANG = os.environ.get("PROMO_LANG", "zh-Hans")
FOOT = os.path.join(HERE, "footage-en" if LANG == "en" else "footage")
os.makedirs(FOOT, exist_ok=True)
raw = os.path.join(FOOT, "raw.mp4")

subprocess.run(["xcrun", "simctl", "boot", UDID], check=False)
subprocess.run(["xcrun", "simctl", "bootstatus", UDID, "-b"], check=False, capture_output=True)
subprocess.run(["xcrun", "simctl", "status_bar", UDID, "override", "--time", "9:41", "--batteryState", "charged",
                "--batteryLevel", "100", "--cellularMode", "active", "--cellularBars", "4", "--wifiBars", "3",
                "--dataNetwork", "wifi"], check=False)
# 先构建测试产物，避免录屏里包含漫长的编译等待
subprocess.run(["xcodebuild", "build-for-testing", "-project", f"{APP}/TuneSync.xcodeproj", "-scheme", "TuneSync",
                "-destination", f"id={UDID}", "-derivedDataPath", "/tmp/tunesync-build",
                "OTHER_SWIFT_FLAGS=-disable-sandbox", "-quiet"], check=True)

rec = subprocess.Popen(["xcrun", "simctl", "io", UDID, "recordVideo", "--codec=h264", "--force", raw],
                       stderr=subprocess.PIPE, text=True)
started = None
for line in rec.stderr:
    if "Recording started" in line:
        started = time.time()
        break
print("recording started at", started, flush=True)

test = subprocess.run(["xcodebuild", "test-without-building", "-project", f"{APP}/TuneSync.xcodeproj", "-scheme", "TuneSync",
                       "-destination", f"id={UDID}", "-derivedDataPath", "/tmp/tunesync-build",
                       "-parallel-testing-enabled", "NO", "-resultBundlePath", os.path.join(FOOT, f"tour-{int(time.time())}.xcresult"),
                       "-only-testing:TuneSyncUITests/PromoTourUITests"], capture_output=True, text=True,
                      env={**os.environ, "TEST_RUNNER_PROMO_LANG": LANG})
time.sleep(0.5)
rec.send_signal(signal.SIGINT)
rec.wait(timeout=30)
subprocess.run(["xcrun", "simctl", "status_bar", UDID, "clear"], check=False)

marks = {}
for m in re.finditer(r"PROMO_MARK (\S+) ([0-9.]+)", test.stdout):
    marks.setdefault(m.group(1), float(m.group(2)) - started)
json.dump({"started": started, "marks": marks}, open(os.path.join(FOOT, "marks.json"), "w"), indent=2)
print(json.dumps(marks, indent=2))
print("\n".join(l for l in test.stdout.splitlines() if "Test case" in l or "error" in l.lower())[:3000])
