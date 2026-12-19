// TuneSync Showreel 原创配乐：程序合成，120 BPM，20 小节 + 2 秒尾音（共 42 秒）。
// 段落与 src/showreel/timeline.ts 一一对应（1 小节 = 2 秒 = 120 帧 @60fps）：
//   0-1 片头（pad + 心跳底鼓 + 升调） · 2 进鼓冲击 · 8 播放器冲击
//   11 末拍抽空 · 12 前两拍「时间冻结」 · 13 合流冲击 · 14 录音棚冲击 · 15 末拍抽空
//   16 识曲冲击 + 声呐两响 · 18 军鼓滚奏 + 升调 · 19 收尾冲击，鼓组停
// 用法：swiftc -O scripts/showreel-music.swift -o build/showreel-music && ./build/showreel-music public/showreel/score.wav
import AVFoundation
import Foundation

let sampleRate = 48_000.0
let bpm = 120.0
let beat = 60.0 / bpm
let bar = beat * 4
let bars = 20
let tail = 2.0
let total = Double(bars) * bar + tail
let frameCount = Int(total * sampleRate)

var left = [Float](repeating: 0, count: frameCount)
var right = [Float](repeating: 0, count: frameCount)

func midi(_ n: Double) -> Double { 440 * pow(2, (n - 69) / 12) }
var rng = SystemRandomNumberGenerator()
func noise() -> Double { Double.random(in: -1...1, using: &rng) }
func add(_ i: Int, _ l: Double, _ r: Double) {
    guard i >= 0, i < frameCount else { return }
    left[i] += Float(l); right[i] += Float(r)
}

// 和弦：Am7 – Fmaj7 – Cadd9 – G6（声部就近连接）
let chords: [[Double]] = [[57, 60, 64, 67], [57, 60, 64, 65], [55, 60, 62, 64], [55, 59, 62, 64]]
let roots: [Double] = [45, 41, 48, 43]

// 位置（以小节计，小数为小节内位置）
func barPos(_ t: Double) -> Double { t / bar }

// 鼓组是否在响：进鼓 bar 2；11、15 小节最后半拍抽空；12 小节前两拍冻结；19 起停
func drumsOn(_ p: Double) -> Bool {
    if p < 2 || p >= 19 { return false }
    if p >= 11.875 && p < 12 { return false }
    if p >= 15.875 && p < 16 { return false }
    if p >= 12 && p < 12.5 { return false }
    return true
}

func duck(_ t: Double) -> Double {
    guard drumsOn(barPos(t)) else { return 1 }
    let phase = t.truncatingRemainder(dividingBy: beat) / beat
    return 0.4 + 0.6 * min(1, phase / 0.45)
}

// —— Pad：失谐锯齿 + 一阶低通，冻结段收窄 ——
do {
    var lpL = 0.0, lpR = 0.0
    var phases = [Double](repeating: 0, count: 4 * 3 * 2)
    for i in 0..<frameCount {
        let t = Double(i) / sampleRate
        let p = barPos(t)
        let barIndex = min(bars - 1, Int(p))
        // 收尾停在 Am
        let chordIndex = barIndex >= 19 ? 0 : barIndex % 4
        let prevIndex = barIndex >= 19 ? 3 : (barIndex + 3) % 4
        let chord = chords[chordIndex]
        let prev = chords[prevIndex]
        let local = t - Double(barIndex) * bar
        let xf = min(1, local / 0.06)
        var sL = 0.0, sR = 0.0
        for (v, note) in chord.enumerated() {
            for d in 0..<3 {
                let detune = [-0.12, 0.0, 0.13][d]
                let f = midi(note + detune)
                let fp = midi(prev[v] + detune)
                let freq = barIndex == 0 ? f : fp + (f - fp) * xf
                for ch in 0..<2 {
                    let idx = (v * 3 + d) * 2 + ch
                    phases[idx] += freq * (ch == 0 ? 0.9992 : 1.0008) / sampleRate
                    phases[idx] -= floor(phases[idx])
                    let saw = 2 * phases[idx] - 1
                    if ch == 0 { sL += saw } else { sR += saw }
                }
            }
        }
        let intro = min(1, t / (bar * 1.2))
        let fade = t > Double(bars) * bar - 1 ? max(0, 1 - (t - (Double(bars) * bar - 1)) / (tail + 1)) : 1
        var open = 0.03 + 0.025 * (0.5 + 0.5 * sin(t * 2 * .pi / (bar * 4)))
        if p >= 2 && p < 19 { open += 0.02 }
        if (p >= 8 && p < 12) || (p >= 14 && p < 16) { open += 0.015 }
        if p >= 12 && p < 12.5 { open = 0.012 }
        if p >= 18 && p < 19 { open += 0.04 * (p - 18) }
        lpL += open * (sL - lpL)
        lpR += open * (sR - lpR)
        let level = p >= 19 ? 0.075 : 0.055
        let gain = level * intro * fade * duck(t)
        left[i] += Float(lpL * gain)
        right[i] += Float(lpR * gain)
    }
}

// —— 贝斯：八分音符，饱和正弦 + 二次谐波 ——
do {
    var phase = 0.0
    for i in 0..<frameCount {
        let t = Double(i) / sampleRate
        let p = barPos(t)
        guard drumsOn(p) else { continue }
        let root = roots[Int(p) % 4]
        let eighth = beat / 2
        let local = t.truncatingRemainder(dividingBy: eighth)
        let env = exp(-local * 4.5) * min(1, local / 0.004)
        // 反拍高八度，制造律动
        let octave = Int(t / eighth) % 2 == 1 ? 12.0 : 0
        phase += midi(root + octave) / sampleRate
        let s = tanh(1.8 * sin(2 * .pi * phase) + 0.3 * sin(4 * .pi * phase)) * env * 0.15 * duck(t)
        left[i] += Float(s); right[i] += Float(s)
    }
}

// —— 底鼓 ——
func kick(at start: Double, gain: Double) {
    let s0 = Int(start * sampleRate)
    var phase = 0.0
    for k in 0..<Int(0.38 * sampleRate) {
        let t = Double(k) / sampleRate
        let freq = 44 + 120 * exp(-t * 30)
        phase += freq / sampleRate
        let env = exp(-t * 8.5)
        let click = k < 80 ? noise() * 0.14 * (1 - Double(k) / 80) : 0
        let s = (sin(2 * .pi * phase) * env + click) * 0.55 * gain
        add(s0 + k, s, s)
    }
}
// 片头第 1 小节：心跳（每拍一次，弱）
for b in 0..<4 { kick(at: bar + Double(b) * beat, gain: 0.45) }
for b in 0..<(bars * 4) {
    let start = Double(b) * beat
    if drumsOn(barPos(start) + 0.001) { kick(at: start, gain: 1) }
}

// —— 拍手 / 军鼓 ——
func clap(at start: Double, gain: Double) {
    let s0 = Int(start * sampleRate)
    var hp = 0.0, prev = 0.0
    for k in 0..<Int(0.22 * sampleRate) {
        let t = Double(k) / sampleRate
        let n = noise()
        hp = 0.9 * (hp + n - prev); prev = n
        let burst = t < 0.03 ? (1 - (t.truncatingRemainder(dividingBy: 0.01) / 0.01) * 0.5) : 1
        let body = sin(2 * .pi * 190 * t) * exp(-t * 30) * 0.4
        let s = (hp * exp(-t * 20) * burst + body) * 0.11 * gain
        add(s0 + k, s * 0.9, s * 1.1)
    }
}
for b in 0..<(bars * 4) where b % 2 == 1 {
    let start = Double(b) * beat
    let p = barPos(start)
    if p >= 4 && p < 18 && drumsOn(p) { clap(at: start, gain: 1) }
}
// 第 18 小节：滚奏 8 分 → 16 分 → 32 分，渐强
do {
    var t = 18 * bar
    while t < 19 * bar - 0.001 {
        let p = (t - 18 * bar) / bar
        clap(at: t, gain: 0.45 + 0.8 * p)
        let step = p < 0.5 ? beat / 2 : (p < 0.75 ? beat / 4 : beat / 8)
        t += step
    }
}

// —— Hi-hat ——
for barIndex in 0..<bars {
    for sixteenth in 0..<16 {
        let start = Double(barIndex) * bar + Double(sixteenth) * beat / 4
        let p = barPos(start)
        var accent = 0.0
        if barIndex == 1 { accent = sixteenth % 2 == 0 ? 0.25 : 0.12 }   // 片头滴答
        else if drumsOn(p) {
            accent = sixteenth % 4 == 2 ? 1.0 : (sixteenth % 2 == 1 ? 0.4 : 0.18)
            if barIndex == 18 { accent = max(accent, 0.6) }
        }
        guard accent > 0 else { continue }
        let s0 = Int(start * sampleRate)
        var hp = 0.0, prev = 0.0
        for k in 0..<Int(0.06 * sampleRate) {
            let n = noise()
            hp = 0.55 * (hp + n - prev); prev = n
            let env = exp(-Double(k) / sampleRate * 75)
            let s = hp * env * 0.05 * accent
            add(s0 + k, s * 1.15, s * 0.85)
        }
    }
}

// —— 琶音：十六分拨弦 + 附点延迟；8-11 小节更亮 ——
do {
    var arpL = [Float](repeating: 0, count: frameCount)
    var arpR = [Float](repeating: 0, count: frameCount)
    let pattern = [0, 2, 3, 1, 2, 3, 0, 2, 1, 3, 2, 0, 3, 2, 1, 3]
    for barIndex in 4..<bars {
        let chord = chords[barIndex >= 19 ? 0 : barIndex % 4]
        for sixteenth in 0..<16 {
            let start = Double(barIndex) * bar + Double(sixteenth) * beat / 4
            let p = barPos(start)
            if p >= 12 && p < 12.5 { continue }
            if barIndex == 19 && sixteenth >= 8 { continue }
            let bright = (p >= 8 && p < 12) || barIndex == 18
            let note = chord[pattern[sixteenth]] + (bright ? 24 : 12)
            let s0 = Int(start * sampleRate)
            let f = midi(note)
            let pan = sixteenth % 2 == 0 ? 0.3 : 0.7
            let level = barIndex == 19 ? 0.03 * (1 - Double(sixteenth) / 8) : (bright ? 0.042 : 0.05)
            for k in 0..<Int(0.3 * sampleRate) where s0 + k < frameCount {
                let t = Double(k) / sampleRate
                let env = exp(-t * 13) * min(1, t / 0.002)
                let tone = sin(2 * .pi * f * t) + 0.35 * sin(4 * .pi * f * t) * exp(-t * 30)
                let s = tone * env * level
                arpL[s0 + k] += Float(s * (1 - pan) * 2)
                arpR[s0 + k] += Float(s * pan * 2)
            }
        }
    }
    let delay = Int(beat * 0.75 * sampleRate)
    for i in delay..<frameCount {
        arpL[i] += arpR[i - delay] * 0.4
        arpR[i] += arpL[i - delay] * 0.4
    }
    for i in 0..<frameCount { left[i] += arpL[i]; right[i] += arpR[i] }
}

// —— 升调噪声（结束于给定小节位置） ——
for (endPos, length, gain) in [(2.0, 2.0, 0.24), (8.0, 1.0, 0.18), (12.0, 0.9, 0.16), (14.0, 0.6, 0.12), (16.0, 0.9, 0.16), (19.0, 2.0, 0.26)] {
    let end = endPos * bar
    let s0 = Int((end - length) * sampleRate)
    var bp = 0.0
    for k in 0..<Int(length * sampleRate) {
        let p = Double(k) / (length * sampleRate)
        bp += (0.02 + 0.5 * p * p) * (noise() - bp)
        let s = bp * p * p * gain
        let w = sin(Double(k) / sampleRate * 2 * .pi * (0.5 + 6 * p))  // 声像旋转
        add(s0 + k, s * (1 + 0.4 * w), s * (1 - 0.4 * w))
    }
}

// —— 冲击音（subdrop + 噪声尾） ——
for (impactPos, gain) in [(2.0, 1.0), (8.0, 0.8), (12.0, 1.0), (13.0, 0.6), (14.0, 0.7), (16.0, 0.9), (19.0, 1.25)] {
    let s0 = Int(impactPos * bar * sampleRate)
    var lp = 0.0
    for k in 0..<Int(2.4 * sampleRate) {
        let t = Double(k) / sampleRate
        lp += 0.03 * (noise() - lp)
        let boom = sin(2 * .pi * (36 + 34 * exp(-t * 6)) * t) * exp(-t * 2.0) * 0.34
        let s = (boom + lp * exp(-t * 1.6) * 0.5) * gain
        add(s0 + k, s, s)
    }
}

// —— 识曲「声呐」：第 16 小节第 1、3 拍，高音正弦 + 长尾，配合画面里的识别波纹 ——
for (pos, pitch) in [(16.0, 88.0), (16.5, 95.0)] {
    let s0 = Int(pos * bar * sampleRate)
    let f = midi(pitch)
    for k in 0..<Int(1.6 * sampleRate) {
        let t = Double(k) / sampleRate
        let env = exp(-t * 3.2) * min(1, t / 0.003)
        let s = (sin(2 * .pi * f * t) + 0.25 * sin(2 * .pi * f * 2.01 * t) * exp(-t * 8)) * env * 0.07
        let w = sin(t * 2 * .pi * 1.5)
        add(s0 + k, s * (1 + 0.3 * w), s * (1 - 0.3 * w))
    }
}

// —— 片头「信号」音：第 0 小节，正弦扫频随波形线展开 ——
do {
    for k in 0..<Int(bar * sampleRate) {
        let t = Double(k) / sampleRate
        let p = t / bar
        let f = 220 + 660 * p * p
        let env = min(1, t / 0.4) * (1 - p) * 0.035
        let s = sin(2 * .pi * f * t) * env
        add(k, s * (1 - p * 0.5), s * (0.5 + p * 0.5))
    }
}

// —— 简易混响 ——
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

// —— 母带 ——
let peak = max(left.map(abs).max() ?? 1, right.map(abs).max() ?? 1)
let norm = Float(0.95) / max(peak, 0.001)
for i in 0..<frameCount {
    let fadeOut = Double(i) / sampleRate > total - 0.4 ? max(0, (total - Double(i) / sampleRate) / 0.4) : 1
    left[i] = Float(tanh(Double(left[i] * norm * 1.3)) * 0.89 * fadeOut)
    right[i] = Float(tanh(Double(right[i] * norm * 1.3)) * 0.89 * fadeOut)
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
