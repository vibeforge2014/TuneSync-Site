// TuneSync 真机巡览介绍片合成器（AVFoundation + Core Image + CoreText，无第三方依赖）。
//
// 设计原则与 App 一致：手机是贯穿全片的同一个对象，镜头之间只改变它的姿态（弹簧叠加），
// 屏幕内容用自上而下的光幕切换；背景光随配乐节拍呼吸；文字用模糊→清晰的位移入场。
//
// 用法：
//   compose <project-dir> <output.mov>            渲染整片（仅视频轨）
//   compose <project-dir> <out-dir> --still t...  渲染指定秒数的静帧 PNG，便于调参
import AppKit
import AVFoundation
import CoreImage
import CoreImage.CIFilterBuiltins
import CoreText
import Foundation

// MARK: - 时间线

struct Pose: Codable {
    var x: Double, y: Double, scale: Double, rotY: Double, rotX: Double
    static func + (a: Pose, b: Pose) -> Pose {
        Pose(x: a.x + b.x, y: a.y + b.y, scale: a.scale + b.scale, rotY: a.rotY + b.rotY, rotX: a.rotX + b.rotX)
    }
    static func - (a: Pose, b: Pose) -> Pose {
        Pose(x: a.x - b.x, y: a.y - b.y, scale: a.scale - b.scale, rotY: a.rotY - b.rotY, rotX: a.rotX - b.rotX)
    }
    static func * (a: Pose, k: Double) -> Pose {
        Pose(x: a.x * k, y: a.y * k, scale: a.scale * k, rotY: a.rotY * k, rotX: a.rotX * k)
    }
}

struct Scene: Codable {
    let id: String
    let bars: Double
    let clip: String?
    var offset: Double?
    var speed: Double?
    var kicker: String?
    var title: String?
    var subtitle: String?
    var side: String?
    let pose: Pose
    var start: Double = 0
    var duration: Double = 0
    enum CodingKeys: String, CodingKey { case id, bars, clip, offset, speed, kicker, title, subtitle, side, pose }
}

struct Timeline: Codable {
    let bpm: Double, fps: Int, width: Int, height: Int
    var scenes: [Scene]
    var beat: Double { 60 / bpm }
    var bar: Double { beat * 4 }
    var total: Double { scenes.reduce(0) { $0 + $1.duration } + 0.8 }
}

let args = CommandLine.arguments
let projectDir = URL(fileURLWithPath: args[1])
var timeline = try JSONDecoder().decode(Timeline.self, from: Data(contentsOf: projectDir.appending(path: "timeline.json")))
do {
    var t = 0.0
    for i in timeline.scenes.indices {
        timeline.scenes[i].start = t
        timeline.scenes[i].duration = timeline.scenes[i].bars * timeline.bar
        t += timeline.scenes[i].duration
    }
}
let W = CGFloat(timeline.width), H = CGFloat(timeline.height)
let canvas = CGRect(x: 0, y: 0, width: W, height: H)
/// 剪辑片段在场景开始前预留的秒数（供转场重叠使用），与 cut_clips.py 保持一致。
let clipLead = 0.5

// MARK: - 缓动

func clamp(_ v: Double, _ a: Double = 0, _ b: Double = 1) -> Double { min(b, max(a, v)) }
func smoothstep(_ a: Double, _ b: Double, _ x: Double) -> Double {
    let t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t)
}
/// 阻尼弹簧阶跃响应：response 为周期感知时长，damping < 1 时有轻微回弹。
func spring(_ t: Double, response: Double = 0.62, damping: Double = 0.78) -> Double {
    guard t > 0 else { return 0 }
    let omega = 2 * Double.pi / response
    let zeta = damping
    let wd = omega * sqrt(max(1e-6, 1 - zeta * zeta))
    return 1 - exp(-zeta * omega * t) * (cos(wd * t) + (zeta * omega / wd) * sin(wd * t))
}
func easeOutExpo(_ t: Double) -> Double { t >= 1 ? 1 : 1 - pow(2, -10 * clamp(t)) }

// MARK: - 颜色与基础图元

func rgb(_ hex: UInt32, _ a: CGFloat = 1) -> CIColor {
    CIColor(red: CGFloat((hex >> 16) & 0xff) / 255, green: CGFloat((hex >> 8) & 0xff) / 255,
            blue: CGFloat(hex & 0xff) / 255, alpha: a)
}
let coral: UInt32 = 0xFF7A52
let obsidian: UInt32 = 0x07080C
let indigo: UInt32 = 0x4B4FD6
let sceneAccents: [String: UInt32] = [
    "intro": coral, "home": 0xFF8C67, "foryou": 0xC0567A, "library": 0x6A7BFF, "player": 0x3FA7D6,
    "swipe": 0x5B6CFF, "queue": 0xFF9D7E, "lyrics": 0xFF7A52, "karaoke": 0xE0457B, "devices": 0x8A7BFF, "outro": coral,
]

let sRGB = CGColorSpace(name: CGColorSpace.sRGB)!
let ciContext = CIContext(options: [.workingColorSpace: sRGB, .outputColorSpace: sRGB, .cacheIntermediates: false])

func cgImage(width: Int, height: Int, draw: (CGContext) -> Void) -> CIImage {
    let ctx = CGContext(data: nil, width: width, height: height, bitsPerComponent: 8, bytesPerRow: 0,
                        space: sRGB, bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue)!
    draw(ctx)
    return CIImage(cgImage: ctx.makeImage()!)
}

func roundedPath(_ rect: CGRect, _ r: CGFloat) -> CGPath {
    CGPath(roundedRect: rect, cornerWidth: r, cornerHeight: r, transform: nil)
}

extension CIImage {
    func alpha(_ a: Double) -> CIImage {
        guard a < 0.999 else { return self }
        return applyingFilter("CIColorMatrix", parameters: ["inputAVector": CIVector(x: 0, y: 0, z: 0, w: CGFloat(max(0, a)))])
    }
    func blurred(_ r: Double) -> CIImage {
        guard r > 0.3 else { return self }
        return clampedToExtent().applyingGaussianBlur(sigma: r).cropped(to: extent.insetBy(dx: -CGFloat(r) * 3, dy: -CGFloat(r) * 3))
    }
    func blurredSoft(_ r: Double) -> CIImage {
        guard r > 0.3 else { return self }
        // 不 clamp：边缘向透明扩散，适合辉光与阴影。
        return applyingGaussianBlur(sigma: r)
    }
    func moved(_ x: CGFloat, _ y: CGFloat) -> CIImage { transformed(by: .init(translationX: x, y: y)) }
    func scaledAbout(_ s: CGFloat, _ c: CGPoint) -> CIImage {
        transformed(by: CGAffineTransform(translationX: -c.x, y: -c.y).concatenating(.init(scaleX: s, y: s))
            .concatenating(.init(translationX: c.x, y: c.y)))
    }
    func over(_ bg: CIImage) -> CIImage { composited(over: bg) }
    func centered(at p: CGPoint) -> CIImage { moved(p.x - extent.midX, p.y - extent.midY) }
    func tinted(_ c: CIColor) -> CIImage {
        // 保留 alpha，颜色替换为 c（用于阴影 / 辉光）。
        applyingFilter("CIColorMatrix", parameters: [
            "inputRVector": CIVector(x: 0, y: 0, z: 0, w: 0), "inputGVector": CIVector(x: 0, y: 0, z: 0, w: 0),
            "inputBVector": CIVector(x: 0, y: 0, z: 0, w: 0), "inputAVector": CIVector(x: 0, y: 0, z: 0, w: c.alpha),
            "inputBiasVector": CIVector(x: 0, y: 0, z: 0, w: 0),
        ]).applyingFilter("CIColorMatrix", parameters: [
            "inputBiasVector": CIVector(x: c.red, y: c.green, z: c.blue, w: 0),
        ]).applyingFilter("CIPremultiply")
    }
}

// MARK: - 文字

func textImage(_ string: String, size: CGFloat, weight: NSFont.Weight, color: NSColor, kern: CGFloat = 0) -> CIImage {
    let font = NSFont.systemFont(ofSize: size, weight: weight)
    let attributed = NSAttributedString(string: string, attributes: [.font: font, .foregroundColor: color, .kern: kern])
    let line = CTLineCreateWithAttributedString(attributed)
    var ascent: CGFloat = 0, descent: CGFloat = 0, leading: CGFloat = 0
    let width = CTLineGetTypographicBounds(line, &ascent, &descent, &leading)
    let pad: CGFloat = 8
    let w = Int(ceil(width + pad * 2)), h = Int(ceil(ascent + descent + pad * 2))
    return cgImage(width: w, height: h) { ctx in
        ctx.textPosition = CGPoint(x: pad, y: pad + descent)
        CTLineDraw(line, ctx)
    }
}

/// 逐字入场用：每个字符单独成图，附带它在整行中的 x 偏移。
func glyphImages(_ string: String, size: CGFloat, weight: NSFont.Weight, kern: CGFloat) -> [(CIImage, CGFloat)] {
    let font = NSFont.systemFont(ofSize: size, weight: weight)
    let attributed = NSAttributedString(string: string, attributes: [.font: font, .kern: kern])
    let line = CTLineCreateWithAttributedString(attributed)
    let ns = string as NSString
    var result: [(CIImage, CGFloat)] = []
    for i in 0..<ns.length {
        let offset = CTLineGetOffsetForStringIndex(line, i, nil)
        result.append((textImage(ns.substring(with: NSRange(location: i, length: 1)), size: size, weight: weight, color: .white), offset))
    }
    return result
}

struct TitleCard {
    let kicker: CIImage?
    let title: CIImage
    let subtitle: CIImage?
    let rule: CIImage
}

func makeTitleCard(_ scene: Scene) -> TitleCard? {
    guard let title = scene.title else { return nil }
    let kicker = scene.kicker.map {
        textImage($0, size: 26, weight: .semibold, color: NSColor(red: 1, green: 0.55, blue: 0.4, alpha: 1), kern: 4)
    }
    let big = scene.side == "top" ? 72.0 : 92.0
    return TitleCard(
        kicker: kicker,
        title: textImage(title, size: big, weight: .bold, color: .white, kern: 1),
        subtitle: scene.subtitle.map { textImage($0, size: 34, weight: .regular, color: NSColor(white: 1, alpha: 0.68), kern: 1) },
        rule: cgImage(width: 64, height: 4) { ctx in
            ctx.setFillColor(CGColor(red: 1, green: 0.48, blue: 0.32, alpha: 1)); ctx.fill(CGRect(x: 0, y: 0, width: 64, height: 4))
        })
}

/// 单个元素的入场 / 出场：自下而上位移 + 模糊转清晰；出场向上飘并模糊。
func animated(_ image: CIImage, at origin: CGPoint, appear: Double, leave: Double, t: Double) -> CIImage? {
    let inP = spring(t - appear, response: 0.7, damping: 0.86)
    let outP = smoothstep(leave, leave + 0.42, t)
    guard inP > 0.001, outP < 0.999 else { return nil }
    let y = origin.y - CGFloat((1 - inP) * 46) + CGFloat(outP * 36)
    let blur = (1 - clamp(inP)) * 14 + outP * 16
    let a = clamp(inP * 1.4) * (1 - outP)
    return image.moved(origin.x, y).blurred(blur).alpha(a)
}

// MARK: - 设备外壳

struct DeviceShell {
    let screenSize: CGSize
    let bezel: CGFloat
    let radius: CGFloat
    let back: CIImage     // 机身与边框
    let front: CIImage    // 灵动岛等前景
    let mask: CIImage     // 屏幕圆角遮罩
    var size: CGSize { CGSize(width: screenSize.width + bezel * 2, height: screenSize.height + bezel * 2) }

    init(screen: CGSize, radiusRatio: CGFloat, bezelRatio: CGFloat, island: Bool) {
        screenSize = screen
        bezel = (screen.width * bezelRatio).rounded()
        radius = screen.width * radiusRatio
        let total = CGSize(width: screen.width + bezel * 2, height: screen.height + bezel * 2)
        let outerR = radius + bezel
        let b = bezel, r = radius
        back = cgImage(width: Int(total.width), height: Int(total.height)) { ctx in
            let outer = CGRect(origin: .zero, size: total)
            // 钛金属外缘：竖向渐变描边 + 黑色玻璃面
            ctx.addPath(roundedPath(outer, outerR)); ctx.clip()
            let grad = CGGradient(colorsSpace: sRGB, colors: [
                CGColor(red: 0.42, green: 0.41, blue: 0.43, alpha: 1), CGColor(red: 0.12, green: 0.12, blue: 0.13, alpha: 1),
                CGColor(red: 0.30, green: 0.29, blue: 0.31, alpha: 1), CGColor(red: 0.08, green: 0.08, blue: 0.09, alpha: 1),
            ] as CFArray, locations: [0, 0.35, 0.7, 1])!
            ctx.drawLinearGradient(grad, start: CGPoint(x: 0, y: total.height), end: CGPoint(x: total.width, y: 0), options: [])
            ctx.addPath(roundedPath(outer.insetBy(dx: b * 0.22, dy: b * 0.22), outerR - b * 0.22))
            ctx.setFillColor(CGColor(red: 0.015, green: 0.015, blue: 0.02, alpha: 1)); ctx.fillPath()
            ctx.addPath(roundedPath(outer.insetBy(dx: 1.5, dy: 1.5), outerR - 1.5))
            ctx.setStrokeColor(CGColor(gray: 1, alpha: 0.18)); ctx.setLineWidth(2); ctx.strokePath()
        }
        front = cgImage(width: Int(total.width), height: Int(total.height)) { ctx in
            guard island else { return }
            let iw = screen.width * 0.31, ih = screen.width * 0.092
            let rect = CGRect(x: (total.width - iw) / 2, y: total.height - b - screen.width * 0.028 - ih, width: iw, height: ih)
            ctx.addPath(roundedPath(rect, ih / 2)); ctx.setFillColor(CGColor(gray: 0, alpha: 1)); ctx.fillPath()
        }
        mask = cgImage(width: Int(total.width), height: Int(total.height)) { ctx in
            ctx.addPath(roundedPath(CGRect(x: b, y: b, width: screen.width, height: screen.height), r))
            ctx.setFillColor(CGColor(gray: 1, alpha: 1)); ctx.fillPath()
        }
    }

    /// 合成「屏幕内容 + 外壳」，返回以 (0,0) 为原点、尺寸为 size 的图像。
    func render(screen content: CIImage, glare: Double) -> CIImage {
        let sx = screenSize.width / content.extent.width, sy = screenSize.height / content.extent.height
        var screen = content.transformed(by: CGAffineTransform(translationX: -content.extent.minX, y: -content.extent.minY)
            .concatenating(.init(scaleX: sx, y: sy))).moved(bezel, bezel)
        // 玻璃高光：随机身转角滑过屏幕的一道斜向光带
        let band = CIFilter.linearGradient()
        let gx = size.width * CGFloat(0.5 + glare)
        band.point0 = CGPoint(x: gx - size.width * 0.35, y: size.height)
        band.point1 = CGPoint(x: gx + size.width * 0.35, y: 0)
        band.color0 = CIColor(red: 1, green: 1, blue: 1, alpha: 0)
        band.color1 = CIColor(red: 1, green: 1, blue: 1, alpha: 0.0)
        let streak = CIFilter.smoothLinearGradient()
        streak.point0 = CGPoint(x: gx - 120, y: size.height * 0.6)
        streak.point1 = CGPoint(x: gx + 120, y: size.height * 0.4)
        streak.color0 = CIColor(red: 1, green: 1, blue: 1, alpha: 0.0)
        streak.color1 = CIColor(red: 1, green: 1, blue: 1, alpha: 0.07)
        let glareImage = streak.outputImage!.cropped(to: CGRect(origin: .zero, size: size))
        screen = glareImage.applyingFilter("CIAdditionCompositing", parameters: [kCIInputBackgroundImageKey: screen])
        let masked = screen.applyingFilter("CIBlendWithMask", parameters: [
            kCIInputBackgroundImageKey: CIImage.empty(), kCIInputMaskImageKey: mask])
        return front.over(masked.over(back)).cropped(to: CGRect(origin: .zero, size: size))
    }
}

/// 把平面图像按 3D 姿态投影到画布：先 Lanczos 缩放到目标尺寸，再做透视。
func place(_ image: CIImage, center: CGPoint, height targetHeight: CGFloat, rotY: Double, rotX: Double) -> (CIImage, [CGPoint]) {
    let s = targetHeight / image.extent.height
    let scaled = image.applyingFilter("CILanczosScaleTransform", parameters: [kCIInputScaleKey: s, kCIInputAspectRatioKey: 1])
    let w = scaled.extent.width, h = scaled.extent.height
    let f = 2600.0
    let ry = rotY * .pi / 180, rx = rotX * .pi / 180
    func project(_ x: Double, _ y: Double) -> CGPoint {
        // 绕 Y 再绕 X 旋转，透视除法
        let x1 = x * cos(ry), z1 = -x * sin(ry)
        let y2 = y * cos(rx) - z1 * sin(rx), z2 = y * sin(rx) + z1 * cos(rx)
        let k = f / (f + z2)
        return CGPoint(x: center.x + CGFloat(x1 * k), y: center.y + CGFloat(y2 * k))
    }
    let hw = Double(w) / 2, hh = Double(h) / 2
    let tl = project(-hw, hh), tr = project(hw, hh), bl = project(-hw, -hh), br = project(hw, -hh)
    let out = scaled.applyingFilter("CIPerspectiveTransform", parameters: [
        "inputTopLeft": CIVector(cgPoint: tl), "inputTopRight": CIVector(cgPoint: tr),
        "inputBottomLeft": CIVector(cgPoint: bl), "inputBottomRight": CIVector(cgPoint: br)])
    return (out, [tl, tr, br, bl])
}

// MARK: - 素材读取

final class ClipReader {
    let reader: AVAssetReader
    let output: AVAssetReaderTrackOutput
    var index = -1
    var current: CIImage?
    var buffers: CMSampleBuffer?
    let fps: Double

    init(url: URL, fps: Double) throws {
        let asset = AVURLAsset(url: url)
        let track = asset.tracks(withMediaType: .video)[0]
        reader = try AVAssetReader(asset: asset)
        output = AVAssetReaderTrackOutput(track: track, outputSettings: [
            kCVPixelBufferPixelFormatTypeKey as String: kCVPixelFormatType_32BGRA])
        output.alwaysCopiesSampleData = false
        reader.add(output)
        reader.startReading()
        self.fps = fps
    }

    func frame(at seconds: Double) -> CIImage? {
        let target = max(0, Int((seconds * fps).rounded()))
        while index < target {
            guard let sample = output.copyNextSampleBuffer(), let pb = CMSampleBufferGetImageBuffer(sample) else { break }
            buffers = sample
            current = CIImage(cvPixelBuffer: pb)
            index += 1
        }
        return current
    }
}

func loadImage(_ path: URL) -> CIImage? { CIImage(contentsOf: path) }

// MARK: - 场景资源

let scenes = timeline.scenes
let titleCards = scenes.map(makeTitleCard)
let footageDir = projectDir.appending(path: "footage")
var readers: [String: ClipReader] = [:]
func reader(for sceneIndex: Int) -> ClipReader? {
    let key = "\(sceneIndex)"
    if let r = readers[key] { return r }
    let url = footageDir.appending(path: "scene-\(scenes[sceneIndex].id).mp4")
    guard scenes[sceneIndex].clip != nil, FileManager.default.fileExists(atPath: url.path),
          let r = try? ClipReader(url: url, fps: Double(timeline.fps)) else { return nil }
    readers[key] = r
    return r
}

let screenAspect: CGFloat = 2622.0 / 1206.0
let phoneShell = DeviceShell(screen: CGSize(width: 900, height: (900 * screenAspect).rounded()), radiusRatio: 0.135, bezelRatio: 0.045, island: true)
let basePhoneHeight: CGFloat = 900

let assets = projectDir.appending(path: "assets")
/// App 图标：套上 iOS 连续圆角（约 22.5%）遮罩。
let icon: CIImage = {
    let raw = loadImage(assets.appending(path: "icon.png"))!
    let side = raw.extent.width
    let mask = cgImage(width: Int(side), height: Int(side)) { ctx in
        let path = CGPath(roundedRect: CGRect(x: 0, y: 0, width: side, height: side), cornerWidth: side * 0.225,
                          cornerHeight: side * 0.225, transform: nil)
        ctx.addPath(path); ctx.setFillColor(CGColor(gray: 1, alpha: 1)); ctx.fillPath()
    }
    return raw.applyingFilter("CIBlendWithMask", parameters: [kCIInputBackgroundImageKey: CIImage.empty(), kCIInputMaskImageKey: mask])
        .cropped(to: raw.extent)
}()
let ipadShot = loadImage(assets.appending(path: "ipad.png"))
let duoShot = loadImage(assets.appending(path: "duo.png"))
let ipadShell = ipadShot.map { DeviceShell(screen: $0.extent.size, radiusRatio: 0.045, bezelRatio: 0.028, island: false) }
let duoShell = duoShot.map { DeviceShell(screen: $0.extent.size, radiusRatio: 0.075, bezelRatio: 0.035, island: false) }

let wordmark = glyphImages("TuneSync", size: 132, weight: .bold, kern: 2)
let wordmarkWidth = (wordmark.last.map { $0.1 + $0.0.extent.width } ?? 0)
let tagline = textImage("你的音乐，随处流动", size: 40, weight: .regular, color: NSColor(white: 1, alpha: 0.72), kern: 6)
let outroTitle = textImage("TuneSync Pro", size: 104, weight: .bold, color: .white, kern: 2)
let outroLine = textImage("连接 NAS，听遍你的全部音乐", size: 38, weight: .regular, color: NSColor(white: 1, alpha: 0.72), kern: 4)

let ring = cgImage(width: 1400, height: 1400) { ctx in
    ctx.setStrokeColor(CGColor(red: 1, green: 0.5, blue: 0.35, alpha: 1)); ctx.setLineWidth(5)
    ctx.strokeEllipse(in: CGRect(x: 10, y: 10, width: 1380, height: 1380))
}

let grainBase = CIFilter.randomGenerator().outputImage!
    .applyingFilter("CIColorMatrix", parameters: [
        "inputRVector": CIVector(x: 0.33, y: 0.33, z: 0.33, w: 0), "inputGVector": CIVector(x: 0.33, y: 0.33, z: 0.33, w: 0),
        "inputBVector": CIVector(x: 0.33, y: 0.33, z: 0.33, w: 0), "inputAVector": CIVector(x: 0, y: 0, z: 0, w: 1)])
    // 压低对比：围绕 50% 灰轻微起伏，柔光叠加后只留细颗粒
    .applyingFilter("CIColorMatrix", parameters: [
        "inputRVector": CIVector(x: 0.07, y: 0, z: 0, w: 0), "inputGVector": CIVector(x: 0, y: 0.07, z: 0, w: 0),
        "inputBVector": CIVector(x: 0, y: 0, z: 0.07, w: 0), "inputBiasVector": CIVector(x: 0.465, y: 0.465, z: 0.465, w: 0)])

// MARK: - 节拍

func beatPulse(_ t: Double) -> Double {
    let barIndex = Int(t / timeline.bar)
    guard barIndex >= 2, barIndex < 21 else { return 0 }
    let phase = t.truncatingRemainder(dividingBy: timeline.beat)
    return exp(-phase * 7)
}

func sceneIndex(at t: Double) -> Int {
    scenes.lastIndex { $0.start <= t } ?? 0
}

// MARK: - 姿态（弹簧叠加）

/// 每个镜头边界前 0.22s 开始向下一姿态弹去；多段弹簧位移叠加，任何时刻都连续。
func phonePose(at t: Double) -> Pose {
    var pose = scenes[0].pose
    for i in 1..<scenes.count {
        let b = scenes[i].start
        let delta = scenes[i].pose - scenes[i - 1].pose
        let isIntro = i == 1
        let p = spring(t - (b - (isIntro ? 0.75 : 0.22)), response: isIntro ? 1.15 : 0.72, damping: isIntro ? 0.82 : 0.8)
        pose = pose + delta * p
    }
    // 轻微的悬浮呼吸，避免静止镜头显得「死」
    pose.rotY += sin(t * 0.9) * 1.6
    pose.rotX += sin(t * 0.7 + 1) * 1.0
    pose.y += sin(t * 1.1) * 0.004
    return pose
}

// MARK: - 单帧

func screenContent(at t: Double) -> CIImage? {
    let i = sceneIndex(at: t)
    func frame(_ index: Int) -> CIImage? {
        guard index >= 0, index < scenes.count, scenes[index].clip != nil, let r = reader(for: index) else { return nil }
        let local = t - scenes[index].start + clipLead
        return r.frame(at: max(0, local))
    }
    // 下一镜头的素材提前 0.2s 解码，边界处用自上而下的柔边光幕切换
    let next = i + 1 < scenes.count ? i + 1 : nil
    let current = frame(i) ?? (i > 0 ? frame(i - 1) : nil)
    guard let nextIndex = next, scenes[nextIndex].clip != nil, scenes[nextIndex].clip != scenes[i].clip else {
        // 同一素材的延续镜头不切换；预读下一段保持解码器同步
        if let n = next { _ = frame(n) }
        return current ?? lastScreen
    }
    let b = scenes[nextIndex].start
    let p = smoothstep(b - 0.2, b + 0.18, t)
    let incoming = p > 0 ? frame(nextIndex) : nil
    guard let incoming, let cur = current, p > 0 else { return current ?? lastScreen }
    let e = incoming.extent
    let feather = e.height * 0.18
    let edgeY = e.maxY + feather - CGFloat(p) * (e.height + feather * 2)
    let mask = CIFilter.smoothLinearGradient()
    mask.point0 = CGPoint(x: 0, y: edgeY - feather / 2)
    mask.point1 = CGPoint(x: 0, y: edgeY + feather / 2)
    mask.color0 = CIColor(red: 0, green: 0, blue: 0, alpha: 1)
    mask.color1 = CIColor(red: 1, green: 1, blue: 1, alpha: 1)
    let curFitted = cur.transformed(by: .init(scaleX: e.width / cur.extent.width, y: e.height / cur.extent.height))
    let blended = curFitted.applyingFilter("CIBlendWithMask", parameters: [
        kCIInputBackgroundImageKey: incoming, kCIInputMaskImageKey: mask.outputImage!.cropped(to: e)])
    // 光幕前沿的一道亮边
    let glow = CIFilter.smoothLinearGradient()
    glow.point0 = CGPoint(x: 0, y: edgeY - 8)
    glow.point1 = CGPoint(x: 0, y: edgeY + 30)
    glow.color0 = CIColor(red: 1, green: 0.55, blue: 0.4, alpha: 0.0)
    glow.color1 = CIColor(red: 1, green: 0.55, blue: 0.4, alpha: 0.0)
    _ = glow
    return blended.cropped(to: e)
}
var lastScreen: CIImage?

func background(at t: Double, accent: CIColor) -> CIImage {
    let pulse = beatPulse(t)
    var img = CIImage(color: rgb(obsidian)).cropped(to: canvas)
    func blob(_ c: CIColor, _ x: Double, _ y: Double, _ r: Double, _ a: Double) -> CIImage {
        let g = CIFilter.radialGradient()
        g.center = CGPoint(x: x * W, y: y * H)
        g.radius0 = 0
        g.radius1 = Float(r * W)
        g.color0 = CIColor(red: c.red, green: c.green, blue: c.blue, alpha: CGFloat(a))
        g.color1 = CIColor(red: c.red, green: c.green, blue: c.blue, alpha: 0)
        return g.outputImage!.cropped(to: canvas)
    }
    img = blob(rgb(indigo), 0.2 + 0.08 * sin(t * 0.31), 0.25 + 0.1 * cos(t * 0.23), 0.62, 0.32).over(img)
    img = blob(rgb(coral), 0.82 + 0.06 * cos(t * 0.27), 0.78 + 0.08 * sin(t * 0.35), 0.55, 0.24 + pulse * 0.06).over(img)
    img = blob(accent, 0.5 + 0.18 * sin(t * 0.19), 0.5 + 0.12 * cos(t * 0.29), 0.5, 0.26 + pulse * 0.1).over(img)
    return img
}

func accentColor(at t: Double) -> CIColor {
    let i = sceneIndex(at: t)
    let a = rgb(sceneAccents[scenes[i].id] ?? coral)
    guard i + 1 < scenes.count else { return a }
    let b = rgb(sceneAccents[scenes[i + 1].id] ?? coral)
    let p = CGFloat(smoothstep(scenes[i + 1].start - 0.6, scenes[i + 1].start + 0.2, t))
    return CIColor(red: a.red + (b.red - a.red) * p, green: a.green + (b.green - a.green) * p, blue: a.blue + (b.blue - a.blue) * p)
}

func titles(at t: Double) -> CIImage {
    var out = CIImage.empty()
    for (i, scene) in scenes.enumerated() {
        guard let card = titleCards[i] else { continue }
        let appear = scene.start + 0.12
        let leave = scene.start + scene.duration - 0.5
        guard t > appear - 0.1, t < leave + 0.6 else { continue }
        if scene.side == "top" {
            let cx = W / 2
            if let img = animated(card.title, at: CGPoint(x: cx - card.title.extent.width / 2, y: H - 190), appear: appear + 0.1, leave: leave, t: t) { out = img.over(out) }
            if let sub = card.subtitle, let img = animated(sub, at: CGPoint(x: cx - sub.extent.width / 2, y: H - 252), appear: appear + 0.22, leave: leave - 0.05, t: t) { out = img.over(out) }
            continue
        }
        let phoneOnRight = scene.side == "left"
        let columnX: CGFloat = phoneOnRight ? 190 : W * 0.6
        let baseY = H * 0.5
        if let kicker = card.kicker, let img = animated(kicker, at: CGPoint(x: columnX, y: baseY + 92), appear: appear, leave: leave, t: t) { out = img.over(out) }
        if let img = animated(card.rule, at: CGPoint(x: columnX + 60, y: baseY + 104), appear: appear + 0.04, leave: leave, t: t) {
            // 横线随入场从左向右展开
            let grow = CGFloat(clamp(spring(t - appear - 0.04, response: 0.8, damping: 0.9)))
            out = img.transformed(by: CGAffineTransform(translationX: -(columnX + 60), y: 0).scaledBy(x: max(0.01, grow), y: 1)
                .concatenating(.init(translationX: columnX + 60, y: 0))).over(out)
        }
        if let img = animated(card.title, at: CGPoint(x: columnX - 6, y: baseY - 30), appear: appear + 0.08, leave: leave + 0.04, t: t) { out = img.over(out) }
        if let sub = card.subtitle, let img = animated(sub, at: CGPoint(x: columnX - 2, y: baseY - 96), appear: appear + 0.2, leave: leave + 0.08, t: t) { out = img.over(out) }
    }
    return out
}

func introLayer(at t: Double) -> CIImage {
    let end = scenes[1].start
    guard t < end + 0.4 else { return .empty() }
    var out = CIImage.empty()
    let fly = smoothstep(end - 0.75, end + 0.1, t)            // 结尾冲向镜头
    let flyScale = 1 + fly * 0.9
    let center = CGPoint(x: W / 2, y: H / 2 + 40)
    // 图标：弹簧放大 + 辉光
    let iconP = spring(t - 0.25, response: 0.8, damping: 0.62)
    if iconP > 0.001 {
        let size = 230 * CGFloat(max(0.01, iconP))
        let rose = CGFloat(easeOutExpo((t - 1.05) / 0.9)) * 100
        let iconCenter = CGPoint(x: center.x, y: center.y + 70 + rose)
        let iconImg = icon.applyingFilter("CILanczosScaleTransform", parameters: [kCIInputScaleKey: size / icon.extent.width, kCIInputAspectRatioKey: 1])
            .centered(at: iconCenter)
        let glow = iconImg.tinted(CIColor(red: 1, green: 0.48, blue: 0.32, alpha: 0.85)).blurredSoft(46).alpha(0.75 * clamp(iconP))
        out = iconImg.over(glow.over(out))
    }
    // 字标逐字入场
    let wordY = center.y - 110
    let startX = W / 2 - wordmarkWidth / 2
    for (k, (glyph, x)) in wordmark.enumerated() {
        let appear = 1.15 + Double(k) * 0.055
        guard let g = animated(glyph, at: CGPoint(x: startX + x - 8, y: wordY), appear: appear, leave: 99, t: t) else { continue }
        out = g.over(out)
    }
    if let tag = animated(tagline, at: CGPoint(x: W / 2 - tagline.extent.width / 2, y: wordY - 70), appear: 1.85, leave: 99, t: t) {
        out = tag.over(out)
    }
    // 两道节拍光环
    for (k, start) in [0.25, 2.3].enumerated() {
        let p = (t - start) / 1.6
        guard p > 0, p < 1 else { continue }
        let s = CGFloat(0.12 + easeOutExpo(p) * (0.7 + Double(k) * 0.2))
        out = ring.scaledAbout(s, CGPoint(x: 700, y: 700)).centered(at: CGPoint(x: W / 2, y: H / 2 + 110)).alpha((1 - p) * 0.55).over(out)
    }
    if fly > 0 {
        out = out.scaledAbout(CGFloat(flyScale), CGPoint(x: W / 2, y: H / 2)).blurred(fly * 22).alpha(1 - fly)
    }
    return out
}

func outroLayer(at t: Double) -> CIImage {
    let start = scenes[scenes.count - 1].start
    guard t > start - 0.2 else { return .empty() }
    var out = CIImage.empty()
    let local = t - start
    let iconP = spring(local - 0.15, response: 0.85, damping: 0.7)
    if iconP > 0.001 {
        let size = 190 * CGFloat(max(0.01, iconP))
        let iconImg = icon.applyingFilter("CILanczosScaleTransform", parameters: [kCIInputScaleKey: size / icon.extent.width, kCIInputAspectRatioKey: 1])
            .centered(at: CGPoint(x: W / 2, y: H / 2 + 150))
        let glow = iconImg.tinted(CIColor(red: 1, green: 0.48, blue: 0.32, alpha: 0.85)).blurredSoft(40).alpha(0.7 * clamp(iconP))
        out = iconImg.over(glow.over(out))
    }
    if let img = animated(outroTitle, at: CGPoint(x: W / 2 - outroTitle.extent.width / 2, y: H / 2 - 60), appear: start + 0.45, leave: 99, t: t) { out = img.over(out) }
    if let img = animated(outroLine, at: CGPoint(x: W / 2 - outroLine.extent.width / 2, y: H / 2 - 135), appear: start + 0.7, leave: 99, t: t) { out = img.over(out) }
    let p = (local - 0.1) / 1.8
    if p > 0, p < 1 {
        out = ring.scaledAbout(CGFloat(0.1 + easeOutExpo(p) * 0.9), CGPoint(x: 700, y: 700))
            .centered(at: CGPoint(x: W / 2, y: H / 2 + 150)).alpha((1 - p) * 0.5).over(out)
    }
    return out
}

/// 多设备镜头：iPad 与折叠屏从纵深弹入，分列手机两侧。
func devicesLayer(at t: Double, behind: Bool) -> CIImage {
    guard let ds = scenes.firstIndex(where: { $0.id == "devices" }) else { return .empty() }
    let start = scenes[ds].start, end = start + scenes[ds].duration
    guard t > start - 0.3, t < end + 0.5 else { return .empty() }
    var out = CIImage.empty()
    let leave = smoothstep(end - 0.35, end + 0.3, t)
    func device(_ shot: CIImage?, _ shell: DeviceShell?, delay: Double, from: Pose, to: Pose, height: CGFloat) {
        guard let shot, let shell else { return }
        let p = spring(t - start - delay, response: 0.85, damping: 0.76)
        guard p > 0.001 else { return }
        var pose = from + (to - from) * p
        pose.scale *= (1 - leave * 0.55)
        let face = shell.render(screen: shot, glare: pose.rotY / 60)
        let (img, _) = place(face, center: CGPoint(x: pose.x * W, y: pose.y * H), height: height * CGFloat(pose.scale),
                             rotY: pose.rotY, rotX: pose.rotX)
        let shadow = img.tinted(CIColor(red: 0, green: 0, blue: 0, alpha: 0.7)).blurredSoft(30).moved(0, -28)
        out = img.alpha(clamp(p * 1.5) * (1 - leave)).over(shadow.alpha(clamp(p) * (1 - leave)).over(out))
    }
    if behind {
        device(ipadShot, ipadShell, delay: 0.05, from: Pose(x: 0.1, y: 0.2, scale: 0.4, rotY: 50, rotX: 10),
               to: Pose(x: 0.255, y: 0.43, scale: 1, rotY: 18, rotX: 2), height: 700)
        device(duoShot, duoShell, delay: 0.18, from: Pose(x: 0.95, y: 0.2, scale: 0.4, rotY: -50, rotX: 10),
               to: Pose(x: 0.75, y: 0.43, scale: 1, rotY: -18, rotX: 2), height: 640)
    }
    return out
}

func renderFrame(at t: Double) -> CIImage {
    let accent = accentColor(at: t)
    var frame = background(at: t, accent: accent)
    let pulse = beatPulse(t)

    // 镜头开场光环（在手机身后扩散）
    let pose = phonePose(at: t)
    let phoneCenter = CGPoint(x: pose.x * W, y: pose.y * H)
    for scene in scenes.dropFirst().dropLast() where scene.clip != nil {
        let p = (t - scene.start + 0.05) / 1.3
        guard p > 0, p < 1 else { continue }
        frame = ring.scaledAbout(CGFloat(0.25 + easeOutExpo(p) * 0.75), CGPoint(x: 700, y: 700))
            .centered(at: phoneCenter).alpha((1 - p) * 0.35).over(frame)
    }

    frame = devicesLayer(at: t, behind: true).over(frame)

    // 手机
    let outroStart = scenes[scenes.count - 1].start
    let phoneFade = 1 - smoothstep(outroStart - 0.1, outroStart + 0.45, t)
    if phoneFade > 0.001, let content = screenContent(at: t) {
        lastScreen = content
        let face = phoneShell.render(screen: content, glare: pose.rotY / 50 + sin(t * 0.4) * 0.15)
        let (phone, _) = place(face, center: phoneCenter, height: basePhoneHeight * CGFloat(pose.scale), rotY: pose.rotY, rotX: pose.rotX)
        let glow = phone.tinted(CIColor(red: accent.red, green: accent.green, blue: accent.blue, alpha: 1)).blurredSoft(60)
            .alpha((0.32 + pulse * 0.18) * phoneFade)
        let shadow = phone.tinted(CIColor(red: 0, green: 0, blue: 0, alpha: 0.8)).blurredSoft(34).moved(0, -36).alpha(phoneFade)
        let outroBlur = (1 - phoneFade) * 18
        frame = phone.blurred(outroBlur).alpha(phoneFade).over(shadow.over(glow.over(frame)))
    }

    frame = titles(at: t).over(frame)
    frame = introLayer(at: t).over(frame)
    frame = outroLayer(at: t).over(frame)

    // 胶片颗粒 + 暗角 + 片尾淡出
    let grain = grainBase.moved(CGFloat(Int(t * 997) % 512), CGFloat(Int(t * 733) % 512)).cropped(to: canvas)
    frame = grain.applyingFilter("CISoftLightBlendMode", parameters: [kCIInputBackgroundImageKey: frame]).cropped(to: canvas)
    frame = frame.applyingFilter("CIVignetteEffect", parameters: [
        kCIInputCenterKey: CIVector(x: W / 2, y: H / 2), kCIInputRadiusKey: W * 0.62, kCIInputIntensityKey: 0.55])
    let fadeIn = smoothstep(0, 0.35, t)
    let fadeOut = 1 - smoothstep(timeline.total - 0.9, timeline.total - 0.05, t)
    let k = CGFloat(fadeIn * fadeOut)
    if k < 0.999 {
        frame = frame.applyingFilter("CIColorMatrix", parameters: [
            "inputRVector": CIVector(x: k, y: 0, z: 0, w: 0), "inputGVector": CIVector(x: 0, y: k, z: 0, w: 0),
            "inputBVector": CIVector(x: 0, y: 0, z: k, w: 0)])
    }
    return frame.cropped(to: canvas)
}

// MARK: - 输出

if let stillIndex = args.firstIndex(of: "--still") {
    let outDir = URL(fileURLWithPath: args[2])
    try FileManager.default.createDirectory(at: outDir, withIntermediateDirectories: true)
    let times = args[(stillIndex + 1)...].compactMap(Double.init).sorted()
    // 解码器只能顺序前进：从 0 开始逐帧推进到每个目标时间
    var t = 0.0
    let step = 1.0 / Double(timeline.fps)
    for target in times {
        while t + step <= target { _ = screenContent(at: t); t += step }
        let image = renderFrame(at: target)
        let url = outDir.appending(path: String(format: "still-%06.2f.png", target))
        try ciContext.writePNGRepresentation(of: image, to: url, format: .RGBA8, colorSpace: sRGB)
        print("still", url.lastPathComponent)
    }
    exit(0)
}

let outURL = URL(fileURLWithPath: args[2])
try? FileManager.default.removeItem(at: outURL)
let writer = try AVAssetWriter(outputURL: outURL, fileType: .mov)
let input = AVAssetWriterInput(mediaType: .video, outputSettings: [
    AVVideoCodecKey: AVVideoCodecType.proRes422,
    AVVideoWidthKey: timeline.width, AVVideoHeightKey: timeline.height,
    AVVideoColorPropertiesKey: [
        AVVideoColorPrimariesKey: AVVideoColorPrimaries_ITU_R_709_2,
        AVVideoTransferFunctionKey: AVVideoTransferFunction_ITU_R_709_2,
        AVVideoYCbCrMatrixKey: AVVideoYCbCrMatrix_ITU_R_709_2],
])
input.expectsMediaDataInRealTime = false
let adaptor = AVAssetWriterInputPixelBufferAdaptor(assetWriterInput: input, sourcePixelBufferAttributes: [
    kCVPixelBufferPixelFormatTypeKey as String: kCVPixelFormatType_32BGRA,
    kCVPixelBufferWidthKey as String: timeline.width, kCVPixelBufferHeightKey as String: timeline.height])
writer.add(input)
writer.startWriting()
writer.startSession(atSourceTime: .zero)
let frameCount = Int(timeline.total * Double(timeline.fps))
let started = Date()
for n in 0..<frameCount {
    autoreleasepool {
        let t = Double(n) / Double(timeline.fps)
        let image = renderFrame(at: t)
        while !input.isReadyForMoreMediaData { Thread.sleep(forTimeInterval: 0.002) }
        var pb: CVPixelBuffer?
        CVPixelBufferPoolCreatePixelBuffer(nil, adaptor.pixelBufferPool!, &pb)
        ciContext.render(image, to: pb!, bounds: canvas, colorSpace: sRGB)
        adaptor.append(pb!, withPresentationTime: CMTime(value: CMTimeValue(n), timescale: CMTimeScale(timeline.fps)))
        if n % 120 == 0 { print(String(format: "frame %d/%d  %.1fs elapsed", n, frameCount, Date().timeIntervalSince(started))) }
    }
}
input.markAsFinished()
let done = DispatchSemaphore(value: 0)
writer.finishWriting { done.signal() }
done.wait()
print("wrote \(outURL.path) status=\(writer.status.rawValue) \(writer.error.map { "\($0)" } ?? "")")
