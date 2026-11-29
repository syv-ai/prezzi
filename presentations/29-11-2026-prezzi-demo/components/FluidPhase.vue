<script setup lang="ts">
// The fluid phase of AI (Utterback-Abernathy), 2012 to today, at the level of
// concrete techniques. Each line is a technique, born in the year it appeared
// and coloured by the era of its birth. A dot is a real event: a split (a new
// technique grows out of an old one) or a merge (one technique feeds into, or
// is absorbed by, another). Lines that stop end in the junction where their
// successor took over; live lines run to today. On click, the dashed future
// converges on one dominant design, with a question mark.

const W = 1160
const H = 548 // plot height; the slide has no title, so the chart takes its space

// x is in years; X() maps the year onto the page, widening the later, busier eras.
const YR = [2012, 2017, 2020, 2023, 2025, 2026.8]
const PX = [10, 190, 335, 545, 720, 950]
function X(year: number) {
  for (let i = 0; i < YR.length - 1; i++) {
    if (year <= YR[i + 1]) return Math.round(PX[i] + (year - YR[i]) * (PX[i + 1] - PX[i]) / (YR[i + 1] - YR[i]))
  }
  return Math.round(PX[PX.length - 1] + (year - YR[YR.length - 1]) * 128)
}
// y is a lane number (0 at the top); Y() maps it onto the page.
const Y = (lane: number) => Math.round(30 + lane * 25)

const AXIS = 514
const HEAD = 0 // no headers above the plot
const T0 = 2012
const TODAY = 2026.8 // October 2026
const END = 1022
const END_Y = Y(9.5)

type Era = 0 | 1 | 2 | 3 | 4

// Lanes, top to bottom: perception and generation, the LLM trunk and the
// practices around it, representations and retrieval, attention variants.
const L = {
  speech: 0, gan: 1, diff: 2, cnn: 3, jepa: 4, vit: 5,
  trunk: 6, rl: 7, prompt: 8, cot: 9, agent: 10,
  emb: 11, topic: 12, rag: 13, sparse: 14,
  attn: 15, flash: 16, long: 17, linear: 18, ssm: 19,
} as const

type Pt = readonly [number, number] // [year, lane]
// Junctions: where one technique splits off another, or merges into it.
const J = {
  transformer: [2017.45, L.trunk], // LSTM seq2seq + attention superseded by the Transformer
  bertOut: [2018.3, L.trunk], // encoder pre-training splits off
  bert: [2018.8, L.emb], // BERT absorbs static word embeddings
  ragOut: [2020.35, L.emb], // dense retriever for RAG
  promptOut: [2020.5, L.trunk], // GPT-3: prompting
  linearOut: [2020.5, L.attn], // linear attention
  vitOut: [2020.8, L.trunk], // ViT: the Transformer applied to image patches
  spladeOut: [2021.15, L.emb], // BERT's vocabulary head reused for sparse retrieval
  splade: [2021.5, L.sparse], // SPLADE: learned sparse
  clipOut: [2022.1, L.vit], // CLIP text encoder conditions diffusion
  cotOut: [2022.05, L.prompt], // chain-of-thought prompting
  rlhf: [2022.2, L.trunk], // RLHF meets the LLM: InstructGPT, ChatGPT
  topicOut: [2022.2, L.emb], // BERTopic
  flashOut: [2022.4, L.attn], // FlashAttention
  ldm: [2022.6, L.diff], // latent diffusion / Stable Diffusion
  reactOut: [2022.8, L.cot], // ReAct: reasoning + acting
  jepaOut: [2023.05, L.vit], // I-JEPA, on a ViT
  longOut: [2023.35, L.flash], // long context windows
  hybridSearch: [2023.3, L.rag], // sparse + dense: hybrid search
  vlmOut: [2023.75, L.trunk], // LLM as the language half of a VLM
  vlm: [2024.0, L.vit], // vision-language models
  graphOut: [2024.35, L.rag], // GraphRAG
  reasoning: [2024.7, L.rl], // chain-of-thought trained with RL: o1
  hybridAttnOut: [2024.9, L.attn],
  avatarVoiceOut: [2024.95, L.speech],
  ragCtxOut: [2025.25, L.rag],
  avatarVideoOut: [2025.0, L.diff],
  hybrid: [2025.2, L.linear], // hybrid models: linear/SSM layers + attention
  avatar: [2025.25, L.gan], // digital humans: deepfakes + video diffusion + voice
  context: [2025.55, L.prompt], // context engineering absorbs prompts and RAG
  loopCtxOut: [2025.7, L.prompt],
  loopAgentOut: [2025.7, L.agent],
  rlmOut: [2025.75, L.long], // recursive language models
  loop: [2025.92, L.cot], // loop engineering: context engineering + agents
} as const satisfies Record<string, Pt>

type Label = { text: string, at: Pt }
type Line = { era: Era, labels: Label[], pts: Pt[] }
const lab = (text: string, year: number, lane: number): Label => ({ text, at: [year, lane] })

const lines: Line[] = [
  // Perception and generation
  { era: 0, labels: [lab('Speech (ASR · TTS)', T0, L.speech)],
    pts: [[T0, L.speech], J.avatarVoiceOut, [TODAY, L.speech]] },
  { era: 0, labels: [], pts: [J.avatarVoiceOut, J.avatar] },
  { era: 0, labels: [lab('GANs', 2014.45, L.gan), lab('Deepfakes', 2017.9, L.gan), lab('Avatars', 2025.27, L.gan)],
    pts: [[2014.45, L.gan], J.avatar, [TODAY, L.gan]] },
  { era: 0, labels: [lab('CNNs (AlexNet)', 2012.7, L.cnn), lab('ResNet', 2015.95, L.cnn)],
    pts: [[2012.7, L.cnn], [2020.45, L.cnn], [TODAY, L.cnn]] },
  { era: 2, labels: [lab('Diffusion', 2020.78, L.diff), lab('Latent diffusion', 2022.62, L.diff), lab('Video diffusion', 2023.9, L.diff)],
    pts: [[2020.45, L.cnn], [2020.75, L.diff], J.ldm, J.avatarVideoOut, [TODAY, L.diff]] },
  { era: 2, labels: [], pts: [J.avatarVideoOut, J.avatar] },
  { era: 2, labels: [lab('ViT · CLIP', 2021.07, L.vit), lab('Vision-language models', 2024.02, L.vit)],
    pts: [J.vitOut, [2021.05, L.vit], J.clipOut, J.jepaOut, J.vlm, [TODAY, L.vit]] },
  { era: 2, labels: [], pts: [J.clipOut, J.ldm] },
  { era: 3, labels: [lab('I-JEPA', 2023.32, L.jepa), lab('V-JEPA 2', 2025.47, L.jepa)],
    pts: [J.jepaOut, [2023.3, L.jepa], [TODAY, L.jepa]] },

  // Sequence models, the LLM trunk and the practices around it
  { era: 0, labels: [lab('LSTM', T0, L.trunk), lab('seq2seq + attention', 2013.95, L.trunk)],
    pts: [[T0, L.trunk], J.transformer] },
  { era: 1, labels: [lab('Transformer · GPT', 2017.47, L.trunk), lab('Chat LLMs (RLHF)', 2022.22, L.trunk)],
    pts: [J.transformer, J.bertOut, J.promptOut, J.vitOut, J.rlhf, J.vlmOut, [TODAY, L.trunk]] },
  { era: 1, labels: [], pts: [J.vlmOut, J.vlm] },
  { era: 0, labels: [lab('Deep RL (DQN)', 2013.9, L.rl), lab('Reasoning models', 2024.72, L.rl)],
    pts: [[2013.9, L.rl], [2021.8, L.rl], J.rlhf, [2022.6, L.rl], J.reasoning, [TODAY, L.rl]] },
  { era: 2, labels: [lab('Prompt engineering', 2020.87, L.prompt)],
    pts: [J.promptOut, [2020.85, L.prompt], J.cotOut, J.context] },
  { era: 2, labels: [lab('Chain-of-thought', 2022.32, L.cot)],
    pts: [J.cotOut, [2022.3, L.cot], J.reactOut, [2024.35, L.cot], J.reasoning] },
  { era: 2, labels: [lab('ReAct', 2023.02, L.agent), lab('Agents', 2023.6, L.agent)],
    pts: [J.reactOut, [2023.0, L.agent], J.loopAgentOut, [TODAY, L.agent]] },
  { era: 4, labels: [lab('Context engineering', 2025.57, L.prompt)],
    pts: [J.context, J.loopCtxOut, [TODAY, L.prompt]] },
  { era: 4, labels: [], pts: [J.loopCtxOut, J.loop] },
  { era: 2, labels: [], pts: [J.loopAgentOut, J.loop] },
  { era: 4, labels: [lab('Loop engineering', 2025.93, L.cot)],
    pts: [J.loop, [TODAY, L.cot]] },

  // Representations and retrieval
  { era: 0, labels: [lab('word2vec · GloVe', 2013.1, L.emb)],
    pts: [[2013.1, L.emb], J.bert] },
  { era: 1, labels: [lab('BERT', 2018.82, L.emb), lab('Sentence transformers', 2019.65, L.emb)],
    pts: [J.bertOut, J.bert, J.ragOut, J.spladeOut, J.topicOut, [TODAY, L.emb]] },
  { era: 2, labels: [lab('BERTopic', 2022.47, L.topic)],
    pts: [J.topicOut, [2022.45, L.topic], [TODAY, L.topic]] },
  { era: 2, labels: [lab('RAG', 2020.72, L.rag), lab('Hybrid search', 2023.32, L.rag)],
    pts: [J.ragOut, [2020.7, L.rag], J.hybridSearch, J.graphOut, J.ragCtxOut, [TODAY, L.rag]] },
  { era: 2, labels: [], pts: [J.ragCtxOut, J.context] },
  { era: 0, labels: [lab('BM25 · TF-IDF', T0, L.sparse), lab('SPLADE', 2021.52, L.sparse)],
    pts: [[T0, L.sparse], J.splade, [2022.95, L.sparse], J.hybridSearch] },
  { era: 1, labels: [], pts: [J.spladeOut, J.splade] },
  { era: 3, labels: [lab('GraphRAG', 2024.62, L.sparse)],
    pts: [J.graphOut, [2024.6, L.sparse], [TODAY, L.sparse]] },

  // Attention and its alternatives
  { era: 1, labels: [lab('Multi-head attention', 2018.45, L.attn), lab('GQA', 2023.4, L.attn), lab('MLA', 2024.4, L.attn)],
    pts: [J.transformer, [2018.4, L.attn], J.linearOut, J.flashOut, J.hybridAttnOut, [TODAY, L.attn]] },
  { era: 2, labels: [lab('FlashAttention', 2022.72, L.flash)],
    pts: [J.flashOut, [2022.7, L.flash], J.longOut, [TODAY, L.flash]] },
  { era: 3, labels: [lab('Long context', 2023.62, L.long)],
    pts: [J.longOut, [2023.6, L.long], J.rlmOut, [TODAY, L.long]] },
  { era: 4, labels: [lab('Recursive LMs', 2025.97, L.ssm)],
    pts: [J.rlmOut, [2025.95, L.ssm], [TODAY, L.ssm]] },
  { era: 2, labels: [lab('Linear attention', 2020.77, L.linear), lab('Hybrids', 2025.27, L.linear)],
    pts: [J.linearOut, [2020.75, L.linear], J.hybrid, [TODAY, L.linear]] },
  { era: 1, labels: [], pts: [J.hybridAttnOut, J.hybrid] },
  { era: 2, labels: [lab('SSMs (S4)', 2021.8, L.ssm), lab('Mamba', 2023.95, L.ssm)],
    pts: [[2021.8, L.ssm], [2024.9, L.ssm], J.hybrid] },
]

const junctionList = Object.values(J)

// Smooth curve through the points (Catmull-Rom as cubic Beziers). Every point
// sits on a lane and keeps a flat tangent, so lines run level along their lane,
// pinch into a junction and fan out of it.
function smooth(raw: Pt[]): string {
  const pts = raw.map(([x, y]) => [X(x), Y(y)] as const)
  let d = `M${pts[0][0]},${pts[0][1]}`
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] ?? pts[i]
    const p1 = pts[i]
    const p2 = pts[i + 1]
    const p3 = pts[i + 2] ?? p2
    const t = 1 / 6
    const c1x = Math.min(p2[0], p1[0] + Math.max((p2[0] - p0[0]) * t, (p2[0] - p1[0]) / 3))
    const c2x = Math.max(p1[0], p2[0] - Math.max((p3[0] - p1[0]) * t, (p2[0] - p1[0]) / 3))
    d += ` C${c1x},${p1[1]} ${c2x},${p2[1]} ${p2[0]},${p2[1]}`
  }
  return d
}

// Lines draw themselves in as time sweeps left to right: everything appears
// in the year it was born, over six seconds.
const SWEEP = 6
const at = (px: number) => 0.3 + (px - PX[0]) / (X(TODAY) - PX[0]) * SWEEP
// The future starts a short beat after the lines reach today.
const FUTURE = at(X(TODAY)) + 1
const isJunction = ([x, y]: Pt) => junctionList.some(j => j[0] === x && j[1] === y)

const paths = lines.map((l, i) => {
  const first = l.pts[0]
  const last = l.pts[l.pts.length - 1]
  const x0 = X(first[0])
  const x1 = X(last[0])
  return {
    ...l, i, d: smooth(l.pts), alive: last[0] === TODAY,
    delay: at(x0), dur: Math.max(0.25, at(x1) - at(x0)),
    start: isJunction(first) ? null : [x0, Y(first[1])] as const,
    end: [x1, Y(last[1])] as const,
  }
})
const junctions = junctionList.map(([x, y]) => ({ x: X(x), y: Y(y), delay: at(X(x)) }))
const future = paths.filter(p => p.alive).map(p => ({
  era: p.era,
  d: `M${p.end[0]},${p.end[1]} C${p.end[0] + 45},${p.end[1]} ${END - 45},${END_Y} ${END},${END_Y}`,
}))
const labels = paths.flatMap(p => p.labels.map(l => ({ ...l, x: X(l.at[0]) + 3, y: Y(l.at[1]) - 7 })))
</script>

<template>
  <svg :viewBox="`0 ${-HEAD} ${W} ${H + HEAD}`" class="ferm">

    <!-- Today fades in as the first lines reach it -->
    <line :x1="X(TODAY)" :y1="Y(0) - 14" :x2="X(TODAY)" :y2="AXIS" class="ferm-today ferm-fade" :style="{ animationDelay: `${at(X(TODAY))}s` }" />
    <text :x="X(TODAY)" :y="AXIS + 24" text-anchor="middle" class="ferm-axis ferm-axis-strong ferm-fade" :style="{ animationDelay: `${at(X(TODAY))}s` }">today</text>
    <text :x="W - 8" :y="AXIS + 24" text-anchor="end" class="ferm-axis">future</text>

    <!-- Lines draw themselves in as time sweeps left to right -->
    <g fill="none" stroke-width="1.2" stroke-linecap="round">
      <path
        v-for="p in paths" :key="p.i" :d="p.d" pathLength="1"
        :class="`ferm-era${p.era} ferm-draw`" :style="{ animationDelay: `${p.delay}s`, animationDuration: `${p.dur}s` }"
      />
    </g>
    <g>
      <circle v-for="(j, i) in junctions" :key="i" :cx="j.x" :cy="j.y" r="2.75" class="ferm-junction ferm-fade" :style="{ animationDelay: `${j.delay}s` }" />
      <circle v-for="p in paths.filter(p => p.start)" :key="`s${p.i}`" :cx="p.start![0]" :cy="p.start![1]" r="2.5" :class="`ferm-era${p.era}-fill ferm-fade`" :style="{ animationDelay: `${p.delay}s` }" />
      <circle v-for="p in paths.filter(p => p.alive)" :key="`e${p.i}`" :cx="p.end[0]" :cy="p.end[1]" r="2.5" :class="`ferm-era${p.era}-fill ferm-fade`" :style="{ animationDelay: `${at(X(TODAY))}s` }" />
    </g>

    <!-- Convergence, under the labels so they stay legible. A moment after the
         lines reach today, a wipe carries the dashes out of today and into the
         dot, the dot pops, the question rises in, and the dashes keep flowing. -->
    <g class="ferm-future" :style="{ '--fd': `${FUTURE}s` }">
      <clipPath id="ferm-future-clip">
        <rect :x="X(TODAY)" :y="-HEAD" :width="END + 2 - X(TODAY)" :height="H + HEAD" class="ferm-future-wipe" :style="{ '--wipe-w': `${END + 2 - X(TODAY)}px` }" />
      </clipPath>
      <g clip-path="url(#ferm-future-clip)" fill="none" stroke-width="1" stroke-dasharray="4 5" stroke-linecap="round" opacity="0.9">
        <path v-for="(f, i) in future" :key="i" :d="f.d" :class="`ferm-era${f.era} ferm-flow`" />
      </g>
      <circle :cx="END" :cy="END_Y" r="9" class="ferm-std-dot" />
      <text :x="END + 15" :y="END_Y - 3" class="ferm-std">One dominant</text>
      <text :x="END + 15" :y="END_Y + 16" class="ferm-std">design?</text>
    </g>

    <text
      v-for="(l, k) in labels" :key="`l${k}`" :x="l.x" :y="l.y"
      class="ferm-label ferm-fade" :style="{ animationDelay: `${at(l.x) + 0.1}s` }"
    >{{ l.text }}</text>
  </svg>
</template>

<style scoped>
.ferm {
  width: 100%;
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', system-ui, sans-serif;
  --era0: #8c7b62; --era1: #3b6fa3; --era2: #3f8a55; --era3: #a4487c; --era4: #c08a1e;
}
:root[data-preset="night"] .ferm {
  --era0: #d9c9ac; --era1: #86b9ec; --era2: #84d39a; --era3: #ee98c8; --era4: #f4c45c;
}
.ferm-era0 { stroke: var(--era0); } .ferm-era0-fill { fill: var(--era0); }
.ferm-era1 { stroke: var(--era1); } .ferm-era1-fill { fill: var(--era1); }
.ferm-era2 { stroke: var(--era2); } .ferm-era2-fill { fill: var(--era2); }
.ferm-era3 { stroke: var(--era3); } .ferm-era3-fill { fill: var(--era3); }
.ferm-era4 { stroke: var(--era4); } .ferm-era4-fill { fill: var(--era4); }

/* The dash is one path long and the gap two, offset just past the start: with
   round caps, a dash ending inside the path would paint a dot there before
   the line draws in. */
.ferm-draw { stroke-dasharray: 1 2; stroke-dashoffset: 1.05; animation: ferm-draw 1s linear forwards; }
@keyframes ferm-draw { to { stroke-dashoffset: 0; } }
.ferm-fade { animation: ferm-fade 0.5s ease both; }
@keyframes ferm-fade { from { opacity: 0; } to { opacity: 1; } }
@media (prefers-reduced-motion: reduce) {
  .ferm-draw { animation: none; stroke-dashoffset: 0; }
  .ferm-fade { animation: none; }
}

.ferm-junction { fill: var(--fg); opacity: 0.6; }
.ferm-junction.ferm-fade { animation-name: ferm-fade-j; }
@keyframes ferm-fade-j { from { opacity: 0; } to { opacity: 0.6; } }
.ferm-today { stroke: var(--muted); stroke-width: 1.2; }
.ferm-axis { font-family: var(--font-mono); font-size: 13px; fill: var(--muted); }
.ferm-axis-strong { fill: var(--fg); }
.ferm-label {
  font-size: 12.5px; font-weight: 600; fill: var(--fg);
  paint-order: stroke; stroke: var(--bg); stroke-width: 4px; stroke-linejoin: round;
}
.ferm-std-dot { fill: var(--accent); }
.ferm-std { font-family: var(--font-display); font-size: 16px; fill: var(--fg); }

/* The future plays on its own, --fd after the slide opens. Transforms are
   ignored inside a clipPath, so the wipe animates the width. */
.ferm-future-wipe { animation: ferm-wipe 1.4s cubic-bezier(0.45, 0, 0.2, 1) var(--fd) both; }
.ferm-flow { animation: ferm-flow 1.2s linear calc(var(--fd) + 1.4s) infinite; }
.ferm-std-dot { transform-box: fill-box; transform-origin: center; animation: ferm-pop 0.6s cubic-bezier(0.3, 1.6, 0.5, 1) calc(var(--fd) + 1.3s) both; }
.ferm-std { animation: ferm-rise 0.6s cubic-bezier(0.2, 0.8, 0.2, 1) calc(var(--fd) + 1.6s) both; }
.ferm-std + .ferm-std { animation-delay: calc(var(--fd) + 1.7s); }
@keyframes ferm-wipe { from { width: 0; } to { width: var(--wipe-w); } }
@keyframes ferm-flow { to { stroke-dashoffset: -9; } }
@keyframes ferm-pop { from { transform: scale(0); } to { transform: scale(1); } }
@keyframes ferm-rise { from { opacity: 0; transform: translateY(8px); } to { opacity: 1; transform: none; } }
@media (prefers-reduced-motion: reduce) {
  .ferm-future-wipe, .ferm-flow, .ferm-std-dot, .ferm-std { animation: none; }
}
</style>
