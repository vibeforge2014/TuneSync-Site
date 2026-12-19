import { Callout } from "../../components/docs/DocContent";
import MaskFigure from "../../components/docs/explain/MaskFigure";
import FlowDiagram, { type FlowRow } from "../../components/docs/explain/FlowDiagram";
import ChunkDiagram from "../../components/docs/explain/ChunkDiagram";

const FLOW_ZH: FlowRow[] = [
  { kind: "input", title: "音频文件", detail: "边解码边读，统一成 44.1 kHz 立体声" },
  { title: "切块", detail: "每块约 5.92 秒，两侧各多读约 70 毫秒" },
  { title: "短时傅里叶变换", detail: "6144 点窗口、1024 点步长 → 4 × 2048 × 256 复数频谱" },
  { kind: "model", title: "DTTNet · Core ML", detail: "神经网络引擎 · GPU · CPU，输出人声频谱", note: "全部在 iPhone 上" },
  { title: "逆变换与拼接", detail: "每块只保留中间约 5.78 秒，首尾相接" },
  { lanes: [[{ kind: "output", title: "人声" }], [{ kind: "output", title: "伴奏", detail: "原曲 − 人声" }]] },
  { kind: "guard", title: "本地缓存", detail: "两个 AAC 文件，K 歌与歌词生成共用" },
];
const FLOW_EN: FlowRow[] = [
  { kind: "input", title: "Audio file", detail: "Decoded as it’s read, to 44.1 kHz stereo" },
  { title: "Chunk", detail: "About 5.92 s each, with ~70 ms extra on either side" },
  { title: "Short-time Fourier transform", detail: "6144-sample window, 1024 hop → 4 × 2048 × 256 complex spectrogram" },
  { kind: "model", title: "DTTNet · Core ML", detail: "Neural Engine · GPU · CPU, outputs the vocal spectrogram", note: "all on your iPhone" },
  { title: "Inverse transform and stitch", detail: "Keep the middle ~5.78 s of each chunk, end to end" },
  { lanes: [[{ kind: "output", title: "Vocal" }], [{ kind: "output", title: "Backing", detail: "original − vocal" }]] },
  { kind: "guard", title: "Local cache", detail: "Two AAC files, shared by karaoke and lyrics generation" },
];

export default function SeparationBody({ zh }: { zh: boolean }) {
  return zh ? <Zh /> : <En />;
}

function Zh() {
  return (
    <>
      <p>
        一首歌混好之后，人声和伴奏就叠成了同一条波形，没有「撤销混音」这回事。可人声有很鲜明的样子：有清楚的音高，有一层层的泛音，会随着歌词起伏、在换气处停下。神经网络学会了这些样子，就能从混音里把它「描」出来。TuneSync 的 K 歌和歌词生成都建立在这一步上，而且全部在 iPhone 上完成。
      </p>
      <FlowDiagram rows={FLOW_ZH} label="人声分离架构图" caption="从一首歌到两条音轨。伴奏不用另外计算，直接由原曲减去人声得到。" />

      <h2>先把声音变成一张图</h2>
      <p>
        波形只告诉你每一刻有多响，看不出是谁在发声。所以第一步是做短时傅里叶变换（STFT）：把音频切成很短的一段段，每段算出各个频率的强度，排成一张横轴是时间、纵轴是频率的图，也就是频谱图。在这张图上，人声是一组跟着旋律起伏的横纹，鼓是一道道竖线，贝斯压在最底下。
      </p>
      <ul>
        <li>输入统一转成 44.1 kHz 立体声。</li>
        <li>每一帧取 6144 个采样（约 139 毫秒），每隔 1024 个采样（约 23 毫秒）取一帧，相邻帧大量重叠，时间上更连贯。</li>
        <li>保留每个频率的实部和虚部，左右声道各一份，一共 4 个通道；这样模型不仅知道强弱，也知道相位。</li>
        <li>送进模型的是最低的 2048 个频率格，上限约 14.7 kHz，人声的主要能量都在这个范围里。</li>
      </ul>
      <MaskFigure
        labels={{ mix: "混音", vocal: "人声", backing: "伴奏" }}
        cutoff="≈14.7 kHz"
        caption="示意频谱：横轴是时间，纵轴是频率。人声是带泛音的横纹，伴奏是底部的贝斯、中间的铺底和一道道鼓点。伴奏就是混音减去人声。"
      />

      <h2>模型做了什么</h2>
      <p>
        TuneSync 在设备上使用 DTTNet（Dual-path TFC-TDF UNet），一种专为音乐分离设计的轻量 UNet。它在频谱图上同时沿时间和频率两个方向提取特征，直接输出人声的复数频谱，而不是一张「哪里是人声」的掩码。
      </p>
      <ul>
        <li>模型输出的人声频谱经过逆变换（iSTFT），重叠相加后还原成波形。</li>
        <li>伴奏不需要再算一遍：<strong>伴奏 = 原曲 − 人声</strong>，逐个采样相减。所以两轨加起来永远严丝合缝地等于原曲。</li>
        <li>14.7 kHz 以上的部分模型不处理，人声那一轨在这里是空的，这一段全部留在伴奏里。</li>
      </ul>

      <h2>在 iPhone 上分块计算</h2>
      <p>一首四分钟的歌，整首一次算完既费内存又不划算。TuneSync 把它切成一块块来算：</p>
      <ChunkDiagram
        labels={{ chunk: "块", kept: "保留：中间约 5.78 秒", dropped: "丢弃：两侧各多读的约 70 毫秒", result: "拼接后的人声", replay: "重播" }}
        caption="示意图，两侧多读的部分已放大。每块只保留结果稳定的中间部分，首尾相接，中间没有缝隙。"
      />
      <ul>
        <li>每块 261,120 个采样，约 5.92 秒。</li>
        <li>相邻两块前后各多读 3072 个采样（约 70 毫秒）。块的边缘缺少上下文、结果不稳，只保留中间约 5.78 秒，边缘直接丢掉，再把这些中间段首尾相接。</li>
        <li>音频边解码边读，整首歌不会一次放进内存；每算一块前都会检查可用内存，低于 256 MB 就停下。</li>
      </ul>
      <p>
        计算交给 Core ML，优先同时使用神经网络引擎、GPU 和 CPU。App 退到后台时不使用 GPU；遇到内存或图形相关的错误，会改用神经网络引擎加 CPU 再试一次。iPhone 13 及更新的机型可以自动分离；iPhone 12 需要手动开始；更早的机型不支持。
      </p>

      <h2>算一次，用很多次</h2>
      <ul>
        <li>分离结果保存为两个 AAC 文件（人声、伴奏），放在 App 的本地存储里，不会备份到 iCloud。</li>
        <li>同一首歌再次 K 歌时直接读缓存。生成逐字歌词或同步歌词时，也会先找 K 歌留下的人声，找到了就不再重复分离。</li>
        <li>缓存可以在「设置」里按最近使用查看和删除。</li>
      </ul>
      <Callout variant="info" title="它分不干净的时候">
        <p>
          分离是估算，不是还原。和声、合唱、明显的混响或者被处理得很像人声的乐器，可能会留一部分在人声轨里；人声本身极高的「空气感」在 14.7 kHz 以上，会留在伴奏里。K 歌时调低原唱、生成歌词时只看人声出现的位置，这些残留基本不影响使用。
        </p>
      </Callout>
    </>
  );
}

function En() {
  return (
    <>
      <p>
        Once a song is mixed, the vocal and the backing are one waveform; there’s no “unmix” button. But a voice has a very recognisable look: a clear pitch, a stack of harmonics, contours that follow the words and gaps where the singer breathes. A neural network that has learned that look can trace the voice back out of the mix. TuneSync’s karaoke and lyrics generation both start from this step, and all of it runs on your iPhone.
      </p>
      <FlowDiagram rows={FLOW_EN} label="Vocal separation architecture" caption="From one song to two stems. The backing isn’t computed separately — it’s the original minus the vocal." />

      <h2>First, turn sound into a picture</h2>
      <p>
        A waveform only says how loud each moment is, not who’s making the sound. So the first step is a short-time Fourier transform (STFT): cut the audio into short slices, measure how strong each frequency is in each slice, and lay them out with time across and frequency up. That’s a spectrogram. On it, a voice is a set of horizontal stripes that rise and fall with the melody, drums are vertical strokes, and bass sits along the bottom.
      </p>
      <ul>
        <li>Audio is converted to 44.1 kHz stereo.</li>
        <li>Each frame covers 6144 samples (about 139 ms), and a new frame starts every 1024 samples (about 23 ms), so neighbouring frames overlap heavily.</li>
        <li>Each frequency keeps its real and imaginary parts, for left and right — four channels — so the model sees phase as well as strength.</li>
        <li>The model gets the lowest 2048 frequency bins, up to about 14.7 kHz, where nearly all of a voice’s energy lives.</li>
      </ul>
      <MaskFigure
        labels={{ mix: "Mix", vocal: "Vocal", backing: "Backing" }}
        cutoff="≈14.7 kHz"
        caption="An illustrative spectrogram: time across, frequency up. The vocal is stripes with harmonics; the backing is bass at the bottom, a pad in the middle and drum hits. The backing is the mix minus the vocal."
      />

      <h2>What the model does</h2>
      <p>
        On device, TuneSync uses DTTNet (Dual-path TFC-TDF UNet), a lightweight UNet built for music source separation. It works across both time and frequency on the spectrogram and outputs the vocal’s complex spectrogram directly, rather than a mask saying where the vocal is.
      </p>
      <ul>
        <li>The vocal spectrogram goes through an inverse STFT and overlap-add back into a waveform.</li>
        <li>The backing isn’t computed separately: <strong>backing = original − vocal</strong>, sample by sample. So the two stems always add back up to exactly the original.</li>
        <li>The model doesn’t handle anything above 14.7 kHz; the vocal stem is empty there, and that whole band stays with the backing.</li>
      </ul>

      <h2>Chunk by chunk, on an iPhone</h2>
      <p>Running a four-minute song in one go would cost a lot of memory for nothing. TuneSync works through it in chunks:</p>
      <ChunkDiagram
        labels={{ chunk: "Chunk", kept: "Kept: the middle ~5.78 s", dropped: "Dropped: the ~70 ms read on either side", result: "Stitched vocal", replay: "Replay" }}
        caption="Not to scale — the extra edges are exaggerated. Each chunk keeps only its reliable middle, and the middles join end to end with no gap."
      />
      <ul>
        <li>Each chunk is 261,120 samples, about 5.92 seconds.</li>
        <li>Each chunk reads an extra 3072 samples (about 70 ms) on either side. Edges lack context and are less reliable, so only the middle 5.78 seconds or so is kept; the edges are dropped and the middles are joined end to end.</li>
        <li>Audio is decoded as it’s read, so the whole song is never in memory at once; before every chunk, available memory is checked, and work stops below 256 MB.</li>
      </ul>
      <p>
        The maths runs on Core ML, using the Neural Engine, GPU and CPU together where possible. In the background the GPU is left alone; after a memory or graphics error, it retries once on the Neural Engine and CPU. iPhone 13 and later can separate automatically; iPhone 12 needs you to start it; earlier models aren’t supported.
      </p>

      <h2>Separate once, use many times</h2>
      <ul>
        <li>The result is saved as two AAC files, vocal and backing, in the app’s local storage, excluded from iCloud backup.</li>
        <li>Singing the same song again reads straight from the cache. Lyrics generation looks for the vocal karaoke left behind first, and only separates if there isn’t one.</li>
        <li>The cache can be browsed by last use and cleared in Settings.</li>
      </ul>
      <Callout variant="info" title="When it isn’t perfectly clean">
        <p>
          Separation is an estimate, not a restoration. Harmonies, choirs, heavy reverb or instruments processed to sound vocal can leave traces in the vocal stem, and the very top “air” of a voice, above 14.7 kHz, stays in the backing. Lowering the original vocal for karaoke, or finding where the singing is for lyrics, is hardly affected.
        </p>
      </Callout>
    </>
  );
}
