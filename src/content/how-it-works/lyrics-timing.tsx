import { Callout } from "../../components/docs/DocContent";
import LrcFigure from "../../components/docs/explain/LrcFigure";
import FlowDiagram, { type FlowRow } from "../../components/docs/explain/FlowDiagram";
import WindowDiagram from "../../components/docs/explain/WindowDiagram";

const LINES_ZH = ["长亭外，古道边", "芳草碧连天", "晚风拂柳笛声残", "夕阳山外山"];
const LINES_EN = ["Oh, Danny Boy, the pipes, the pipes are calling", "From glen to glen, and down the mountain side", "The summer’s gone, and all the roses falling", "It’s you, it’s you must go and I must bide"];

const FLOW_ZH: FlowRow[] = [
  { lanes: [[{ kind: "input", title: "歌曲音频" }, { title: "人声分离", detail: "复用 K 歌留下的人声" }, { kind: "model", title: "设备端语音识别", detail: "SpeechTranscriber → 带时间的字词", note: "全部在 iPhone 上" }], [{ kind: "input", title: "歌词", detail: "纯文本，或已有逐句时间的 LRC" }]] },
  { title: "对齐", detail: "把听到的字和歌词按顺序比对" },
  { lanes: [[{ kind: "guard", title: "生成同步歌词", detail: "平均把握 ≥ 0.62，且 ≥ 60% 的行对上" }], [{ kind: "guard", title: "生成逐字歌词", detail: "每行过半才算，至少 30% 的行获得逐字时间" }]] },
  { kind: "output", title: "保存到这首歌", detail: "播放器按这些时间点亮、扫光" },
];
const FLOW_EN: FlowRow[] = [
  { lanes: [[{ kind: "input", title: "Song audio" }, { title: "Vocal separation", detail: "Reuses the vocal karaoke left behind" }, { kind: "model", title: "On-device speech recognition", detail: "SpeechTranscriber → timed words", note: "all on your iPhone" }], [{ kind: "input", title: "Lyrics", detail: "Plain text, or line-synced LRC" }]] },
  { title: "Align", detail: "Match heard words against the lyrics, in order" },
  { lanes: [[{ kind: "guard", title: "Synced lyrics", detail: "Average confidence ≥ 0.62 and ≥ 60% of lines found" }], [{ kind: "guard", title: "Word-by-word", detail: "Half the words per line, and ≥ 30% of lines timed" }]] },
  { kind: "output", title: "Saved with the song", detail: "The player lights and sweeps by these times" },
];

export default function LyricsBody({ zh }: { zh: boolean }) {
  return zh ? <Zh /> : <En />;
}

function Zh() {
  return (
    <>
      <p>
        歌词有三种：只有文字的纯文本歌词、每行带一个时间的同步歌词、每个字都有时间的逐字歌词。它们差的只是「时间」这一层信息，但看起来完全不一样：纯文本只能读，同步歌词会整行点亮，逐字歌词会跟着歌手一个字一个字地扫过去。这篇文章讲这些时间是怎样记录、怎样显示的，以及 TuneSync 怎样在 iPhone 上把时间补出来。
      </p>
      <FlowDiagram rows={FLOW_ZH} label="歌词生成架构图" caption="音频一路经过人声分离和语音识别，在「对齐」这一步与歌词会合；两种生成各有自己的质量门槛，没过门槛就保留原歌词。" />

      <h2>LRC 怎样记录时间</h2>
      <p>最常见的歌词文件是 LRC。它就是纯文本，时间写在方括号或尖括号里：</p>
      <LrcFigure
        line="芳草碧连天"
        cjk
        labels={{ plain: "纯文本", line: "逐句", word: "逐字" }}
        caption="同一行歌词的三种写法。逐句歌词只在行首有一个时间；逐字歌词在每个字前面再加一个尖括号时间，最后一个时间是这一句唱完的时刻。"
      />
      <ul>
        <li><code>[mm:ss.xx]</code> 写在行首，表示这一句从什么时候开始。一行前面可以有好几个时间，表示同一句在这些时刻重复出现。</li>
        <li><code>&lt;mm:ss.xx&gt;</code> 写在字与字之间，表示唱到这里的时刻。行末的最后一个时间就是这一句唱完的时刻。</li>
        <li><code>[offset:±毫秒]</code> 让整份歌词整体提前或延后，正数是提前。</li>
        <li>两行用了同一个时间时，TuneSync 会把它们合成「原文 + 译文」，双语歌词就不会跳过原文。</li>
        <li>只有时间、没有文字的一行，表示上一句在这里唱完了。</li>
      </ul>

      <h2>歌词怎样「扫」过去</h2>
      <p>播放时，当前行就是开始时间已过、下一行还没开始的那一行。接下来要决定这一行亮到哪里：</p>
      <ul>
        <li>有逐字时间时，扫光沿着这些时间点推进，两个时间点之间匀速；唱完的那一刻就停下，不会一直扫到下一句开始。</li>
        <li>只有逐句时间、整首歌又都没有逐字时间时，整行一起点亮。</li>
        <li>有些行有逐字时间、有些行没有时，没有的那几行按字数估一个节奏：0.6 秒起步，每个中文字加 0.3 秒，其它字符每个加 0.075 秒，最多占到下一行开始前的 94%。</li>
        <li>一句唱完到下一句开始隔了 4 秒以上，就插入一个间奏：三个圆点缓缓呼吸，开唱前大约每秒点亮一个，像在数「三、二、一」。</li>
      </ul>

      <h2>从纯文本到同步歌词</h2>
      <p>只有纯文本歌词时，可以在播放器的「更多」菜单里选「生成同步歌词」。整个过程都在 iPhone 上：</p>
      <ol>
        <li><strong>分离人声。</strong>先把人声从伴奏里分出来（K 歌分离过的歌直接复用），让识别只听歌手。</li>
        <li><strong>识别演唱。</strong>用系统的设备端语音识别转写人声，得到一段段带时间的文字。识别语言按歌词里的文字判断：中文、日文、韩文或英文。</li>
        <li><strong>逐行对齐。</strong>把歌词和识别结果都拆成小单位——中文、日文、韩文每个字一个，英文每个词一个，繁体先转成简体——然后为每一行歌词在识别结果里找最像的一段。</li>
      </ol>
      <p>
        「像不像」用两个指标合起来算：按顺序对上了多少（最长公共子序列，占 72%）和用到的字有多少重合（占 28%），得分不低于 0.28 才算这一行对上了。对不上的行，时间按前后对上的行推算。整体的平均把握不低于 0.62、并且至少 60% 的行直接对上，结果才会保存；否则保留原来的纯文本，并告诉你把握不够。「啦啦啦」「oh yeah」这类只有语气的行不计入。
      </p>

      <h2>从逐句到逐字</h2>
      <p>已经有逐句时间的歌，可以选「生成逐字歌词」。它不改动每一行的开始时间，只给行里的每个字补上时间：</p>
      <WindowDiagram
        lines={LINES_ZH}
        cjk
        labels={{ line: "第 {n} 行", before: "−0.6 s", after: "+0.3 s" }}
        caption="点不同的行，窗口随之移动。只有落在窗口里的字（橙色）会和这一行的歌词比对；每个听到的字只归一行。"
      />
      <ul>
        <li><strong>时间窗口：</strong>每一行只和「本行开始前 0.6 秒」到「下一行开始后 0.3 秒」之间听到的字比对；每个听到的字只归一行。</li>
        <li><strong>按读音比对：</strong>中文转成不带声调的拼音再比，识别把「轻」听成「清」也能对上。</li>
        <li><strong>过半才算：</strong>一行里至少一半的字对上了，这一行才获得逐字时间。</li>
        <li><strong>按数量兜底：</strong>对上的不到一半、但这一段听到的字数和歌词字数差不多（0.75 到 1.34 倍）时，按顺序一个对一个，但把握打折。</li>
        <li><strong>唱完的时刻：</strong>只有这一行最后一个字对上了，才记下这一句唱完的时间。</li>
        <li><strong>至少三成：</strong>能补上逐字时间的行不到三成时，歌词保持原样，并提示对上的字太少。</li>
      </ul>
      <Callout variant="success" title="音频不用上传">
        <p>分离和识别都在 iPhone 上完成，结果保存在这首歌上，之后不用重复生成。</p>
      </Callout>

      <h2>还差一点时，手动校准</h2>
      <p>
        歌词整体偏早或偏晚，多半是文件的时间轴和你的音频版本差了一点。在「更多」菜单打开「歌词时间」，按 0.1 秒提前或延后，范围 ±10 秒，边听边调。这个偏移只属于这首歌，重新搜索、导入或生成歌词后依然有效；生成逐字歌词时也会先把它扣掉，让结果始终落在歌词文件自己的时间轴上。
      </p>
    </>
  );
}

function En() {
  return (
    <>
      <p>
        Lyrics come in three kinds: plain text, synced lyrics with a time on each line, and word-by-word lyrics with a time on every word. The only difference is a layer of timing, yet they look nothing alike: plain text is for reading, synced lyrics light up a line at a time, and word-by-word lyrics sweep along with the singer. This article explains how that timing is written down and shown, and how TuneSync fills it in on your iPhone.
      </p>
      <FlowDiagram rows={FLOW_EN} label="Lyrics generation architecture" caption="Audio goes through separation and speech recognition and meets the lyrics at alignment. Each kind of generation has its own quality bar; below it, the original lyrics stay." />

      <h2>How LRC stores time</h2>
      <p>The most common lyrics file is LRC. It’s plain text, with times in square or angle brackets:</p>
      <LrcFigure
        line="From glen to glen, and down the mountain side"
        cjk={false}
        labels={{ plain: "Plain", line: "Line", word: "Word" }}
        caption="One lyric line written three ways. Line-synced lyrics have one time at the start; word-by-word lyrics add an angle-bracket time before each word, and the last one marks when the line is finished."
      />
      <ul>
        <li><code>[mm:ss.xx]</code> at the start of a line is when it begins. A line can carry several, meaning it repeats at each of those times.</li>
        <li><code>&lt;mm:ss.xx&gt;</code> between words is when the singing reaches that point. The last one on a line is when the line ends.</li>
        <li><code>[offset:±ms]</code> shifts the whole file; positive values make lyrics earlier.</li>
        <li>Two lines with the same time are merged into the original plus a translation, so bilingual lyrics don’t skip the original.</li>
        <li>A time with no text marks where the previous line finished.</li>
      </ul>

      <h2>How the sweep moves</h2>
      <p>During playback the current line is the one whose time has passed and whose next line hasn’t started. Then the question is how much of it to light:</p>
      <ul>
        <li>With word timing, the sweep follows those points, moving evenly between them, and stops when the line is sung — not at the start of the next line.</li>
        <li>With line timing only, and no word timing anywhere in the song, the whole line lights at once.</li>
        <li>When some lines have word timing and others don’t, the others get an estimated pace: 0.6 seconds to start, plus 0.3 seconds per Chinese, Japanese or Korean character and 0.075 seconds per other character, using at most 94% of the gap to the next line.</li>
        <li>When four seconds or more pass between the end of one line and the start of the next, an interlude appears: three dots breathe slowly, then light one by one, about a second apart, counting you in.</li>
      </ul>

      <h2>From plain text to synced lyrics</h2>
      <p>With plain-text lyrics, choose Generate Synced Lyrics from the player’s More menu. All of it runs on your iPhone:</p>
      <ol>
        <li><strong>Separate the vocal.</strong> The voice is pulled away from the backing (songs already split for karaoke are reused), so recognition hears only the singer.</li>
        <li><strong>Transcribe the singing.</strong> The system’s on-device speech recognition transcribes the vocal into timed segments. The language is chosen from the lyrics’ script: Chinese, Japanese, Korean or English.</li>
        <li><strong>Align line by line.</strong> Lyrics and transcript are split into small units — one per Chinese, Japanese or Korean character, one per English word, with Traditional Chinese converted to Simplified — and each lyric line looks for the stretch of transcript that resembles it most.</li>
      </ol>
      <p>
        Resemblance combines two measures: how much matches in order (the longest common subsequence, 72%) and how much the sets of units overlap (28%); a line counts as found at 0.28 or above. Lines that aren’t found get times interpolated from their found neighbours. The result is saved only if the average confidence is at least 0.62 and at least 60% of lines were found directly; otherwise the plain text stays and you’re told the match wasn’t good enough. Lines that are only vocalisations — “la la la”, “oh yeah” — aren’t counted.
      </p>

      <h2>From lines to words</h2>
      <p>Songs that already have line timing can use Generate Word-by-Word Lyrics. It never moves a line’s start time; it only adds a time for each word inside it:</p>
      <WindowDiagram
        lines={LINES_EN}
        cjk={false}
        labels={{ line: "Line {n}", before: "−0.6 s", after: "+0.3 s" }}
        caption="Pick a line and the window moves with it. Only heard words inside the window (orange) are compared with that line’s lyrics, and each heard word belongs to one line."
      />
      <ul>
        <li><strong>A window:</strong> each line is compared only with words heard from 0.6 seconds before it starts to 0.3 seconds after the next line starts, and each heard word belongs to one line only.</li>
        <li><strong>By sound:</strong> Chinese is compared as toneless pinyin, so a homophone the recogniser picked by mistake still matches.</li>
        <li><strong>Half or more:</strong> a line gets word timing only when at least half its words match.</li>
        <li><strong>A count fallback:</strong> below half, if the number of words heard is close to the number in the line (0.75 to 1.34 times), they’re paired in order — with lower confidence.</li>
        <li><strong>The end of the line:</strong> the moment the line finishes is recorded only if its last word matched.</li>
        <li><strong>At least 30%:</strong> if fewer than three in ten lines can be timed, the lyrics are left as they were and you’re told too few words matched.</li>
      </ul>
      <Callout variant="success" title="Nothing uploaded">
        <p>Separation and transcription both run on your iPhone, and the result is saved with the song, so it’s never generated twice.</p>
      </Callout>

      <h2>When it’s still a little off</h2>
      <p>
        Lyrics that run consistently early or late usually come from a file timed to a slightly different version of the song. Open Lyrics Timing from the More menu and nudge them in 0.1-second steps, up to ±10 seconds, while you listen. The offset belongs to that song and survives re-searching, importing or regenerating its lyrics; word-by-word generation takes it out first, so its results always sit on the lyrics file’s own timeline.
      </p>
    </>
  );
}
