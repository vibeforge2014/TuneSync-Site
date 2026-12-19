// 介绍视频原创配乐：程序合成，104 BPM，23 小节 + 尾音。
// 结构与视频分镜对齐：0-2 小节铺垫（pad + 升调噪声），2 小节起进鼓，
// 第 20-21 小节（多设备）最满，最后 2 小节回到 pad 收尾。
import AVFoundation
import Foundation

let sampleRate = 48_000.0
let bpm = 104.0
let beat = 60.0 / bpm
let bar = beat * 4
let bars = 23
let total = Double(bars) * bar + 3.0
let frameCount = Int(total * sampleRate)

var left = [Float](repeating: 0, count: frameCount)
var right = [Float](repeating: 0, count: frameCount)

func midi(_ n: Double) -> Double { 440 * pow(2, (n - 69) / 12) }

// 和弦（MIDI）：Fmaj7 – G6 – Am7 – Em7
let chords: [[Double]] = [[53, 57, 60, 64], [55, 59, 62, 64], [57, 60, 64, 67], [52, 55, 59, 62]]
let roots: [Double] = [41, 43, 45, 40]

// 侧链包络：每拍底鼓处压低 pad/贝斯
func duck(_ t: Double, active: Bool) -> Double {
    guard active else { return 1 }
    let phase = t.truncatingRemainder(dividingBy: beat) / beat
    return 0.45 + 0.55 * min(1, phase / 0.42)
}

func drumsActive(_ barIndex: Int) -> Bool { barIndex >= 2 && barIndex < 21 }
func hatsActive(_ barIndex: Int) -> Bool { barIndex >= 4 && barIndex < 21 }
func arpActive(_ barIndex: Int) -> Bool { barIndex >= 6 && barIndex < 21 }

var rng = SystemRandomNumberGenerator()
func noise() -> Double { Double.random(in: -1...1, using: &rng) }

// —— Pad：每个和弦音 3 个失谐锯齿波，一阶低通 + 慢速开合 ——
do {
    var lpL = 0.0, lpR = 0.0
    var phases = [Double](repeating: 0, count: 4 * 3 * 2)
    for i in 0..<frameCount {
        let t = Double(i) / sampleRate
        let barIndex = min(bars - 1, Int(t / bar))
        let chord = chords[barIndex % 4]
        let local = t - Double(barIndex) * bar
        // 和弦切换处 60ms 交叉，避免爆音
        let xf = min(1, local / 0.06)
        let prev = chords[(barIndex + 3) % 4]
        var sL = 0.0, sR = 0.0
        for (v, note) in chord.enumerated() {
            for d in 0..<3 {
                let detune = [-0.11, 0.0, 0.12][d]
                let f = midi(note + detune)
                let fp = midi(prev[v] + detune)
                let freq = barIndex == 0 ? f : fp + (f - fp) * xf
                for ch in 0..<2 {
                    let idx = (v * 3 + d) * 2 + ch
                    phases[idx] += freq * (ch == 0 ? 0.9993 : 1.0007) / sampleRate
                    phases[idx] -= floor(phases[idx])
                    let saw = 2 * phases[idx] - 1
                    if ch == 0 { sL += saw } else { sR += saw }
                }
            }
        }
        let intro = min(1, t / (bar * 1.5))
        let outroFade = t > Double(bars) * bar ? max(0, 1 - (t - Double(bars) * bar) / 3.0) : 1
        let open = 0.035 + 0.03 * (0.5 + 0.5 * sin(t * 2 * .pi / (bar * 4))) + (barIndex >= 2 && barIndex < 21 ? 0.02 : 0)
        lpL += open * (sL - lpL)
        lpR += open * (sR - lpR)
        let gain = 0.055 * intro * outroFade * duck(t, active: drumsActive(barIndex))
        left[i] += Float(lpL * gain)
        right[i] += Float(lpR * gain)
    }
}

// —— 贝斯：正弦 + 轻微饱和，八分音符律动 ——
do {
    var phase = 0.0
    for i in 0..<frameCount {
        let t = Double(i) / sampleRate
        let barIndex = Int(t / bar)
        guard barIndex >= 2, barIndex < 21 else { continue }
        let root = roots[barIndex % 4]
        let eighth = beat / 2
        let local = t.truncatingRemainder(dividingBy: eighth)
        let env = exp(-local * 5) * min(1, local / 0.004)
        phase += midi(root) / sampleRate
        let s = tanh(1.6 * sin(2 * .pi * phase)) * env * 0.16 * duck(t, active: true)
        left[i] += Float(s); right[i] += Float(s)
    }
}

// —— 底鼓：下滑正弦 ——
for barIndex in 0..<bars where drumsActive(barIndex) {
    for b in 0..<4 {
        let start = Double(barIndex) * bar + Double(b) * beat
        let s0 = Int(start * sampleRate)
        var phase = 0.0
        for k in 0..<Int(0.35 * sampleRate) where s0 + k < frameCount {
            let t = Double(k) / sampleRate
            let freq = 46 + 110 * exp(-t * 32)
            phase += freq / sampleRate
            let env = exp(-t * 9)
            let click = k < 90 ? noise() * 0.12 * (1 - Double(k) / 90) : 0
            let s = Float((sin(2 * .pi * phase) * env + click) * 0.5)
            left[s0 + k] += s; right[s0 + k] += s
        }
    }
}

// —— 拍手：第 2、4 拍，带一点空间感 ——
for barIndex in 0..<bars where barIndex >= 4 && barIndex < 21 {
    for b in [1, 3] {
        let s0 = Int((Double(barIndex) * bar + Double(b) * beat) * sampleRate)
        var hp = 0.0, prev = 0.0
        for k in 0..<Int(0.22 * sampleRate) where s0 + k < frameCount {
            let t = Double(k) / sampleRate
            let n = noise()
            hp = 0.92 * (hp + n - prev); prev = n
            let burst = t < 0.03 ? (1 - (t.truncatingRemainder(dividingBy: 0.01) / 0.01) * 0.5) : 1
            let env = exp(-t * 22) * burst
            let s = hp * env * 0.11
            left[s0 + k] += Float(s * 0.9); right[s0 + k] += Float(s * 1.1)
        }
    }
}

// —— Hi-hat：反拍 + 十六分轻击，高通噪声 ——
for barIndex in 0..<bars where hatsActive(barIndex) {
    for sixteenth in 0..<16 {
        let accent = sixteenth % 4 == 2 ? 1.0 : (sixteenth % 2 == 1 ? 0.35 : 0)
        guard accent > 0 else { continue }
        let s0 = Int((Double(barIndex) * bar + Double(sixteenth) * beat / 4) * sampleRate)
        var hp = 0.0, prev = 0.0
        for k in 0..<Int(0.06 * sampleRate) where s0 + k < frameCount {
            let n = noise()
            hp = 0.6 * (hp + n - prev); prev = n
            let env = exp(-Double(k) / sampleRate * 70)
            let s = hp * env * 0.05 * accent
            left[s0 + k] += Float(s * 1.15); right[s0 + k] += Float(s * 0.85)
        }
    }
}

// —— 琶音：和弦音十六分音符拨弦，左右交替 + 三连音符延迟 ——
do {
    var arpL = [Float](repeating: 0, count: frameCount)
    var arpR = [Float](repeating: 0, count: frameCount)
    for barIndex in 0..<bars where arpActive(barIndex) {
        let chord = chords[barIndex % 4]
        let pattern = [0, 2, 3, 1, 2, 3, 0, 2, 1, 3, 2, 0, 3, 2, 1, 3]
        for sixteenth in 0..<16 {
            let note = chord[pattern[sixteenth]] + 12
            let s0 = Int((Double(barIndex) * bar + Double(sixteenth) * beat / 4) * sampleRate)
            let f = midi(note)
            let pan = sixteenth % 2 == 0 ? 0.35 : 0.65
            for k in 0..<Int(0.3 * sampleRate) where s0 + k < frameCount {
                let t = Double(k) / sampleRate
                let env = exp(-t * 14) * min(1, t / 0.002)
                let tone = sin(2 * .pi * f * t) + 0.35 * sin(4 * .pi * f * t) * exp(-t * 30)
                let s = tone * env * 0.05
                arpL[s0 + k] += Float(s * (1 - pan) * 2)
                arpR[s0 + k] += Float(s * pan * 2)
            }
        }
    }
    let delay = Int(beat * 0.75 * sampleRate)
    for i in delay..<frameCount {
        arpL[i] += arpR[i - delay] * 0.38
        arpR[i] += arpL[i - delay] * 0.38
    }
    for i in 0..<frameCount { left[i] += arpL[i]; right[i] += arpR[i] }
}

// —— 升调噪声：进鼓前与收尾前各一次 ——
for (endBar, length) in [(2, 1.6), (21, 1.2)] {
    let end = Double(endBar) * bar
    let s0 = Int((end - length) * sampleRate)
    var bp = 0.0
    for k in 0..<Int(length * sampleRate) {
        let p = Double(k) / (length * sampleRate)
        bp += (0.02 + 0.5 * p * p) * (noise() - bp)
        let s = bp * p * p * 0.22
        left[s0 + k] += Float(s); right[s0 + k] += Float(s)
    }
}

// —— 冲击音：进鼓、多设备场景、收尾 ——
for impactBar in [2, 19, 21] {
    let s0 = Int(Double(impactBar) * bar * sampleRate)
    var lp = 0.0
    for k in 0..<Int(2.2 * sampleRate) where s0 + k < frameCount {
        let t = Double(k) / sampleRate
        lp += 0.03 * (noise() - lp)
        let boom = sin(2 * .pi * (38 + 30 * exp(-t * 6)) * t) * exp(-t * 2.2) * 0.32
        let s = boom + lp * exp(-t * 1.8) * 0.5
        left[s0 + k] += Float(s); right[s0 + k] += Float(s)
    }
}

// —— 简易混响：多抽头反馈延迟 ——
do {
    let taps = [1_931, 2_789, 3_461, 4_253].map { Int(Double($0) * sampleRate / 44_100) }
    var outL = left, outR = right
    for i in 0..<frameCount {
        var wetL: Float = 0, wetR: Float = 0
        for (n, tap) in taps.enumerated() where i >= tap {
            wetL += outL[i - tap] * (n % 2 == 0 ? 0.16 : 0.12)
            wetR += outR[i - tap] * (n % 2 == 0 ? 0.12 : 0.16)
        }
        outL[i] += wetL * 0.55
        outR[i] += wetR * 0.55
    }
    left = outL; right = outR
}

// —— 母带：软限幅 + 归一化 ——
let peak = max(left.map(abs).max() ?? 1, right.map(abs).max() ?? 1)
let norm = Float(0.95) / max(peak, 0.001)
for i in 0..<frameCount {
    left[i] = Float(tanh(Double(left[i] * norm * 1.25)) * 0.89)
    right[i] = Float(tanh(Double(right[i] * norm * 1.25)) * 0.89)
}

let url = URL(fileURLWithPath: CommandLine.arguments[1])
let format = AVAudioFormat(standardFormatWithSampleRate: sampleRate, channels: 2)!
let file = try AVAudioFile(forWriting: url, settings: format.settings)
let chunk = 48_000
var offset = 0
while offset < frameCount {
    let n = min(chunk, frameCount - offset)
    let buffer = AVAudioPCMBuffer(pcmFormat: format, frameCapacity: AVAudioFrameCount(n))!
    buffer.frameLength = AVAudioFrameCount(n)
    for k in 0..<n {
        buffer.floatChannelData![0][k] = left[offset + k]
        buffer.floatChannelData![1][k] = right[offset + k]
    }
    try file.write(from: buffer)
    offset += n
}
print("wrote \(url.path) \(total)s")
