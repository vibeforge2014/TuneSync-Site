import { Callout } from "../../components/docs/DocContent";
import RankFigure, { type RankRelease, type RankRule } from "../../components/docs/explain/RankFigure";
import FlowDiagram, { type FlowRow } from "../../components/docs/explain/FlowDiagram";

const FLOW_ZH: FlowRow[] = [
  { kind: "input", title: "一首歌", detail: "文件标签 · 文件名 · 文件夹" },
  { title: "本地信息够用吗", detail: "自动刮削时，标签已有歌名、歌手和专辑就不联网" },
  { title: "按专辑查询", detail: "同一文件夹、同一专辑的歌一起查，再逐首搜索" },
  { lanes: [[{ title: "iTunes", detail: "令牌桶：20 个，每 3 秒补 1 个", note: "默认先查" }], [{ title: "MusicBrainz", detail: "自有镜像，出错转官方（≥1.1 秒一次）", note: "默认后查" }]] },
  { title: "逐项打分", detail: "歌名 · 歌手 · 专辑 · 时长 · 音轨号 → 高 / 中 / 低把握" },
  { title: "挑选发行版本", detail: "同名专辑 +1000 · 官方 · 专辑类型 · 合辑和现场扣分" },
  { title: "按字段权重合并", detail: "基本信息信本地标签，封面信 iTunes，发行信息信 MusicBrainz" },
  { kind: "guard", title: "写入保护", detail: "只填空字段 · 中把握不覆盖 · 手动修改不动" },
  { kind: "output", title: "曲库", detail: "每个字段记下来源" },
];
const FLOW_EN: FlowRow[] = [
  { kind: "input", title: "A track", detail: "File tags · file name · folder" },
  { title: "Enough locally?", detail: "Automatic passes skip the lookup when tags already have title, artist and album" },
  { title: "Album lookup", detail: "Tracks from one folder or album are looked up together, then one by one" },
  { lanes: [[{ title: "iTunes", detail: "Token bucket: 20, one more every 3 s", note: "asked first by default" }], [{ title: "MusicBrainz", detail: "Own mirror, official server as fallback (≥1.1 s apart)", note: "asked second" }]] },
  { title: "Score each result", detail: "Title · artist · album · duration · track number → high / medium / low" },
  { title: "Pick the release", detail: "Same album name +1000 · official · release type · compilations and live lower" },
  { title: "Merge by field weights", detail: "Basics trust local tags, artwork iTunes, release info MusicBrainz" },
  { kind: "guard", title: "Write safeguards", detail: "Empty fields only · medium never overwrites · hand edits untouched" },
  { kind: "output", title: "Your library", detail: "Every field remembers its source" },
];

const POINTS: Record<string, Record<RankRule, number>> = {
  single: { album: 0, status: 100, type: 20, secondary: 0, various: 0 },
  studio: { album: 1000, status: 100, type: 60, secondary: 0, various: 0 },
  live: { album: 0, status: 100, type: 60, secondary: -150, various: 0 },
  best: { album: 0, status: 100, type: 60, secondary: -120, various: 0 },
  various: { album: 0, status: 100, type: 60, secondary: -120, various: -100 },
  bootleg: { album: 0, status: -300, type: 60, secondary: -150, various: 0 },
};

function releases(zh: boolean): RankRelease[] {
  const r = (key: string, title: string, meta: string, date: string) => ({ key, title, meta, date, points: POINTS[key] });
  return zh
    ? [
        r("best", "北岸 · 精选 2016–2024", "专辑 · 合辑 · 官方", "2025-01-10"),
        r("various", "夏日合辑 Vol.3", "专辑 · 合辑 · 群星", "2023-07-01"),
        r("live", "雾中城市（现场）", "专辑 · 现场 · 官方", "2024-05-20"),
        r("bootleg", "Live in Shanghai", "专辑 · 现场 · 私录", "2023-02-11"),
        r("single", "清晨六点", "单曲 · 官方", "2021-11-05"),
        r("studio", "雾中城市", "专辑 · 官方 · 与本地专辑同名", "2022-09-16"),
      ]
    : [
        r("best", "North Shore · Best of 2016–2024", "Album · Compilation · Official", "2025-01-10"),
        r("various", "Summer Mix Vol. 3", "Album · Compilation · Various Artists", "2023-07-01"),
        r("live", "City in Fog (Live)", "Album · Live · Official", "2024-05-20"),
        r("bootleg", "Live in Shanghai", "Album · Live · Bootleg", "2023-02-11"),
        r("single", "6 AM", "Single · Official", "2021-11-05"),
        r("studio", "City in Fog", "Album · Official · Same name as your album", "2022-09-16"),
      ];
}

const RULES_ZH: { key: RankRule; label: string }[] = [
  { key: "album", label: "与本地专辑同名 +1000" },
  { key: "status", label: "发行状态" },
  { key: "type", label: "专辑 / EP / 单曲" },
  { key: "secondary", label: "合辑、现场等扣分" },
  { key: "various", label: "群星 −100" },
];
const RULES_EN: { key: RankRule; label: string }[] = [
  { key: "album", label: "Matches your album +1000" },
  { key: "status", label: "Release status" },
  { key: "type", label: "Album / EP / single" },
  { key: "secondary", label: "Compilation, live…" },
  { key: "various", label: "Various Artists −100" },
];

export default function ScrapingBody({ zh }: { zh: boolean }) {
  return zh ? <Zh /> : <En />;
}

function Zh() {
  return (
    <>
      <p>
        把一首歌的信息补全，听起来只是「搜一下」。难的地方在于：文件名可能是 <code>01 - track.flac</code>，标签可能是空的；就算知道了歌名和歌手，同一段录音也常常出现在单曲、专辑、精选集、现场专辑和各种合辑里。选错了，专辑名、年份、音轨号和封面就会一起错。这篇文章讲 TuneSync 怎样查、怎样打分、怎样挑版本，又怎样在不打扰服务器的前提下把整个曲库刮完。
      </p>
      <FlowDiagram rows={FLOW_ZH} label="刮削流程架构图" caption="一首歌从查询到写入的完整流程。iTunes 和 MusicBrainz 按字段权重先后查询，拿到高把握的结果就停下。" />

      <h2>先查哪里</h2>
      <p>TuneSync 的信息有三个来源：文件自带的标签、iTunes 和 MusicBrainz。AI 不参与目录查询，只在「精准」模式下作为第二轮补充。</p>
      <ul>
        <li>自动刮削时，如果文件自带的标签已经有可用的标题、歌手和专辑，这首歌就不联网。</li>
        <li>需要联网时，先按整张专辑查，再逐首搜索；一旦拿到「高把握」的匹配就停下，不再继续查其它来源。</li>
        <li>查询顺序跟着「标题」字段的来源权重走。默认是本地标签 100、iTunes 70、MusicBrainz 60，所以默认先查 iTunes，再查 MusicBrainz。</li>
        <li>只有从文件名得来的歌名才会去掉开头的音轨号，所以标签里的「7 Rings」不会被误删成「Rings」。</li>
      </ul>
      <table className="fig-table">
        <thead>
          <tr><th>模式</th><th>查什么</th><th>怎么写入</th></tr>
        </thead>
        <tbody>
          <tr><td>快速</td><td>只查 iTunes，不取封面、歌词、简介和 MusicBrainz ID</td><td>只补空字段</td></tr>
          <tr><td>平衡（默认）</td><td>所有公开目录，按权重合并</td><td>只补空字段</td></tr>
          <tr><td>精准（Plus）</td><td>再加 AI 补充和 BPM 检测</td><td>允许覆盖已有值和封面</td></tr>
        </tbody>
      </table>

      <h2>给每个候选打分</h2>
      <p>每个搜索结果都会和这首歌逐项比对，加分减分后得出一个总分：</p>
      <table className="fig-table">
        <thead>
          <tr><th>比对项</th><th>情况</th><th>分数</th></tr>
        </thead>
        <tbody>
          <tr><td>歌名</td><td>完全一致 / 去掉 live、remaster、feat. 等版本词后一致 / 互相包含 / 不一致</td><td>+360 / +320 / +210 / −150</td></tr>
          <tr><td>歌手</td><td>完全一致 / 互相包含 / 不一致</td><td>+180 / +120 / −80</td></tr>
          <tr><td>专辑</td><td>去掉豪华版、Remaster、EP 等字样后一致 / 互相包含 / 不一致</td><td>+120 / +70 / −50</td></tr>
          <tr><td>时长</td><td>相差 ≤3 秒 / ≤5 秒 / ≤8 秒 / 更多</td><td>+120 / +90 / +45 / −120</td></tr>
          <tr><td>音轨号、碟号</td><td>一致 / 不一致</td><td>+45 / −35</td></tr>
        </tbody>
      </table>
      <p>
        总分再换算成把握：歌名对得上、总分不低于 470，并且歌手、专辑或时长至少一项也对得上，才算「高」；总分不低于 260 算「中」；歌名、歌手或专辑明显对不上时算「低」。<strong>只有中、高把握的结果会被自动使用。</strong>
      </p>
      <p>
        比对前，繁体会转成简体，大小写、全半角和变音符号也会统一。歌手名完整对不上时（比如本地写的是「A」，结果是「A feat. B」），还会用主唱名再比一次。
      </p>

      <h2>同一段录音，挑哪一张</h2>
      <p>
        在 MusicBrainz 里，一段录音会挂在很多个发行版本下。按目录顺序直接取第一个，往往拿到的是精选集。TuneSync 会给每个版本打分，分最高的胜出；分数相同时，取最早发行的那一张。下面这几条规则都可以关掉，看看排名怎么变：
      </p>
      <RankFigure releases={releases(true)} rules={RULES_ZH} caption="同一首歌出现在六个发行版本里。发行状态：官方 +100、宣传版 −50、私录 −300；类型：专辑 +60、EP +30、单曲 +20；合辑 −120、现场 −150。" />
      <p>选定版本之后，这些字段都从同一张专辑里取，不会东拼西凑：</p>
      <ul>
        <li>音轨号、碟号和总数从这张专辑的曲目表里取；年份、厂牌、封面也只认这张专辑。</li>
        <li>歌手署名保留 MusicBrainz 的完整写法，「A feat. B」「A &amp; B」不会被截成第一位歌手。</li>
        <li>年份用专辑最初发行的那一年，再版和 Remaster 也显示原始年份；具体日期另存。</li>
        <li>流派取社区投票最多的那个。</li>
        <li>封面优先用 Cover Art Archive 的正面封面；这个版本没有封面时，改用同一专辑组的封面，并先确认图片确实存在。</li>
      </ul>
      <p>iTunes 这边也有类似的取舍：同分时优先非合辑（专辑歌手不是「Various Artists」），再取最早发行的；封面会从 100×100 换成 1200×1200。</p>

      <h2>几个来源，怎样合成一份</h2>
      <p>
        每个字段都有自己的来源权重（0–100）。合并时按权重从高到低，取第一个不为空的值。默认权重是：
      </p>
      <ul>
        <li>歌名、歌手、专辑等基本信息：本地标签 100，iTunes 70，MusicBrainz 60。</li>
        <li>封面：iTunes 100，MusicBrainz 70，本地标签 40。</li>
        <li>年份、厂牌、音轨号等发行信息：MusicBrainz 100，iTunes 65，本地标签 45。</li>
      </ul>
      <p>写回到歌曲上时，还有几条保护：</p>
      <ul>
        <li>不开「覆盖」时，只填空字段。</li>
        <li>中等把握的结果永远不会覆盖已有的值，即使在精准模式下。</li>
        <li>高把握的结果可以替换那些只是从文件名或文件夹猜出来的歌名、歌手、专辑和音轨号。</li>
        <li><strong>你手动改过的字段，自动刮削永远不会动。</strong></li>
      </ul>

      <h2>克制地发请求</h2>
      <p>整库刮削可能涉及几千首歌。公开目录是大家共用的，TuneSync 给自己定了这些规矩：</p>
      <ul>
        <li>iTunes：所有请求共用一个令牌桶，容量 20，每 3 秒补 1 个，相当于每分钟约 20 次；一旦被限流（包括 403），全部暂停 60 秒或按服务器要求的时间。</li>
        <li>MusicBrainz：优先用 TuneSync 自己的镜像；镜像出错时改用官方服务器，并遵守官方要求，两次请求至少间隔 1.1 秒。</li>
        <li>熔断：同一来源连续失败 3 次（或被限流）就先停 90 秒，再放一个试探请求；成功了才恢复。</li>
        <li>缓存：查到的结果缓存 7 天，没查到的缓存 1 小时；完全相同的并发查询只发一次。</li>
        <li>重试：临时失败后隔 15 分钟、1 小时、6 小时各再试一次，之后每周再试一次。离线、限流或熔断不算失败次数。</li>
        <li>网络与电量：离线时暂停；蜂窝网络或低数据模式下只做轻量刮削（不取封面、不调用 AI）；设备发热或开了低电量模式时，并发会自动降低；生成歌词或分离人声时，刮削让路。</li>
      </ul>
      <Callout variant="tip" title="WebDAV 上的文件">
        <p>
          自动刮削默认只看文件夹结构。文件夹给不出歌手或专辑时，才读取文件开头的标签（MP3 约 384 KB，FLAC、WAV 约 256 KB），8 秒内读不完就放弃，从不为了刮削下载整个文件。
        </p>
      </Callout>

      <h2>能看到什么</h2>
      <p>
        每个字段都会记录它来自哪里：本地标签、文件名、iTunes、MusicBrainz、AI，还是你的手动修改。「元数据历史」按成功、失败、待处理、无数据列出每首歌的状态，失败的可以一键重试。
      </p>
    </>
  );
}

function En() {
  return (
    <>
      <p>
        Filling in a song’s details sounds like “just search for it”. The hard part: the file name may be <code>01 - track.flac</code> and the tags may be empty — and even when the title and artist are known, the same recording often appears on a single, an album, a best-of, a live album and assorted compilations. Pick the wrong one and the album, year, track number and artwork are all wrong together. This article covers how TuneSync searches, scores, picks a release, and gets through a whole library without hammering anyone’s servers.
      </p>
      <FlowDiagram rows={FLOW_EN} label="Scraping architecture" caption="A track from lookup to write-back. iTunes and MusicBrainz are asked in weight order, and the search stops at the first high-confidence match." />

      <h2>Where it looks first</h2>
      <p>TuneSync has three sources: the file’s own tags, iTunes and MusicBrainz. AI isn’t part of the catalogue lookup; it only fills gaps as a second pass in Precise mode.</p>
      <ul>
        <li>During automatic scraping, a song whose tags already carry a usable title, artist and album isn’t looked up online at all.</li>
        <li>When a lookup is needed, the whole album is tried first, then each track; as soon as a high-confidence match turns up, the search stops.</li>
        <li>The order follows the source weights of the Title field. By default that’s local tags 100, iTunes 70, MusicBrainz 60 — so iTunes is asked before MusicBrainz.</li>
        <li>Leading track numbers are only stripped from titles taken from file names, so a tagged “7 Rings” never becomes “Rings”.</li>
      </ul>
      <table className="fig-table">
        <thead>
          <tr><th>Mode</th><th>Looks up</th><th>Writes</th></tr>
        </thead>
        <tbody>
          <tr><td>Fast</td><td>iTunes only; no artwork, lyrics, descriptions or MusicBrainz IDs</td><td>Empty fields only</td></tr>
          <tr><td>Balanced (default)</td><td>All public catalogues, merged by weight</td><td>Empty fields only</td></tr>
          <tr><td>Precise (Plus)</td><td>Adds AI gap-filling and BPM detection</td><td>May overwrite values and artwork</td></tr>
        </tbody>
      </table>

      <h2>Scoring each candidate</h2>
      <p>Every search result is compared with the song field by field, and the points add up to a score:</p>
      <table className="fig-table">
        <thead>
          <tr><th>Field</th><th>Case</th><th>Points</th></tr>
        </thead>
        <tbody>
          <tr><td>Title</td><td>Exact / equal without live, remaster, feat. etc. / one contains the other / different</td><td>+360 / +320 / +210 / −150</td></tr>
          <tr><td>Artist</td><td>Exact / contained / different</td><td>+180 / +120 / −80</td></tr>
          <tr><td>Album</td><td>Equal without deluxe, remaster, EP etc. / contained / different</td><td>+120 / +70 / −50</td></tr>
          <tr><td>Duration</td><td>Within 3 s / 5 s / 8 s / further</td><td>+120 / +90 / +45 / −120</td></tr>
          <tr><td>Track and disc number</td><td>Same / different</td><td>+45 / −35</td></tr>
        </tbody>
      </table>
      <p>
        The score becomes a confidence level. High needs a matching title, a score of at least 470, and at least one of artist, album or duration matching too; a score of 260 or more is medium; a clear title, artist or album mismatch is low. <strong>Only medium and high results are used automatically.</strong>
      </p>
      <p>
        Before comparing, Traditional Chinese is converted to Simplified, and case, full/half width and accents are folded. If the full artist names disagree (say, “A” locally and “A feat. B” in the result), the primary artist is compared once more.
      </p>

      <h2>One recording, which release?</h2>
      <p>
        In MusicBrainz, one recording hangs off many releases. Taking whatever is listed first often lands on a compilation. TuneSync scores every release and takes the highest; on a tie, the earliest one wins. Switch the rules below off to see how the ranking changes:
      </p>
      <RankFigure releases={releases(false)} rules={RULES_EN} caption="One song on six releases. Status: official +100, promotion −50, bootleg −300. Type: album +60, EP +30, single +20. Compilation −120, live −150." />
      <p>Once a release is chosen, these fields all come from that one album — never mixed across albums:</p>
      <ul>
        <li>Track and disc numbers and totals come from its tracklist; year, label and artwork are taken from it alone.</li>
        <li>The artist credit keeps MusicBrainz’s full form, so “A feat. B” and “A &amp; B” aren’t cut down to the first name.</li>
        <li>The year is when the album first came out, so reissues and remasters show the original year; the exact date is kept separately.</li>
        <li>The genre is the one with the most community votes.</li>
        <li>Artwork comes from the Cover Art Archive’s front image; if this release has none, the release group’s cover is used, after checking it really exists.</li>
      </ul>
      <p>iTunes gets a similar treatment: on a tie, non-compilations (album artist not “Various Artists”) win, then the earliest release; artwork is upgraded from 100×100 to 1200×1200.</p>

      <h2>Merging several sources</h2>
      <p>
        Every field has its own source weights (0–100). Merging walks them from highest to lowest and takes the first non-empty value. The defaults are:
      </p>
      <ul>
        <li>Basic info (title, artist, album…): local tags 100, iTunes 70, MusicBrainz 60.</li>
        <li>Artwork: iTunes 100, MusicBrainz 70, local tags 40.</li>
        <li>Release info (year, label, track number…): MusicBrainz 100, iTunes 65, local tags 45.</li>
      </ul>
      <p>Writing back to the song has a few safeguards:</p>
      <ul>
        <li>Without Overwrite, only empty fields are filled.</li>
        <li>A medium-confidence result never overwrites an existing value, even in Precise mode.</li>
        <li>A high-confidence result may replace a title, artist, album or track number that was only guessed from the file or folder name.</li>
        <li><strong>Anything you edited by hand is never touched by automatic scraping.</strong></li>
      </ul>

      <h2>Asking politely</h2>
      <p>A full-library pass can touch thousands of songs. Public catalogues are shared by everyone, so TuneSync holds itself to these rules:</p>
      <ul>
        <li>iTunes: every request draws from one token bucket — 20 tokens, one more every 3 seconds, roughly 20 a minute. If throttled (403 included), everything pauses for 60 seconds or as long as the server asks.</li>
        <li>MusicBrainz: TuneSync’s own mirror comes first; when it fails, the official server is used, with at least 1.1 seconds between requests as it asks.</li>
        <li>Circuit breaker: three failures in a row from one source (or a rate limit) pause it for 90 seconds, then a single probe request decides whether to resume.</li>
        <li>Caching: answers are kept for 7 days, misses for 1 hour; identical queries in flight share one request.</li>
        <li>Retries: after a temporary failure, again at 15 minutes, 1 hour and 6 hours, then once a week. Being offline, throttled or paused never uses up a retry.</li>
        <li>Network and power: offline pauses everything; on cellular or Low Data Mode only lightweight scraping runs (no artwork, no AI); a warm device or Low Power Mode lowers concurrency; lyrics generation and vocal separation take priority.</li>
      </ul>
      <Callout variant="tip" title="Files on WebDAV">
        <p>
          Automatic scraping looks at the folder structure first. Only when the folders don’t give an artist or album does it read the tags at the start of the file (about 384 KB for MP3, 256 KB for FLAC and WAV), giving up after 8 seconds — it never downloads a whole file just to scrape it.
        </p>
      </Callout>

      <h2>What you can see</h2>
      <p>
        Every field records where it came from: local tags, the file name, iTunes, MusicBrainz, AI, or your own edit. Metadata History lists each song as succeeded, failed, pending or no data, and failed ones can be retried in one tap.
      </p>
    </>
  );
}
