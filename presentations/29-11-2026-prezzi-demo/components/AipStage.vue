<script setup lang="ts">
import { computed, ref, watch, onBeforeUnmount } from 'vue'

// One world, one camera. Lives in global-top.vue, so it survives slide changes:
// each slide only sets `stage` in its frontmatter and the camera flies there.
// Stations sit on a serpentine grid and a single thread links them.
const props = withDefaults(defineProps<{ stage?: number, clicks?: number }>(), { stage: 0, clicks: 0 })

const GX = 1360
const GY = 680
// The risk station sits so its icon is straight below the words Risk assessment.
const RISK_C = 1 + 854 / GX
// The app card stays where it is; these two stations line up with its left edge.
const SHARE_C = 2 + 400 / GX
// Clear of everything around it, so nothing else is in view at the platform slide.
const PLAT_C = 3 + 400 / GX
const at = (c: number, r: number) => ({ transform: `translate(${c * GX}px, ${r * GY}px)` })

// Stage -> [column, row]. The line only runs right or down; test cases dip below
// the flow and come back. At stage 3 the camera stays while a node grows to fill the slide.
const cells: Record<number, [number, number]> = {
  1: [-1, 0], 2: [-1, 0], 3: [-1, 0], 3.5: [-1, 0], 4: [-1, 1], 5: [-1, 0], 5.5: [0, 0], 6: [1, 0], 6.25: [1, -1], 6.5: [1, 0], 7: [1, 1], 7.25: [RISK_C, 2], 7.5: [1, 1], 8.5: [1, 0], 8.75: [2, 1], 9: [2, 0],
  10: [SHARE_C, 0], 11: [SHARE_C, 1], 12: [SHARE_C, 1], 13: [PLAT_C, 1],
}

const PLATFORM = 13
const FACTORY = 12
// Leaving the app: it folds to its card and waits a beat before the camera moves.
const fromApp = ref(false)
watch(() => props.stage, (n, o) => { fromApp.value = n === 10 && o === 9 }, { flush: 'sync' })
const appOpen = computed(() => props.stage === 9 && props.clicks >= 1)
const camera = computed(() => {
  const s0 = props.stage || 1
  const [c, r] = cells[s0] ?? [0, 0]
  return `translate(${80 - c * GX}px, ${72 - r * GY}px) scale(1)`
})

// Stage at which each link draws, in world coordinates.
const links = [
  [5.5, `M${1120 - GX},235 H14`],
  [6, 'M482,235 H1360'],
  [6.25, `M${GX + 536},82 V-80`],
  [6.5, `M${GX + 800},-236 C${GX + 800},-60 ${GX + 536},-90 ${GX + 536},82`],
  [7, `M${GX + 536},388 V${GY - 24}`],
  [7.25, `M${GX + 914},${GY + 372} V${2 * GY + 175}`],
  [8.5, `M${GX + 800},${GY + 34} C${GX + 800},${GY - 130} ${GX + 536},${GY - 100} ${GX + 536},388`],
  [9, `M${GX + 1120},235 H${2 * GX + 560}`],
  [11, `M${2 * GX + 560},330 V${GY + 140}`],
] as const

const captions: Record<number, string> = {
  1: 'A flow is a graph that always runs forward',
  2: 'A flow is a sequence of tasks',
  3: 'Documents are turned into a format agents can read',
  3.5: 'A flow is a sequence of tasks',
  4: 'Flow developers can add test cases',
  5: 'The flow is tested and ready for review',
  6: 'Before a flow can be published or shared, it passes two reviews',
  6.25: 'A technical reviewer reads the whole flow and approves it',
  6.5: 'Technical review is approved',
  7: 'A compliance reviewer checks the answers and approves the risk assessment',
  7.5: 'A compliance reviewer checks the answers and approves the risk assessment',
  8.5: 'Both tracks are approved. Now the flow can become an app',
  9: 'An app is now built automatically from the published flow',
  10: 'An app can be shared with others',
  12: 'The platform is an app factory',
  11: 'An app can be called from other systems through an API, with access controlled by an API key.',
}

// S1-2: the flow
const NW = 190
const NH = 72
const curve = (ax: number, ay: number, bx: number, by: number) =>
  `M${ax},${ay} C${ax + 60},${ay} ${bx - 60},${by} ${bx},${by}`

// Six boxes that rearrange into other tasks. A hidden box tucks in behind a neighbour.
type Box = [number, number, string?]
const flows: { caption?: string, boxes: Box[], links: number[][] }[] = [
  {
    boxes: [[0, 235, 'Contract'], [300, 235, 'Read document'], [615, 125, 'Find clauses'], [615, 345, 'Look up the law'], [930, 235, 'Assess'], [615, 235]],
    links: [[0, 1], [1, 2], [1, 3], [2, 4], [3, 4]],
  },
  {
    caption: 'Answer an enquiry',
    boxes: [[0, 235, 'Enquiry'], [300, 235, 'Classify'], [615, 85, 'Look up the law'], [615, 385, 'Find precedent'], [930, 235, 'Write reply'], [615, 235, 'Search the guidance']],
    links: [[0, 1], [1, 2], [1, 5], [1, 3], [2, 4], [5, 4], [3, 4]],
  },
  {
    caption: 'A memo in two languages',
    boxes: [[0, 235, 'Memo'], [310, 235, 'Summarise'], [620, 235, 'Translate'], [620, 235], [930, 235, 'Word file'], [620, 235]],
    links: [[0, 1], [1, 2], [2, 4]],
  },
  {
    caption: 'A stack of applications',
    boxes: [[0, 125, 'Applications'], [300, 235, 'Assess each'], [615, 125, 'Score'], [615, 345, 'Reasoning'], [930, 235, 'Combined table'], [0, 345, 'Criteria']],
    links: [[0, 1], [5, 1], [1, 2], [1, 3], [2, 4], [3, 4]],
  },
]
const flowPaths = flows.map(f => f.links.map(([a, b]) =>
  curve(f.boxes[a][0] + NW, f.boxes[a][1], f.boxes[b][0], f.boxes[b][1])))

// Which boxes use AI, when they are coloured, and when the test question shows.
const aiBoxes = [1, 2, 4]
const aiOn = computed(() => (props.stage === 3.5 && props.clicks >= 1) || props.stage >= 4)
const questionOn = computed(() => (props.stage === 3.5 && props.clicks >= 2) || props.stage === 4)
const questionLine = computed(() => props.stage === 4)

// Clicks 1-3 on the task slide show the examples; every other state is the contract flow.
const variant = computed(() => (props.stage === 2 && props.clicks >= 1 && props.clicks < flows.length ? props.clicks : 0))
const slot = (i: number) => {
  const [x, y] = flows[variant.value].boxes[i]
  return { transform: `translate(${x}px, ${y - NH / 2}px)` }
}

// S3: a file becomes text
const files = [{ x: 0, t: '.pdf' }, { x: 125, t: '.docx' }]
const textLines = [320, 290, 240, 310, 190]
const regionsFound = [[542, 190, 66, 14], [542, 214, 30, 36], [578, 214, 30, 36], [542, 262, 66, 14]]

// S4: add test cases, run the flow on them
const testRows = [135, 235, 335]
const miniW = 70
const miniH = 34
const mini = [
  { x: 383, y: 235, ai: false }, { x: 478, y: 235, ai: true }, { x: 573, y: 165, ai: true },
  { x: 573, y: 305, ai: false }, { x: 668, y: 235, ai: true },
]
const miniLinks = [[0, 1], [1, 2], [1, 3], [2, 4], [3, 4]].map(([a, b]) => {
  const ax = mini[a].x + miniW
  return `M${ax},${mini[a].y} C${ax + 14},${mini[a].y} ${mini[b].x - 14},${mini[b].y} ${mini[b].x},${mini[b].y}`
})

// Shifted so the branching column sits under the thread and over the Run button (x 560).
const testMini = mini.map((n, i) => ({ ...n, x: n.x - 48, y: i === 2 ? 135 : i === 3 ? 335 : 235 }))
const testMiniLinks = [[0, 1], [1, 2], [1, 3], [2, 4], [3, 4]].map(([a, b]) => {
  const ax = testMini[a].x + miniW
  return `M${ax},${testMini[a].y} C${ax + 14},${testMini[a].y} ${testMini[b].x - 14},${testMini[b].y} ${testMini[b].x},${testMini[b].y}`
})

// S5: review checklist
const checks = ['Nodes and links', 'Notes from the submitter', 'Evaluations']
const complianceChecks = ['Compliance answers', 'Solution description', 'Risk assessment']

// S4b: submitting, one thing at a time across the clicks
const subStep = computed(() => (props.stage === 5.5 ? Math.min(props.clicks, 2) : props.stage > 5.5 ? 2 : 0))
const submitCaptions = ['First, the solution is described', 'Then the compliance questions are answered, among them GDPR art. 22 and 44–49 and AI Act art. 50', 'The flow, its description and the compliance assessment go to review']
const iconPose = computed(() => (props.stage >= 6
  ? { transform: 'translate(1416px, 235px) scale(1.217)', opacity: 1 }
  : subStep.value === 2 ? { transform: 'translate(560px, 235px) scale(1.7)', opacity: 1 } : { transform: 'translate(60px, 235px) scale(1)', opacity: 1 }))
// Streaks trailing the request as it flies; the thread itself runs along y = 0.
const speedLines = [
  { y: -66, x: 300, w: 120, t: 0.62 }, { y: -44, x: 190, w: 200, t: 0.5 }, { y: -22, x: 330, w: 130, t: 0.7 },
  { y: 22, x: 250, w: 190, t: 0.55 }, { y: 44, x: 340, w: 110, t: 0.68 }, { y: 66, x: 210, w: 170, t: 0.58 },
]
const submitLines = [800, 740, 780, 640, 700]
const docPose = computed(() => [
  { transform: 'translate(0px, 0px) scale(1)', opacity: 1 },
  { transform: 'translate(93px, 166px) scale(0.3)', opacity: 1 },
  { transform: 'translate(420px, 225px) scale(0.05)', opacity: 0 },
][subStep.value])
const complianceTopics = [
  { x: 610, t: 'Legal effect', yes: false },
  { x: 760, t: 'Personal data', yes: true },
  { x: 910, t: 'Outside the EU', yes: false },
  { x: 1060, t: 'AI content', yes: true },
]

// S5: the two review tracks
const tracks = [
  { y: 110, t: 'Technical review' },
  { y: 360, t: 'Compliance review' },
]
const complianceOk = computed(() => (props.stage === 7.5 && props.clicks >= 1) || props.stage > 7.5)
const techOk = computed(() => (props.stage === 6.25 && props.clicks >= 1) || props.stage > 6.25)
const trackDone = (i: number) => props.stage >= (i === 0 ? 6.5 : 8.5)

// S6: declarations
const questions = [
  { rowY: 82, q: 'Does the flow make decisions with legal effect?', ref: 'GDPR art. 22', yes: false },
  { rowY: 182, q: 'Does the flow process personal data?', ref: 'GDPR art. 5, 6, 13-14', yes: true },
  { rowY: 282, q: 'Is data transferred outside the EU/EEA?', ref: 'GDPR art. 44-49', yes: false },
  { rowY: 382, q: 'Does the flow generate synthetic content?', ref: 'AI Act art. 50', yes: true },
]

// S7: the risk assessment, one thing per click
const riskStep = computed(() => (props.stage === 7.25 ? Math.min(props.clicks, 1) : props.stage > 7.25 ? 1 : 0))
const riskCaptions = ['Every published flow gets a risk assessment. AI writes the first draft. It holds for 6, 12 or 24 months.', 'The compliance officer reviews, concludes and approves']
const riskSections = [
  { y: 150, t: 'General', w: 540 }, { y: 225, t: 'Data minimisation', w: 500 },
  { y: 300, t: 'Data subject rights', w: 520 }, { y: 375, t: 'Fundamental rights', w: 470 },
]
const riskActions = ['Reviews the draft', 'Writes the conclusion', 'Approves']
const riskPose = computed(() => [
  { transform: 'translate(0px, 0px) scale(1)', opacity: 1 },
  { transform: 'translate(52px, 149px) scale(0.36)', opacity: 1 },
][riskStep.value])

// S9: colleagues; the ones the owner has shared with light up
const people = Array.from({ length: 18 }, (_, i) => ({
  x: 640 + (i % 6) * 96, y: 135 + Math.floor(i / 6) * 100, shared: ![2, 4, 7, 9, 15, 16].includes(i),
}))

// Lines run along lanes between the rows and curve in, so they never cross a person.
const sharePath = (p: { x: number, y: number }) => {
  const lane = p.y - 50
  const bx = p.x - 70
  return `M320,235 C440,235 440,${lane} 560,${lane} H${bx} C${bx + 30},${lane} ${bx + 18},${p.y} ${bx + 48},${p.y}`
}

// S18: each caller in turn: request in, the run streams back as server-sent events.
const callers = [90, 235, 380].map((y, i) => ({
  y, t: ['Case system', 'Intranet', 'Agent'][i], d: `M320,235 C590,235 590,${y} 860,${y}`,
}))

// S12: the app factory. Flows scroll past the two controls and are built just before
// they get there. Every connection that lands adds one app; the app overview subdivides
// to make room: one card, two halves, four quarters, and so on up to 50.
type FabNode = [number, number, boolean?]
const fabShapes: { nodes: FabNode[], links: number[][] }[] = [
  { nodes: [[0, 0], [84, 0], [168, -26], [168, 26], [252, 0]], links: [[0, 1], [1, 2], [1, 3], [2, 4], [3, 4]] },
  { nodes: [[0, 0], [84, 0], [168, 0], [252, 0]], links: [[0, 1], [1, 2], [2, 3]] },
  { nodes: [[0, 0], [84, 0], [168, -32], [168, 0], [168, 32], [252, 0]], links: [[0, 1], [1, 2], [1, 3], [1, 4], [2, 5], [3, 5], [4, 5]] },
  { nodes: [[0, -26], [0, 26], [84, 0], [168, 0], [252, 0]], links: [[0, 2], [1, 2], [2, 3], [3, 4]] },
  { nodes: [[0, 0], [84, -26], [84, 26], [168, 0], [252, 0]], links: [[0, 1], [0, 2], [1, 3], [2, 3], [3, 4]] },
  { nodes: [[0, 0], [84, -26], [84, 26], [168, -26], [168, 26], [252, 0]], links: [[0, 1], [0, 2], [1, 3], [2, 4], [3, 5], [4, 5]] },
  { nodes: [[0, -26], [0, 26], [84, 0], [168, -26], [168, 26], [252, 0]], links: [[0, 2], [1, 2], [2, 3], [2, 4], [3, 5], [4, 5]] },
  { nodes: [[0, 0], [126, -26], [126, 26], [252, 0]], links: [[0, 1], [0, 2], [1, 3], [2, 3]] },
]
const ROW_H = 100
const fabRows = Array.from({ length: 32 }, (_, r) => {
  const shape = fabShapes[r === 0 ? 0 : (r * 3 + (r >> 2)) % fabShapes.length]
  return {
    y: 112 + r * ROW_H,
    links: shape.links,
    nodes: shape.nodes.map(([x, y], n): FabNode => [x, y, r === 0 ? [1, 2, 4].includes(n) : (r * 7 + n * 5) % 3 !== 0]),
  }
})
const fabLink = (y: number, a: FabNode, b: FabNode) => `M${a[0] + 48},${y + a[1]} C${a[0] + 66},${y + a[1]} ${b[0] - 18},${y + b[1]} ${b[0]},${y + b[1]}`
const GATE_Y = 312
const fabSlots = [212, 312, 412]
const fabIn = (y: number) => `M380,${y} C470,${y} 470,${GATE_Y} 560,${GATE_Y}`

// One clock, in ms. Each step: scroll, then connections land one after another.
const FAB_SCROLL = 1000
const FAB_STEP = 5000 // slow: this runs behind the presenter while they talk
const FAB_APPS = 50
// The first apps arrive one at a time, so the overview visibly splits into halves and quarters.
const fabConnected = (step: number) => (step < 3 ? [1] : [0, 1, 2].filter(p => (step + 1 + 2 * p) % 4 !== 0 && fabRows[step + 1 + p]))
const fabOffset = (step: number, p: number) => ((step + p * 2) % 3) * 700
const fabArrivals: number[] = []
let fabLastStep = 0
for (let step = 0; fabArrivals.length < FAB_APPS - 1; step++) {
  for (const p of fabConnected(step)) fabArrivals.push(step * FAB_STEP + FAB_SCROLL + fabOffset(step, p) + 1700)
  fabLastStep = step
}
fabArrivals.sort((a, b) => a - b)
fabArrivals.length = FAB_APPS - 1
const FAB_DONE = fabArrivals[fabArrivals.length - 1]
const fabClock = ref(0)
const fabArmed = ref(false)
const fabStep = computed(() => Math.min(Math.floor(fabClock.value / FAB_STEP), fabLastStep))
const fabLive = computed(() => (fabClock.value % FAB_STEP >= FAB_SCROLL && fabClock.value < FAB_DONE ? fabConnected(fabStep.value) : []))
const fabDelay = (p: number) => fabOffset(fabStep.value, p)
const fabShown = computed(() => 1 + fabArrivals.filter(t => t <= fabClock.value).length)
let fabWaits: ReturnType<typeof setTimeout>[] = []
let fabRun: ReturnType<typeof setInterval> | undefined
const fabStop = () => { fabWaits.forEach(clearTimeout); fabWaits = []; clearInterval(fabRun) }
watch(() => props.stage, (n, o) => {
  fabStop()
  if (n === PLATFORM && o === FACTORY) return // frozen as it is while it shrinks away
  fabClock.value = 0
  fabArmed.value = false
  if (n !== FACTORY) return
  fabWaits = [
    setTimeout(() => { fabArmed.value = true }, 250),
    setTimeout(() => {
      fabRun = setInterval(() => {
        if (fabClock.value >= FAB_DONE) clearInterval(fabRun)
        else fabClock.value += 100
      }, 100)
    }, 2300),
  ]
}, { immediate: true })
onBeforeUnmount(fabStop)

// Where a flow is relative to the three connecting slots: 0 just passed, 1-3 connecting, 4 up next.
const fabPos = (r: number) => r - fabStep.value
const fabRowOpacity = (r: number) => {
  const p = fabPos(r)
  if (p < 0 || p > 4) return 0
  return p === 0 || p === 4 ? 0.2 : 1
}

// The overview takes whichever grid gives the largest cards.
const FAB_X = 690
const FAB_Y = 78
const FAB_W = 510
const FAB_H = 468
const CARD_W = 320
const CARD_H = 220
const CARD_GAP = 30
const fabLayout = computed(() => {
  const n = fabShown.value
  let best = { s: 0, c: 1, gw: CARD_W, gh: CARD_H }
  for (let c = 1; c <= n; c++) {
    const r = Math.ceil(n / c)
    const gw = c * CARD_W + (c - 1) * CARD_GAP
    const gh = r * CARD_H + (r - 1) * CARD_GAP
    const s = Math.min(FAB_W / gw, FAB_H / gh)
    if (s > best.s + 1e-6) best = { s, c, gw, gh }
  }
  return { ...best, left: FAB_X + (FAB_W - best.gw * best.s) / 2, top: FAB_Y + (FAB_H - best.gh * best.s) / 2 }
})
const tilePose = (i: number) => {
  if (i === 0 && !fabArmed.value) return 'translate(80px, 197px) scale(1)'
  const { s, c, left, top } = fabLayout.value
  return `translate(${left + (i % c) * (CARD_W + CARD_GAP) * s}px, ${top + Math.floor(i / c) * (CARD_H + CARD_GAP) * s}px) scale(${s})`
}
const tiles = Array.from({ length: FAB_APPS }, (_, i) => ({ w: 130 + (i * 37) % 70 }))
// S13: the platform's modules, around the factory.
const FI = {
  flows: 'M4 7h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2z M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16',
  review: 'M9 11l3 3L22 4 M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11',
  risk: 'M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z',
  docs: 'M13 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z M13 2v7h7',
  apps: 'M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z M3.27 6.96 12 12.01l8.73-5.05 M12 22.08V12',
  groups: 'M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2 M9 3a4 4 0 1 1 0 8 4 4 0 0 1 0-8z M23 21v-2a4 4 0 0 0-3-3.87 M16 3.13a4 4 0 0 1 0 7.75',
  insights: 'M18 20V10 M12 20V4 M6 20v-6',
  share: 'M18 8a3 3 0 1 0 0-6 3 3 0 0 0 0 6z M6 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z M18 22a3 3 0 1 0 0-6 3 3 0 0 0 0 6z M8.59 13.51l6.83 3.98 M15.41 6.51l-6.82 3.98',
}
const platModules = [
  { c: 0, r: 0, t: 'Flows', i: FI.flows }, { c: 1, r: 0, t: 'Review process', i: FI.review }, { c: 2, r: 0, t: 'AI risk assessment', i: FI.risk },
  { c: 0, r: 1, t: 'Document library', i: FI.docs }, { c: 2, r: 1, t: 'Apps', i: FI.apps },
  { c: 0, r: 2, t: 'Roles and access', i: FI.groups }, { c: 1, r: 2, t: 'Analytics', i: FI.insights }, { c: 2, r: 2, t: 'Integrations', i: FI.share },
].map((m, i) => {
  const x = m.c * 390
  const y = m.r * 170
  return { ...m, x, y, n: i, dx: 560 - (x + 170), dy: 235 - (y + 65), far: Math.abs(m.c - 1) + Math.abs(m.r - 1) }
})
const platFold = computed(() => props.stage > PLATFORM || (props.stage === PLATFORM && props.clicks >= 1))

const CARD_GLYPH = 'M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z M3.27 6.96 12 12.01l8.73-5.05 M12 22.08V12'


</script>

<template>
  <div class="aip" :class="{ 'is-on': stage > 0 }">
    <svg viewBox="0 0 1280 720" class="aip-svg" aria-hidden="true">
      <g class="aip-cam" :class="{ 'is-factory': stage === FACTORY, 'is-platform': stage === PLATFORM }" :style="{ transform: camera, ...(fromApp ? { transitionDelay: '1.5s' } : {}) }">
        <!-- The thread between stations -->
        <path
          v-for="[n, d] in links" :key="d" :d="d" pathLength="1"
          class="link" :class="{ drawn: stage >= n, sync: n === 6 }"
        />

        <!-- 1-2: the DAG, then its tasks -->
        <g class="st" :class="{ on: stage >= 1, labelled: stage >= 2, zoom: stage === 3, back: stage === 3.5 }" :style="at(-1, 0)">
          <g v-for="(paths, f) in flowPaths" :key="f" class="flow-links" :class="{ 'v-on': f === variant }">
            <path v-for="(d, i) in paths" :key="d" :d="d" pathLength="1" class="edge vdr" :style="{ '--i': i }" />
          </g>
          <g v-for="i in 6" :key="i" class="it" :class="{ keep: i === 2 }" :style="{ '--d': (i - 1) * 2 }">
            <g class="slot" :class="{ 'v-hide': !flows[variant].boxes[i - 1][2] }" :style="slot(i - 1)">
              <rect :width="NW" :height="NH" rx="14" class="node grow" :class="{ 'is-grown': i === 2 && stage === 3, 'is-ai': aiOn && variant === 0 && aiBoxes.includes(i - 1) }" />
              <template v-for="(f, k) in flows" :key="k">
                <text v-if="f.boxes[i - 1][2]" :x="NW / 2" :y="NH / 2 + 7" class="t mid node-label" :class="{ 'v-on': k === variant, 'is-title': i === 2 && k === 0 && stage === 3, 'on-ai': aiOn && k === 0 && aiBoxes.includes(i - 1) }">{{ f.boxes[i - 1][2] }}</text>
              </template>
              <g v-if="aiBoxes.includes(i - 1)" :transform="`translate(${NW / 2} -26)`">
                <g class="ai-mark" :class="{ 'is-on': aiOn && variant === 0 }">
                  <path d="M0,-13 C1.6,-4.4 4.4,-1.6 13,0 C4.4,1.6 1.6,4.4 0,13 C-1.6,4.4 -4.4,1.6 -13,0 C-4.4,-1.6 -1.6,-4.4 0,-13 Z" />
                  <path d="M15,-15 C15.5,-12.3 16.3,-11.5 19,-11 C16.3,-10.5 15.5,-9.7 15,-7 C14.5,-9.7 13.7,-10.5 11,-11 C13.7,-11.5 14.5,-12.3 15,-15 Z" />
                </g>
              </g>
            </g>
          </g>
        </g>

        <circle :cx="GX + 536" cy="-80" r="9" class="link-end" :class="{ 'is-on': stage >= 6.25 }" />
        <circle :cx="GX + 536" :cy="GY - 24" r="9" class="link-end" :class="{ 'is-on': stage >= 7 }" />

        <!-- The question that leads down to the test cases -->
        <path :d="`M${560 - GX},546 V${GY + 62}`" pathLength="1" class="link" :class="{ drawn: questionLine }" />
        <circle :cx="560 - GX" :cy="GY + 62" r="9" class="link-end" :class="{ 'is-on': questionLine }" />
        <g class="q-box" :class="{ on: questionOn }" :style="at(-1, 0)">
          <rect x="390" y="482" width="340" height="64" rx="14" class="node" />
          <text x="560" y="521" class="t mid">How do we know it works?</text>
        </g>

        <!-- 3: documents -->
        <g class="st ocr" :class="{ on: stage === 3 }" :style="at(-1, 0)">
          <g v-for="(f, i) in files" :key="f.t" class="o-doc" :style="{ '--o': i }">
            <g :transform="`translate(${f.x} 0)`">
              <path d="M0,160 H76 L110,194 V310 H0 Z" class="page" />
              <path d="M76,160 V194 H110" class="page-fold" />
              <rect x="18" y="205" width="74" height="7" rx="3.5" class="ink" />
              <rect x="18" y="225" width="54" height="7" rx="3.5" class="ink" />
              <text x="55" y="286" class="t-sm mid mono text-fg">{{ f.t }}</text>
              <line x1="-6" x2="116" y1="165" y2="165" class="scan" :style="{ '--o': i }" />
            </g>
          </g>
          <line x1="252" y1="235" x2="479" y2="235" class="track o-fade" />
          <circle v-for="i in 3" :key="'a' + i" cx="252" cy="235" r="7" class="o-pack" :style="{ '--o': i - 1 }" />
          <g class="o-fade">
            <circle cx="575" cy="235" r="96" class="eng-base" />
            <circle cx="575" cy="235" r="96" class="eng-arc" />
            <circle cx="575" cy="235" r="96" class="eng-done" />
            <rect x="530" y="175" width="90" height="120" rx="6" class="eng-page" />
            <rect v-for="([x, y, w, h], i) in regionsFound" :key="i" :x="x" :y="y" :width="w" :height="h" rx="2" pathLength="1" class="eng-region" :style="{ '--o': i }" />
            <text x="575" y="374" class="t mid">Document intelligence</text>
            <text x="575" y="404" class="t-sm mid">OCR and layout, in the cloud</text>
          </g>
          <line x1="671" y1="235" x2="790" y2="235" class="track o-fade" />
          <circle v-for="i in 2" :key="'b' + i" cx="671" cy="235" r="7" class="o-pack late" :style="{ '--o': i - 1 }" />
          <text x="800" y="132" class="t-sm mono text-fg o-line-in" style="--o: 0">.md</text>
          <rect v-for="(w, i) in textLines" :key="w" x="800" :y="156 + i * 36" :width="w" height="11" rx="5.5" class="ink o-line" :style="{ '--o': i }" />
        </g>

        <!-- 4: test cases -->
        <g class="st tests" :class="{ on: stage >= 4, play: stage === 4 }" :style="at(-1, 1)">
          <g v-for="(y, i) in testRows" :key="y" class="t-card" :style="{ '--o': i }">
            <rect x="0" :y="y - 32" width="220" height="64" rx="14" class="node" />
            <rect x="0" :y="y - 32" width="220" height="64" rx="14" class="t-glow" :style="{ '--o': i }" />
            <text x="110" :y="y + 7" class="t mid">Testcase {{ i + 1 }}</text>
            <path :d="curve(220, y, 335, 235)" class="edge" />
          </g>
          <path v-for="d in testMiniLinks" :key="d" :d="d" class="edge" />
          <rect v-for="(n, i) in testMini" :key="i" :x="n.x" :y="n.y - miniH / 2" :width="miniW" :height="miniH" rx="8" class="m-node" :class="n.ai ? 'solid' : 'node'" :style="{ '--o': i }" />
          <g class="t-run">
            <rect x="490" y="392" width="140" height="52" rx="12" class="solid" />
            <text x="560" y="425" class="t mid on-solid">Run</text>
          </g>
          <g v-for="(y, i) in testRows" :key="y + 'r'">
            <path :d="curve(690, 235, 800, y)" pathLength="1" class="edge t-out" :style="{ '--o': i }" />
            <rect x="810" :y="y - 6" width="230" height="11" rx="5.5" class="ink t-bar" :style="{ '--o': i }" />
            <g class="t-tick" :style="{ '--o': i }">
              <circle cx="1094" :cy="y" r="24" class="mark-ok" />
              <path :d="`M1084,${y} l7,7 l14,-16`" class="tick" />
            </g>
          </g>
        </g>

        <!-- 4b: submitting for review: one element fills the slide per click -->
        <g class="st sub" :class="{ on: stage >= 5.5, play: stage === 5.5 }" :style="at(0, 0)">
          <path d="M14,235 H482" pathLength="1" class="link" :class="{ drawn: stage >= 5.5 && subStep === 2 }" />
          <g class="sub-speed" :class="{ on: stage === 5.5 && subStep === 2 }">
            <line v-for="(l, i) in speedLines" :key="i" :x1="l.x" :y1="235 + l.y" :x2="l.x + l.w" :y2="235 + l.y" class="speed" :style="{ '--i': i, '--t': `${l.t}s` }" />
          </g>
          <g class="it" style="transition-delay: 1000ms">
            <g class="sub-icon" :class="{ 'is-sent': subStep === 2, 'is-flying': stage >= 6 }" :style="iconPose">
              <g class="sub-bob" :class="{ on: stage === 5.5 && subStep === 2 }">
                <circle r="46" class="sub-disc" />
                <g transform="translate(-27 -25) scale(2.2)"><path d="M22 2 11 13 M22 2l-7 20-4-9-9-4z" class="sub-plane" /></g>
              </g>
            </g>
          </g>
          <g class="sd" :style="docPose">
            <text x="190" y="118" class="t-lg sd-title" :class="{ 'is-small': subStep > 0 }">Solution description</text>
            <rect v-for="(w, i) in submitLines" :key="i" x="190" :y="166 + i * 44" :width="w" height="13" rx="6.5" class="ink sd-line" :style="{ '--o': i }" />
          </g>
          <g v-for="(q, i) in complianceTopics" :key="q.t" class="sq" :class="{ on: stage === 5.5 && subStep === 1, yes: q.yes }" :style="{ '--o': i, '--t': `${1000 + i * 350}ms` }">
            <text :x="q.x" y="200" class="t mid">{{ q.t }}</text>
            <rect :x="q.x - 36" y="226" width="72" height="36" rx="18" class="sw-track" />
            <circle :cx="q.x - 18" cy="244" r="13" class="sw-knob" />
            <text :x="q.x" y="298" class="t-sm mid text-fg sw-word">{{ q.yes ? 'Ja' : 'Nej' }}</text>
          </g>
        </g>
        <text x="560" y="376" class="t-lg mid anm-label" :class="{ 'is-on': stage === 5.5 && subStep === 2 }">Request</text>

        <!-- 5: the two review tracks, revealed left to right once the camera has landed -->
        <g class="st" :class="{ on: stage >= 6 }" :style="at(1, 0)">
          <g v-for="(t, i) in tracks" :key="t.t">
            <path :d="curve(112, 235, 240, t.y)" pathLength="1" class="edge dr" :style="{ transitionDelay: '1400ms' }" />
            <line x1="240" :y1="t.y" x2="508" :y2="t.y" pathLength="1" class="edge dr" :style="{ transitionDelay: '1900ms' }" />
            <path :d="curve(112, 235, 240, t.y)" pathLength="1" class="fill track-done" :class="{ 'is-done': trackDone(i) }" :style="{ transitionDelay: '700ms' }" />
            <line x1="240" :y1="t.y" x2="508" :y2="t.y" pathLength="1" class="fill track-done" :class="{ 'is-done': trackDone(i) }" :style="{ transitionDelay: '1200ms' }" />
            <g class="it" :style="{ transitionDelay: '2400ms' }">
              <circle cx="536" :cy="t.y" r="28" class="mark-idle" :class="{ 'is-done': trackDone(i) }" :style="{ transitionDelay: '1750ms' }" />
              <path :d="`M524,${t.y} l9,9 l17,-19`" class="tick mark-tick" :class="{ 'is-done': trackDone(i) }" :style="{ transitionDelay: '1950ms' }" />
              <text x="536" :y="i === 0 ? t.y - 48 : t.y + 66" class="t mid halo">{{ t.t }}</text>
            </g>
            <line x1="564" :y1="t.y" x2="832" :y2="t.y" pathLength="1" class="edge dr" :style="{ transitionDelay: '2800ms' }" />
            <path :d="curve(832, t.y, 960, 235)" pathLength="1" class="edge dr" :style="{ transitionDelay: '3300ms' }" />
            <line x1="564" :y1="t.y" x2="832" :y2="t.y" pathLength="1" class="fill track-done" :class="{ 'is-done': stage >= 8.5 }" :style="{ transitionDelay: '2500ms' }" />
            <path :d="curve(832, t.y, 960, 235)" pathLength="1" class="fill track-done" :class="{ 'is-done': stage >= 8.5 }" :style="{ transitionDelay: '3000ms' }" />
          </g>
          <g class="it" style="transition-delay: 3800ms">
            <rect x="960" y="195" width="160" height="80" rx="14" class="mark-idle" :class="{ 'is-done': stage >= 8.5 }" style="transition-delay: 3500ms" />
            <text x="1040" y="230" class="t mid approved" :class="{ 'is-done': stage >= 8.5 }" style="transition-delay: 3500ms"><tspan x="1040">Approved for</tspan><tspan x="1040" dy="28">publication</tspan></text>
          </g>
          <g class="version" :class="{ 'is-done': stage >= 8.5 }">
            <rect x="975" y="298" width="130" height="44" rx="22" class="node" />
            <text x="1040" y="327" class="t-sm mid text-fg">Version 1.0</text>
          </g>
        </g>

        <!-- 5b: technical review, followed -->
        <g class="st rev" :class="{ on: stage >= 6.25, play: stage === 6.25 }" :style="at(1, -1)">
          <g class="it" style="transition-delay: 1200ms">
            <g transform="translate(-298 47) scale(0.8)">
              <path v-for="m in miniLinks" :key="m" :d="m" class="edge" />
              <rect v-for="(n, i) in mini" :key="i" :x="n.x" :y="n.y - miniH / 2" :width="miniW" :height="miniH" rx="8" class="m-node" :class="n.ai ? 'solid' : 'node'" :style="{ '--o': i }" />
            </g>
          </g>
          <line x1="360" y1="235" x2="436" y2="235" class="edge it" style="transition-delay: 1700ms" />
          <g class="it" style="transition-delay: 2000ms">
            <g transform="translate(560 235)"><circle :cx="0" :cy="-46" r="28" class="person" /><path d="M-56,52 C-56,-8 56,-8 56,52 Z" class="person" /></g>
            <text x="560" y="328" class="t-sm mid">Technical reviewer</text>
          </g>
          <g v-for="(c, i) in checks" :key="c" class="it" :style="{ transitionDelay: `${4000 + i * 1000}ms` }">
            <path :d="`M788,${155 + i * 80} l9,9 l18,-21`" class="ok-check" />
            <text x="836" :y="162 + i * 80" class="t">{{ c }}</text>
          </g>
          <g class="ok-line" :class="{ 'is-on': techOk }">
            <circle cx="800" cy="420" r="16" class="mark-ok" />
            <path d="M793,420 l5,6 l10,-12" class="tick" />
            <text x="836" y="428" class="t ok-text">Approved</text>
          </g>
        </g>

        <!-- 6: compliance review, followed. Mirrors technical review, downwards -->
        <g class="st rev" :class="{ on: stage >= 7, play: stage === 7 }" :style="at(1, 1)">
          <g class="it" style="transition-delay: 1200ms">
            <g transform="translate(-298 47) scale(0.8)">
              <path v-for="m in miniLinks" :key="m" :d="m" class="edge" />
              <rect v-for="(n, i) in mini" :key="i" :x="n.x" :y="n.y - miniH / 2" :width="miniW" :height="miniH" rx="8" class="m-node" :class="n.ai ? 'solid' : 'node'" :style="{ '--o': i }" />
            </g>
          </g>
          <line x1="360" y1="235" x2="436" y2="235" class="edge it" style="transition-delay: 1700ms" />
          <g class="it" style="transition-delay: 2000ms">
            <g transform="translate(560 235)"><circle :cx="0" :cy="-46" r="28" class="person" /><path d="M-56,52 C-56,-8 56,-8 56,52 Z" class="person" /></g>
            <text x="560" y="328" class="t-sm mid">Compliance reviewer</text>
          </g>
          <g v-for="(c, i) in complianceChecks" :key="c" class="it" :style="{ transitionDelay: `${4000 + i * 1000}ms` }">
            <path :d="`M788,${155 + i * 80} l9,9 l18,-21`" class="ok-check" :class="{ 'risk-tick': i === 2, 'is-on': stage >= 7.5 }" />
            <circle v-if="i === 2" cx="801" cy="314" r="11" pathLength="100" class="risk-spin" :class="{ 'is-off': stage >= 7.5 }" />
            <text x="836" :y="162 + i * 80" class="t">{{ c }}</text>
          </g>
          <g class="ok-line" :class="{ 'is-on': complianceOk }">
            <circle cx="800" cy="50" r="16" class="mark-ok" />
            <path d="M793,50 l5,6 l10,-12" class="tick" />
            <text x="836" y="58" class="t ok-text">Approved</text>
          </g>
        </g>

        <!-- 7: the risk assessment: AI draft, human review, validity -->
        <g class="st risk" :class="{ on: stage >= 7.25, play: stage === 7.25 }" :style="at(RISK_C, 2)">
          <g class="it" style="transition-delay: 1000ms">
            <g transform="translate(60 235)">
              <circle r="46" class="sub-disc" />
              <g transform="translate(-27 -27) scale(2.25)"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" class="sub-plane" /></g>
            </g>
          </g>
          <g class="sd" :style="riskPose">
            <text x="190" y="88" class="t-lg sd-title rk-title" :class="{ 'is-small': riskStep > 0 }">Risk assessment</text>
            <g v-for="(r, i) in riskSections" :key="r.t">
              <text x="190" :y="r.y + 8" class="t rk-label" :class="{ 'is-small': riskStep > 0 }" :style="{ '--o': i }">{{ r.t }}</text>
              <rect x="520" :y="r.y - 6" :width="r.w" height="13" rx="6.5" class="rk-line" :style="{ '--o': i }" />
            </g>
          </g>
          <g class="rp" :class="{ on: riskStep === 1 }">
            <g transform="translate(620 235)"><circle :cx="0" :cy="-46" r="28" class="person" /><path d="M-56,52 C-56,-8 56,-8 56,52 Z" class="person" /></g>
            <text x="620" y="328" class="t-sm mid">Compliance officer / legal</text>
            <g v-for="(a, i) in riskActions" :key="a" class="ra" :style="{ '--t': `${1100 + i * 800}ms` }">
              <path :d="`M848,${155 + i * 80} l9,9 l18,-21`" class="ok-check" />
              <text x="896" :y="162 + i * 80" class="t">{{ a }}</text>
            </g>
          </g>
        </g>

        <!-- 8: the app, used -->
        <g class="st" :class="{ on: stage >= 9 }" :style="at(2, 0)">
          <g class="app-fly" >
            <rect x="400" y="125" width="320" height="220" rx="20" class="app-bg under" :class="{ open: appOpen }" />
            <rect x="400" y="125" width="320" height="220" rx="20" class="app-bg" :class="{ open: appOpen }" />
            <g class="app-face" :class="{ hide: appOpen }">
              <rect x="424" y="151" width="44" height="44" rx="12" class="app-tile" />
              <g transform="translate(434 161) scale(1)"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z M3.27 6.96 12 12.01l8.73-5.05 M12 22.08V12" class="app-glyph" /></g>
              <text x="424" y="232" class="app-title">Contract check</text>
              <text x="424" y="260" class="app-desc">Checks employment contracts</text>
              <text x="424" y="282" class="app-desc">against current law</text>
              <text x="424" y="325" class="app-desc app-ver">V. 1</text>
            </g>
            <g class="app-ui" :class="{ show: appOpen, play: appOpen }">
          <text x="48" y="80" class="t-lg">Contract check</text>
          <rect x="48" y="120" width="460" height="140" rx="14" class="field" />
          <g class="a-file">
            <path d="M250,152 H286 L306,172 V228 H250 Z" class="page small" />
          </g>
          <text x="278" y="250" class="t-sm mid a-name">employment-contract.pdf</text>
          <rect x="48" y="290" width="150" height="56" rx="12" class="solid a-press" />
          <text x="123" y="325" class="t mid on-solid">Run app</text>
          <rect x="48" y="384" width="460" height="10" rx="5" class="field" />
          <rect x="48" y="384" width="460" height="10" rx="5" class="solid a-bar" />
          <text x="508" y="424" class="t-sm end a-count">5 of 5</text>
          <line x1="560" y1="50" x2="560" y2="420" class="track" />
          <text x="612" y="80" class="t-lg a-out" style="--o: 0">Assessment</text>
          <rect v-for="(w, i) in [440, 460, 380, 420, 300]" :key="i" x="612" :y="130 + i * 44" :width="w" height="12" rx="6" class="ink a-out" :style="{ '--o': i + 1 }" />
          <rect x="612" y="370" width="180" height="48" rx="12" class="node a-out" style="--o: 6" />
          <text x="702" y="401" class="t-sm mid a-out text-fg" style="--o: 6">Copy answer</text>
            </g>
          </g>
        </g>

        <!-- 9: sharing -->
        <g class="st" :class="{ on: stage >= 10 }" :style="{ ...at(SHARE_C, 0), '--w': fromApp ? '1.5s' : '0s' }">
          <g v-for="(p, i) in people" :key="i" class="it" :style="{ '--d': 2 + i * 0.3 }" :transform="`translate(${p.x} ${p.y + 3}) scale(0.3)`">
            <circle cy="-46" r="28" class="person-off" /><path d="M-56,52 C-56,-8 56,-8 56,52 Z" class="person-off" />
          </g>
          <path v-for="(p, i) in people.filter(q => q.shared)" :key="p.x + '-' + p.y" :d="sharePath(p)" pathLength="1" class="fill dr long" :style="{ '--d': 9 + i * 0.6 }" />
          <g v-for="(p, i) in people.filter(q => q.shared)" :key="i + 's'" class="it" :style="{ '--d': 23 + i * 0.6 }" :transform="`translate(${p.x} ${p.y + 3}) scale(0.3)`">
            <circle cy="-46" r="28" class="person-on" /><path d="M-56,52 C-56,-8 56,-8 56,52 Z" class="person-on" />
          </g>
        </g>

        <!-- 10: API: one app, called from several places -->
        <g class="st api" :class="{ on: stage >= 11, play: stage === 11 }" :style="at(SHARE_C, 1)">
          <g v-for="c in callers" :key="c.t">
            <path :d="c.d" pathLength="1" class="edge dr" style="transition-delay: 1300ms" />
          </g>
          <g class="it" style="transition-delay: 900ms">
            <rect x="0" y="125" width="320" height="220" rx="20" class="app-plain under" />
            <rect x="0" y="125" width="320" height="220" rx="20" class="app-plain" />
            <rect x="24" y="151" width="44" height="44" rx="12" class="app-tile api-tile" />
            <g transform="translate(34 161)"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z M3.27 6.96 12 12.01l8.73-5.05 M12 22.08V12" class="app-glyph api-glyph" /></g>
            <text x="24" y="232" class="app-title">Contract check</text>
            <text x="24" y="260" class="app-desc">Checks employment contracts</text>
            <text x="24" y="282" class="app-desc">against current law</text>
            <text x="24" y="325" class="app-desc app-ver">V. 1</text>
            <rect x="24" y="335" width="272" height="3" rx="1.5" class="api-bar" />
          </g>
          <g class="it" style="transition-delay: 2100ms">
            <text x="0" y="392" class="api-code">POST /api/v1/apps/{id}/run</text>
            <text x="0" y="420" class="api-code dim">→ text/event-stream</text>
          </g>
          <g v-for="(c, i) in callers" :key="c.t + 'n'" class="it" :style="{ transitionDelay: `${1700 + i * 200}ms` }">
            <rect x="860" :y="c.y - 36" width="260" height="72" rx="14" class="node" />
            <rect x="860" :y="c.y - 36" width="260" height="72" rx="14" class="api-lit" :style="{ '--o': i }" />
            <text x="884" :y="c.y + 7" class="t">{{ c.t }}</text>
            <text x="1098" :y="c.y + 6" class="api-code end api-status" :style="{ '--o': i }">200</text>
          </g>
          <g v-for="(c, i) in callers" :key="c.t + 'c'">
            <circle r="7" class="api-chip req" :style="{ offsetPath: `path('${c.d}')`, '--o': i }" />
            <circle v-for="k in 3" :key="k" r="5" class="api-chip res" :style="{ offsetPath: `path('${c.d}')`, '--o': i, '--k': k - 1 }" />
          </g>
        </g>

        <!-- 13: the platform: modules around the factory, folding into one mark -->
        <g class="st pl" :class="{ on: stage >= PLATFORM, fold: platFold, flown: stage > PLATFORM }" :style="at(PLAT_C, 1)">
          <g class="pl-fly"><rect x="390" y="170" width="340" height="130" rx="22" class="pl-core" /></g>
          <text x="560" y="245" class="t-lg mid pl-core-text">Your AI platform</text>
          <g v-for="m in platModules" :key="m.t" class="pl-mod" :style="{ '--n': m.n, '--far': m.far, '--dx': `${m.dx}px`, '--dy': `${m.dy}px` }">
            <rect :x="m.x" :y="m.y" width="340" height="130" rx="22" class="card" />
            <rect :x="m.x + 32" :y="m.y + 37" width="56" height="56" rx="14" class="app-tile" />
            <g :transform="`translate(${m.x + 44} ${m.y + 49}) scale(1.33)`"><path :d="m.i" class="app-glyph" /></g>
            <text :x="m.x + 112" :y="m.y + 73" class="t">{{ m.t }}</text>
          </g>
          <circle cx="560" cy="235" r="110" class="pl-ripple" />
          <circle cx="560" cy="235" r="110" class="pl-ripple late" />
          <circle cx="560" cy="235" r="136" pathLength="1" class="pl-ring" />
          <g class="pl-fly"><g class="pl-mark"><g transform="translate(560 235) scale(5.5) translate(-12 -12)"><path :d="CARD_GLYPH" class="pl-glyph" /></g></g></g>
          <text x="560" y="426" class="t-lg mid pl-title">Your AI platform</text>
        </g>

      </g>

      <!-- 12: the app factory: the app card grows, then is joined by more -->
      <g class="fab" :class="{ on: stage === FACTORY || stage === PLATFORM, out: stage === PLATFORM }">
        <g class="fab-in" style="--t: 1500ms">
          <g class="fab-list" :style="{ transform: `translateY(${-ROW_H * fabStep}px)` }">
            <g v-for="(r, ri) in fabRows" :key="r.y" class="fab-row" :style="{ opacity: fabRowOpacity(ri) }" transform="translate(80 0)">
              <path v-for="(l, li) in r.links" :key="li" :d="fabLink(r.y, r.nodes[l[0]], r.nodes[l[1]])" class="edge fab-edge" :class="{ built: fabPos(ri) <= 4 }" />
              <rect v-for="(n, ni) in r.nodes" :key="ni" :x="n[0]" :y="r.y + n[1] - 12" width="48" height="24" rx="6" class="fab-node" :class="fabPos(ri) > 4 ? 'ghost' : (n[2] ? 'solid' : 'node')" :style="{ '--n': ni }" />
            </g>
          </g>
        </g>
        <path v-for="(y, p) in fabSlots" :key="y" :d="fabIn(y)" pathLength="1" class="fab-thread fab-slot" :class="{ drawn: fabLive.includes(p) }" :style="fabLive.includes(p) ? { transitionDelay: `${fabDelay(p)}ms` } : undefined" />
        <g class="fab-in" style="--t: 1900ms">
          <line x1="560" :y1="GATE_Y" x2="640" :y2="GATE_Y" class="fab-thread" />
          <g v-for="x in [568, 628]" :key="x">
            <circle :cx="x" :cy="GATE_Y" r="20" class="mark-ok" />
            <path :d="`M${x - 9},${GATE_Y} l6,6 l12,-13`" class="tick" />
          </g>
        </g>
        <circle v-for="p in fabLive" :key="fabStep + '-' + p" r="6" class="fab-dot" :style="{ offsetPath: `path('${fabIn(fabSlots[p])} H${fabLayout.left - 6}')`, animationDelay: `${fabDelay(p) + 300}ms` }" />
        <g v-for="(c, i) in tiles" :key="i" class="fab-cell" :style="{ transform: tilePose(i) }">
          <g class="fab-tile" :class="{ first: i === 0, shown: i < fabShown }">
            <rect width="320" height="220" rx="20" class="app-plain under" />
            <rect width="320" height="220" rx="20" class="app-plain" />
            <rect x="24" y="26" width="44" height="44" rx="12" class="app-tile" />
            <g transform="translate(34 36)"><path :d="CARD_GLYPH" class="app-glyph" /></g>
            <template v-if="i === 0">
              <text x="24" y="107" class="app-title">Contract check</text>
              <text x="24" y="135" class="app-desc">Checks employment contracts</text>
              <text x="24" y="157" class="app-desc">against current law</text>
              <text x="24" y="200" class="app-desc app-ver">V. 1</text>
            </template>
            <template v-else>
              <rect x="24" y="90" :width="c.w" height="18" rx="9" class="fab-bar strong" />
              <rect x="24" y="124" width="250" height="11" rx="5.5" class="fab-bar" />
              <rect x="24" y="146" :width="c.w + 30" height="11" rx="5.5" class="fab-bar" />
            </template>
          </g>
        </g>
      </g>
    </svg>

    <div class="aip-captions" :class="{ plain: stage === 3 }">
      <div v-for="(c, n) in captions" :key="n" class="aip-caption" :class="{ 'is-on': Number(n) === stage && !(stage === 2 && variant > 0) && !(stage === 3.5 && clicks >= 1) && !(stage === 9 && clicks >= 1) && !(stage === 14 && clicks >= 1) }" :style="Number(n) === 10 && fromApp ? { transitionDelay: '2.2s' } : undefined">{{ c }}</div>
      <div class="aip-caption" :class="{ 'is-on': stage === 14 && clicks >= 1 }">Contracts are not stored, and no language model is trained on them</div>
      <div class="aip-caption" :class="{ 'is-on': stage === 9 && clicks >= 1 }">The user sees a simple, interactive interface</div>
      <div v-for="(c, i) in submitCaptions" :key="c" class="aip-caption" :class="{ 'is-on': stage === 5.5 && subStep === i }">{{ c }}</div>
      <div v-for="(c, i) in riskCaptions" :key="c" class="aip-caption" :class="{ 'is-on': stage === 7.25 && riskStep === i }">{{ c }}</div>
      <div v-for="(f, k) in flows.filter(q => q.caption)" :key="k" class="aip-caption" :class="{ 'is-on': stage === 2 && variant === k + 1 }">{{ f.caption }}</div>
    </div>
  </div>
</template>

<style scoped>
.aip { position: absolute; inset: 0; z-index: 5; pointer-events: none; opacity: 0; transition: opacity 0.5s ease; font-family: var(--font-body); --amber: #f59e0b; }
.aip.is-on { opacity: 1; }
.aip-svg { position: absolute; inset: 0; width: 100%; height: 100%; overflow: hidden; }
.aip-cam { transition: transform 1.15s cubic-bezier(0.65, 0, 0.35, 1), opacity 0.4s ease; }
.aip-cam.is-factory { opacity: 0; transition: opacity 0.2s ease; }
/* The camera travels unseen, so only the platform is in view when it fades in. */
.aip-cam.is-platform { transition: transform 1.15s cubic-bezier(0.65, 0, 0.35, 1), opacity 0.35s ease 1.15s; }

/* Reveal: everything is a transition, so moving backwards just rewinds. */
.st { opacity: 0; transition: opacity 0.5s ease 0.35s, transform 1.15s cubic-bezier(0.65, 0, 0.35, 1); }
.st.on { opacity: 1; }
.it { opacity: 0; transition: opacity 0.5s ease calc(var(--w, 0s) + 0.75s + var(--d, 0) * 0.09s); }
.on .it { opacity: 1; }
.dr { stroke-dasharray: 1; stroke-dashoffset: 1; transition: stroke-dashoffset 0.6s ease calc(var(--w, 0s) + 0.75s + var(--d, 0) * 0.09s); }
.on .dr { stroke-dashoffset: 0; }
.dr.long { transition-duration: 1.4s; }
.fill.dr { stroke-linecap: butt; }

/* Zooming into a node: the flow dissolves as the camera goes through it. */
.zoom .it:not(.keep), .zoom .dr { opacity: 0; transition: opacity 0.25s ease; }
.grow { transition: transform 1.7s cubic-bezier(0.65, 0, 0.35, 1), fill 0.5s ease calc(var(--d) * 0.06s); }
/* Oversized so its rounded corners stay off the slide. Node origin is (300,199). */
.grow.is-grown { transform: translate(-600px, -499px) scale(9.053, 16.667); transition: transform 0.95s cubic-bezier(0.65, 0, 0.35, 1); }
.node-label { transition: opacity 0.25s ease, transform 0.95s cubic-bezier(0.65, 0, 0.35, 1); }
.labelled .node-label.is-title { transform: translate(-317px, -258px); transition: opacity 0.4s ease, transform 0.95s cubic-bezier(0.65, 0, 0.35, 1); }
.ocr:not(.on) { transition: opacity 0.45s ease; }
/* Coming back out of a node: the rest of the flow waits for it to fold up. */
.back .it:not(.keep) { transition: opacity 0.5s ease 1.2s; }
.node.is-ai { fill: var(--accent); }
.node-label.on-ai.v-on { fill: var(--bg); font-weight: 500; }
.ai-mark { fill: var(--accent); opacity: 0; transform: scale(0.3); transform-box: fill-box; transform-origin: center; transition: opacity 0.3s ease, transform 0.3s ease; }
.ai-mark.is-on { opacity: 1; transform: none; transition: opacity 0.4s ease calc(var(--d) * 0.06s + 0.15s), transform 0.5s cubic-bezier(0.34, 1.56, 0.64, 1) calc(var(--d) * 0.06s + 0.15s); }
.q-box { opacity: 0; transition: opacity 0.45s ease; }
.q-box.on { opacity: 1; }

/* The thread */
.link { fill: none; stroke: var(--accent); stroke-width: 2.5; stroke-dasharray: 1; stroke-dashoffset: 1; transition: stroke-dashoffset 1s ease, opacity 0.4s ease; }
.link.drawn { stroke-dashoffset: 0; }
.link.sync { transition: stroke-dashoffset 1.15s cubic-bezier(0.65, 0, 0.35, 1); }

/* Text */
text { fill: var(--fg); font-family: var(--font-body); text-rendering: geometricPrecision; }
.t { font-size: 22px; }
.t-lg { font-size: 30px; font-weight: 300; }
.t-sm { font-size: 18px; fill: var(--subtitle); }
.text-fg { fill: var(--fg); }
.mid { text-anchor: middle; }
.end { text-anchor: end; }
.on-solid { fill: var(--bg); font-weight: 500; }
.mono, .code { font-family: var(--font-mono); }
.code { font-size: 20px; }
.code-verb { fill: var(--accent); }
.statement { font-size: 62px; font-weight: 300; letter-spacing: -0.015em; }
.accent { fill: var(--accent); font-weight: 500; }

/* Shapes */
.edge { fill: none; stroke: var(--muted); stroke-width: 2; }
.edge.amber { stroke: var(--amber); }
.edge.teal { stroke: var(--accent); }
.fill { fill: none; stroke: var(--accent); stroke-width: 3; stroke-linecap: round; }
.fill.bad { stroke: var(--danger); }
.fill.thick { stroke-width: 4; }
.track { stroke: var(--rule); stroke-width: 2; }
.track.thin { stroke-width: 1; }
.track-path { fill: none; stroke: var(--rule); stroke-width: 2; }
.node { fill: var(--surface-strong); --m-fill: var(--surface-strong); }
.card { fill: var(--surface); }
.field { fill: var(--surface-strong); }
.solid { fill: var(--accent); --m-fill: var(--accent); }
.solid-ok { fill: var(--subtitle); }
.solid-amber { fill: var(--amber); }
.page { fill: var(--surface-strong); }
.page.small { fill: var(--fg); }
.page-fold { fill: none; stroke: var(--muted); stroke-width: 1.5; }
.ink { fill: var(--muted); opacity: 0.55; }
.mark-ok { fill: var(--accent); }
.mark-bad { fill: var(--danger); }
.tick { fill: none; stroke: var(--bg); stroke-width: 3.5; stroke-linecap: round; stroke-linejoin: round; }
.tick.big { stroke: var(--fg); stroke-width: 6; }
.stamp { stroke: var(--bg); }
.dot { fill: var(--accent); }
.dot-amber { fill: var(--amber); }
.person { fill: var(--subtitle); }
.person-on { fill: var(--accent); }
.person-off { fill: var(--surface-strong); }
.net { fill: var(--surface); }
.gate.thick { stroke-width: 5; }
.gate { stroke: var(--fg); stroke-width: 3; stroke-linecap: round; }
.eu { fill: none; stroke: var(--muted); stroke-width: 2; stroke-dasharray: 5 8; }
.eu.ok { stroke: var(--accent); }
.closing { font-size: 56px; font-weight: 300; letter-spacing: -0.015em; }
.docintel-sub { font-size: 104px; fill: var(--subtitle); }

/* DAG: boxes are blank until they become tasks */
.node-label { opacity: 0; }
.labelled .node-label.v-on { opacity: 1; transition: opacity 0.4s ease 0.5s, transform 1.7s cubic-bezier(0.65, 0, 0.35, 1), fill 0.5s ease calc(var(--d) * 0.06s); }

/* Boxes glide to their new places; the old links retract and the new ones draw. */
.slot { transition: transform 0.85s cubic-bezier(0.65, 0, 0.35, 1), opacity 0.4s ease; }
.slot.v-hide { opacity: 0; }
.vdr { stroke-dasharray: 1; stroke-dashoffset: 1; transition: stroke-dashoffset 0.28s ease, opacity 0.4s ease 0.65s; }
.on .v-on .vdr { stroke-dashoffset: 0; transition: stroke-dashoffset 0.55s ease calc(0.75s + var(--i) * 0.07s), opacity 0.4s ease 0.65s; }


/* Documents: the scan line */
.scan { stroke: var(--accent); stroke-width: 3; opacity: 0; }
.ocr.on .scan { animation: scan 0.75s ease-in-out calc(2s + var(--o) * 0.7s) 1 forwards; }
@keyframes scan { 0% { opacity: 1; transform: translateY(0); } 90% { opacity: 1; } 100% { opacity: 0; transform: translateY(140px); } }

/* Files arrive, the service reads them, the text is written out. */
.ocr.on .o-doc { animation: o-slide 0.8s cubic-bezier(0.2, 0.8, 0.2, 1) calc(0.8s + var(--o) * 0.3s) both; }
@keyframes o-slide { from { opacity: 0; transform: translateX(-240px); } to { opacity: 1; transform: none; } }
.ocr.on .o-fade { animation: a-in 0.5s ease 1.1s both; }
.o-pack { fill: var(--accent); opacity: 0; }
.ocr.on .o-pack { animation: o-go 0.7s ease-in calc(2.4s + var(--o) * 0.5s) 1 forwards; }
.ocr.on .o-pack.late { animation: o-out 0.45s ease-in calc(4.4s + var(--o) * 0.3s) 1 forwards; }
@keyframes o-go { 0% { opacity: 1; transform: none; } 92% { opacity: 1; } 100% { opacity: 0; transform: translateX(227px); } }
@keyframes o-out { 0% { opacity: 1; transform: none; } 92% { opacity: 1; } 100% { opacity: 0; transform: translateX(119px); } }
.eng-base { fill: none; stroke: var(--muted); stroke-width: 2; opacity: 0.5; }
.eng-arc { fill: none; stroke: var(--accent); stroke-width: 5; stroke-linecap: round; stroke-dasharray: 150 500; opacity: 0; transform-box: fill-box; transform-origin: center; }
.ocr.on .eng-arc { animation: eng-spin 2.4s linear 2.2s 1 both; }
@keyframes eng-spin { 0% { opacity: 0; transform: rotate(0); } 6% { opacity: 1; } 94% { opacity: 1; } 100% { opacity: 0; transform: rotate(720deg); } }
.eng-done { fill: none; stroke: var(--accent); stroke-width: 3; }
.ocr.on .eng-done { animation: a-in 0.4s ease 4.5s both; }
.eng-page { fill: var(--surface-strong); }
.eng-region { fill: none; stroke: var(--accent); stroke-width: 2; stroke-dasharray: 1; }
.ocr.on .eng-region { animation: eng-draw 0.4s ease calc(2.7s + var(--o) * 0.38s) both; }
@keyframes eng-draw { from { stroke-dashoffset: 1; } to { stroke-dashoffset: 0; } }
.ocr.on .o-line { animation: o-write 0.4s ease-out calc(4.7s + var(--o) * 0.2s) both; transform-box: fill-box; transform-origin: left; }
@keyframes o-write { from { opacity: 0; transform: scaleX(0); } to { transform: none; } }
.ocr.on .o-line-in { animation: a-in 0.4s ease 4.5s both; }

/* Test cases: added one by one, then the flow runs on each. */
.t-run { transform-box: fill-box; transform-origin: center; }
.tests.play .t-card { animation: t-add 0.45s cubic-bezier(0.2, 0.8, 0.2, 1) calc(1.4s + var(--o) * 0.55s) both; }
@keyframes t-add { from { opacity: 0; transform: translateY(20px); } to { opacity: 1; transform: none; } }
.tests.play .t-run { animation: a-press 0.35s ease 3s both; }
.tests.play .m-node { animation: m-flash 1s linear calc(3.4s + var(--o) * 0.12s) 3; }
@keyframes m-flash { 12% { fill: var(--fg); } 40% { fill: var(--m-fill); } }
.t-glow { fill: var(--accent); opacity: 0; }
.tests.play .t-glow { animation: t-glow 1s ease calc(3.4s + var(--o) * 1s) 1; }
@keyframes t-glow { 0%, 100% { opacity: 0; } 25%, 75% { opacity: 0.4; } }
.t-out { stroke-dasharray: 1; }
.tests.play .t-out { animation: eng-draw 0.35s ease calc(3.7s + var(--o) * 1s) both; }
.tests.play .t-bar { animation: o-write 0.35s ease-out calc(4.05s + var(--o) * 1s) both; transform-box: fill-box; transform-origin: left; }
.tests.play .t-tick { animation: a-in 0.3s ease calc(4.25s + var(--o) * 1s) both; }

/* Review tracks: idle until the thread has been followed. */
.mark-idle { fill: var(--surface-strong); transition: fill 0.5s ease 0.9s; }
.mark-idle.is-done { fill: var(--accent); }
.mark-tick { opacity: 0; transition: opacity 0.4s ease 1.1s; }
.mark-tick.is-done { opacity: 1; }
.track-done { stroke-dasharray: 1; stroke-dashoffset: 1; opacity: 0; transition: stroke-dashoffset 0.6s ease 0.7s, opacity 0.01s linear 0.7s; }
.track-done.is-done { stroke-dashoffset: 0; opacity: 1; }
.approved { transition: fill 0.5s ease 0.9s; }
.approved.is-done { fill: var(--bg); font-weight: 500; }
.rev.play .m-node { animation: m-flash 1.1s linear calc(2.6s + var(--o) * 0.16s) 1; }

.ok-text { font-weight: 500; }
.ok-check { fill: none; stroke: var(--accent); stroke-width: 4.5; stroke-linecap: round; stroke-linejoin: round; }
.risk-spin { fill: none; stroke: color-mix(in srgb, var(--amber) 70%, var(--surface-strong)); stroke-width: 3; stroke-linecap: round; stroke-dasharray: 28 72; transform-box: fill-box; transform-origin: center; animation: risk-spin 1.4s linear infinite; transition: opacity 0.3s ease 0.8s; }
.risk-spin.is-off { opacity: 0; }
@keyframes risk-spin { to { transform: rotate(360deg); } }
.risk-tick { opacity: 0; transition: opacity 0.4s ease 1.2s; }
.risk-tick.is-on { opacity: 1; }
.ok-line { opacity: 0; transition: opacity 0.45s ease; }
.ok-line.is-on { opacity: 1; }
.link-end { fill: var(--accent); opacity: 0; transition: opacity 0.3s ease 0.9s; }
.link-end.is-on { opacity: 1; }
.version { opacity: 0; transition: opacity 0.5s ease 4s; }
.version.is-done { opacity: 1; }

/* Submitting: one icon throughout; each click gives the slide to one thing. */
.sub-icon { transition: transform 0.8s cubic-bezier(0.65, 0, 0.35, 1), opacity 0.3s ease 1s; }
.sub-icon.is-flying { transition: transform 1.15s cubic-bezier(0.65, 0, 0.35, 1); }
.sub-disc { fill: var(--surface-strong); transition: fill 0.4s ease; }
.sub-icon.is-sent .sub-disc { fill: var(--accent); }
.sub-plane { fill: none; stroke: var(--fg); stroke-width: 1.6; stroke-linecap: round; stroke-linejoin: round; transition: stroke 0.4s ease; }
.sub-icon.is-sent .sub-plane { stroke: var(--bg); }
.sub-speed { opacity: 0; transition: opacity 0.2s ease; }
.sub-speed.on { opacity: 1; transition: opacity 0.4s ease 0.7s; }
.speed { stroke: var(--subtitle); stroke-width: 3; stroke-linecap: round; opacity: 0; }
.sub-speed.on .speed { animation: speed var(--t) linear calc(0.7s + var(--i) * 0.09s) infinite; }
@keyframes speed { 0% { opacity: 0; transform: translateX(70px); } 25% { opacity: 0.75; } 70% { opacity: 0.5; } 100% { opacity: 0; transform: translateX(-170px); } }
.sub-bob { transform-box: fill-box; transform-origin: center; }
.sub-bob.on { animation: sub-bob 0.42s ease-in-out 0.75s infinite alternate; }
@keyframes sub-bob { from { transform: translate(-3px, 2px) rotate(-2deg); } to { transform: translate(4px, -3px) rotate(2deg); } }
.sd { transition: transform 0.8s cubic-bezier(0.65, 0, 0.35, 1), opacity 0.4s ease; }
.sub.play .sd-line { animation: o-write 0.4s ease-out calc(1.6s + var(--o) * 0.2s) both; transform-box: fill-box; transform-origin: left; }
.sub.play .sd-title { animation: a-in 0.4s ease 1.2s both; }
.sd-title { transition: opacity 0.3s ease; }
.sd-title.is-small { opacity: 0; animation: none !important; }
.sq { opacity: 0; transition: opacity 0.25s ease; }
.sq.on { opacity: 1; transition: opacity 0.4s ease 0.4s; }
.sw-track { fill: var(--surface-strong); transition: fill 0.3s ease; }
.sq.on.yes .sw-track { fill: color-mix(in srgb, var(--amber) 70%, var(--surface-strong)); transition-delay: var(--t); }
.sw-knob { fill: var(--fg); transition: transform 0.3s ease; }
.sq.on.yes .sw-knob { transform: translateX(36px); transition-delay: var(--t); }
.sw-word { opacity: 0; transition: opacity 0.3s ease; }
.sq.on .sw-word { opacity: 1; transition-delay: var(--t); }
.anm-label { opacity: 0; transition: opacity 0.3s ease; }
.anm-label.is-on { opacity: 1; transition-delay: 0.7s; }

/* Risk assessment */
.rk-line { fill: var(--accent); }
.risk.play .rk-line { animation: o-write 0.45s ease-out calc(1.7s + var(--o) * 0.55s) both; transform-box: fill-box; transform-origin: left; }
.risk.play .rk-label:not(.is-small) { animation: a-in 0.35s ease calc(1.4s + var(--o) * 0.55s) both; }
.risk.play .rk-title:not(.is-small) { animation: a-in 0.4s ease 1.1s both; }
.rk-label.is-small { opacity: 0; transition: opacity 0.3s ease; }
.rp { opacity: 0; transition: opacity 0.25s ease; }
.rp.on { opacity: 1; transition: opacity 0.4s ease 0.5s; }
.ra { opacity: 0; transition: opacity 0.2s ease; }
.rp.on .ra { opacity: 1; transition: opacity 0.35s ease var(--t); }

/* API: calls travel in along the lines. */
.api-code { font-family: var(--font-mono); font-size: 15px; fill: var(--fg); }
.api-code.dim { fill: var(--subtitle); }
.app-plain { fill: var(--surface); }
.app-plain.under { fill: var(--bg); }
.api-chip { opacity: 0; offset-rotate: 0deg; }
.api-chip.req { fill: var(--accent); }
.api-chip.res { fill: var(--fg); }
.api.play .api-chip.req { animation: api-req 11.4s linear calc(2.8s + var(--o) * 3.8s) infinite; }
.api.play .api-chip.res { animation: api-res 11.4s linear calc(3.75s + var(--o) * 3.8s + var(--k) * 0.42s) infinite; }
@keyframes api-req { 0% { offset-distance: 100%; opacity: 0; } 0.8% { opacity: 1; } 7% { opacity: 1; } 7.9%, 100% { offset-distance: 0%; opacity: 0; } }
@keyframes api-res { 0% { offset-distance: 0%; opacity: 0; } 0.8% { opacity: 1; } 6.8% { opacity: 1; } 7.5%, 100% { offset-distance: 100%; opacity: 0; } }
.api-lit { fill: var(--accent); opacity: 0; }
.api.play .api-lit { animation: api-lit 11.4s linear calc(2.8s + var(--o) * 3.8s) infinite; }
@keyframes api-lit { 0% { opacity: 0; } 2%, 30% { opacity: 0.32; } 33%, 100% { opacity: 0; } }
.api-status { opacity: 0; fill: var(--fg); font-weight: 600; }
.api.play .api-status { animation: api-status 11.4s linear calc(2.8s + var(--o) * 3.8s) infinite; }
@keyframes api-status { 0%, 25% { opacity: 0; } 26.5%, 31% { opacity: 1; } 33%, 100% { opacity: 0; } }
.api-tile { --tile: color-mix(in srgb, var(--accent) 22%, var(--surface)); }
.api.play .api-tile { animation: api-wake 3.8s linear 2.8s infinite; }
@keyframes api-wake { 0%, 22% { fill: var(--tile); } 26%, 72% { fill: var(--accent); } 80%, 100% { fill: var(--tile); } }
.api.play .api-glyph { animation: api-glyph 3.8s linear 2.8s infinite; }
@keyframes api-glyph { 0%, 22% { stroke: var(--accent); } 26%, 72% { stroke: var(--bg); } 80%, 100% { stroke: var(--accent); } }
.api-bar { fill: var(--accent); opacity: 0; transform-box: fill-box; transform-origin: left; }
.api.play .api-bar { animation: api-bar 3.8s linear 2.8s infinite; }
@keyframes api-bar { 0%, 24% { opacity: 1; transform: scaleX(0); } 72% { opacity: 1; transform: scaleX(1); } 80%, 100% { opacity: 0; transform: scaleX(1); } }

/* The app factory. The first tile takes over from the shrinking card, the rest follow. */
.fab { opacity: 0; transition: opacity 0.3s ease, transform 1.15s cubic-bezier(0.65, 0, 0.35, 1); pointer-events: none; }
.fab.on { opacity: 1; transition: opacity 0.2s ease, transform 1.15s cubic-bezier(0.65, 0, 0.35, 1); }
/* Zooming out: the factory shrinks away towards the middle of the platform. */
.fab.out { opacity: 0; transform: translate(465.3px, 221.8px) scale(0.273); transition: opacity 1s ease, transform 1.15s cubic-bezier(0.65, 0, 0.35, 1); }
.fab-in { opacity: 0; transition: opacity 0.2s ease; }
.fab.on .fab-in { opacity: 1; transition: opacity 0.5s ease var(--t); }
.fab-list { transition: transform 0.95s cubic-bezier(0.65, 0, 0.35, 1); }
.fab-row { transition: opacity 0.95s ease; }
.fab-node { transition: fill 0.5s ease calc(var(--n) * 0.38s); }
.fab-node.ghost { fill: var(--surface); }
.fab-edge { opacity: 0.25; transition: opacity 0.6s ease 1.2s; }
.fab-edge.built { opacity: 1; }
.fab-cell { transition: transform 1.6s cubic-bezier(0.65, 0, 0.35, 1); }
.fab-tile { opacity: 0; transition: opacity 0.3s ease; }
.fab-tile.first, .fab.on .fab-tile.shown { opacity: 1; }
.fab.on .fab-tile.shown:not(.first) { transition: opacity 0.6s ease 0.5s; }
.fab-slot { stroke-dasharray: 1; stroke-dashoffset: 1; transition: stroke-dashoffset 0.25s ease; }
.fab-slot.drawn { stroke-dashoffset: 0; transition: stroke-dashoffset 0.45s ease; }
.fab-thread { fill: none; stroke: var(--accent); stroke-width: 2; }
.fab-bar { fill: var(--muted); opacity: 0.55; }
.fab-bar.strong { fill: var(--fg); opacity: 0.8; }
.fab-dot { fill: var(--accent); opacity: 0; offset-rotate: 0deg; }
.fab.on .fab-dot { animation: fab-dot 1.4s linear both; }
@keyframes fab-dot { 0% { offset-distance: 0%; opacity: 0; } 8%, 92% { opacity: 1; } 100% { offset-distance: 100%; opacity: 0; } }

/* The platform: modules arrive, then everything folds into the mark. */
.pl-core { x: 390px; y: 170px; width: 340px; height: 130px; rx: 22px; fill: transparent; transition: x 0.9s cubic-bezier(0.65, 0, 0.35, 1) 0.45s, y 0.9s cubic-bezier(0.65, 0, 0.35, 1) 0.45s, width 0.9s cubic-bezier(0.65, 0, 0.35, 1) 0.45s, height 0.9s cubic-bezier(0.65, 0, 0.35, 1) 0.45s, rx 0.9s ease 0.45s, fill 0.5s ease 0.8s; }
.pl.fold .pl-core { x: 450px; y: 125px; width: 220px; height: 220px; rx: 110px; fill: var(--accent); }
.end-zoom { transform: translate(-280px, 45px) scale(0.8); transform-origin: 560px 235px; }
.net-zoom { transform: scale(1.4); transform-origin: 560px 235px; transition: transform 1.15s cubic-bezier(0.65, 0, 0.35, 1); }
.on > .net-zoom { transform: none; }
.pl-core-text { fill: var(--accent); font-weight: 700; transition: opacity 0.25s ease; }
.pl.fold .pl-core-text { opacity: 0; }
/* Zooming out: the icon shrinks where it is, and the network arrives around it. */
.pl-fly { transform-origin: 560px 235px; transition: transform 1.15s cubic-bezier(0.65, 0, 0.35, 1); }
.pl.flown .pl-fly { transform: scale(0.436); }
.pl.fold.flown .pl-ring, .pl.fold.flown .pl-title { opacity: 0; transition: opacity 0.3s ease; }
.pl-mod { opacity: 0; transform-box: fill-box; transform-origin: center; transition: opacity 0.2s ease; }
.pl.on .pl-mod { opacity: 1; transition: opacity 0.45s ease calc(1.3s + var(--n) * 0.09s); }
.pl.fold .pl-mod { opacity: 0; transform: translate(var(--dx), var(--dy)) scale(0.15); transition: transform 0.8s cubic-bezier(0.65, 0, 0.35, 1) calc(var(--far) * 0.08s), opacity 0.35s ease calc(0.5s + var(--far) * 0.08s); }
.pl-ripple { fill: none; stroke: var(--accent); stroke-width: 2; opacity: 0; transform-box: fill-box; transform-origin: center; }
.pl.fold.on .pl-ripple { animation: pl-ripple 1.7s ease-out 1.25s 1 forwards; }
.pl.fold.on .pl-ripple.late { animation-delay: 1.65s; }
@keyframes pl-ripple { 0% { opacity: 0.55; transform: scale(1); } 100% { opacity: 0; transform: scale(1.9); } }
.pl-ring { fill: none; stroke: var(--accent); stroke-width: 2.5; stroke-dasharray: 1; stroke-dashoffset: 1; opacity: 0.6; transform-box: fill-box; transform-origin: center; transform: rotate(-90deg); transition: stroke-dashoffset 0.3s ease; }
.pl.fold .pl-ring { stroke-dashoffset: 0; transition: stroke-dashoffset 1.2s cubic-bezier(0.65, 0, 0.35, 1) 1.15s; }
.pl-mark { fill: var(--fg); opacity: 0; transform-box: fill-box; transform-origin: center; transform: scale(0.6); transition: opacity 0.2s ease, transform 0.2s ease; }
.pl.fold .pl-mark { opacity: 1; transform: none; transition: opacity 0.5s ease 1.2s, transform 0.75s cubic-bezier(0.34, 1.56, 0.64, 1) 1.2s; }
.pl-glyph { fill: none; stroke: var(--fg); stroke-width: 1.6; stroke-linecap: round; stroke-linejoin: round; }
.pl-title { font-weight: 700; opacity: 0; transition: opacity 0.2s ease; }
.pl.fold .pl-title { opacity: 1; transition: opacity 0.6s ease 1.7s; }

/* The app card opens into the interface and folds back up. */
.app-bg { x: 400px; y: 125px; width: 320px; height: 220px; rx: 20px; fill: var(--surface); transition: x 0.8s cubic-bezier(0.65, 0, 0.35, 1), y 0.8s cubic-bezier(0.65, 0, 0.35, 1), width 0.8s cubic-bezier(0.65, 0, 0.35, 1), height 0.8s cubic-bezier(0.65, 0, 0.35, 1), rx 0.8s ease; }
/* --surface is translucent; this keeps the thread from showing through the card. */
.app-bg.under { fill: var(--bg); }
.app-bg.open { x: 0px; y: 15px; width: 1120px; height: 440px; rx: 22px; }
.app-face { opacity: 1; transition: opacity 0.35s ease 0.5s; }
.app-face.hide { opacity: 0; transition: opacity 0.2s ease; }
.app-ui { opacity: 0; transition: opacity 0.2s ease; }
.app-ui.show { opacity: 1; transition: opacity 0.4s ease 0.55s; }
.app-tile { fill: color-mix(in srgb, var(--accent) 22%, var(--surface)); }
.app-glyph { fill: none; stroke: var(--accent); stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; }
.app-title { font-size: 22px; font-weight: 600; }
.app-desc { font-size: 16px; fill: var(--subtitle); }
.app-ver { font-weight: 600; }

/* The app plays through while it is the current stage */
.play .a-file { animation: a-drop 0.7s cubic-bezier(0.2, 0.8, 0.2, 1) 1.1s both; }
.play .a-name { animation: a-in 0.4s ease 1.7s both; }
.play .a-press { animation: a-press 0.35s ease 2.3s both; transform-box: fill-box; transform-origin: center; }
.play .a-bar { animation: a-grow 2s linear 2.7s both; transform-box: fill-box; transform-origin: left; }
.play .a-count { animation: a-in 0.3s ease 4.6s both; }
.play .a-out { animation: a-in 0.45s ease calc(4.8s + var(--o) * 0.18s) both; }
@keyframes a-drop { from { opacity: 0; transform: translateY(-70px); } to { opacity: 1; transform: none; } }
@keyframes a-in { from { opacity: 0; } to { opacity: 1; } }
@keyframes a-press { 0%, 100% { transform: none; } 50% { transform: scale(0.93); } }
@keyframes a-grow { from { transform: scaleX(0); } to { transform: scaleX(1); } }

/* API: the call, then the answer in order */
.packet { fill: var(--accent); opacity: 0; }
.play .packet { animation: packet 0.9s ease-in 1.3s 2 both; }
@keyframes packet { 0% { opacity: 1; transform: translateX(-200px); } 90% { opacity: 1; } 100% { opacity: 0; transform: none; } }
.a-event { opacity: 0; transition: opacity 0.4s ease calc(1.8s + var(--o) * 0.45s); }
.on .a-event { opacity: 1; }

/* Gates: a dot walks through them */
.runner { fill: var(--accent); opacity: 0; }
.on .runner { opacity: 1; transform: translateX(1104px); transition: opacity 0.3s ease 1s, transform 2.4s cubic-bezier(0.45, 0, 0.55, 1) 1.2s; }


/* Captions */
.aip-captions { position: absolute; left: 80px; right: 80px; top: 570px; display: grid; }
.halo { paint-order: stroke; stroke: var(--bg); stroke-width: 22px; stroke-linejoin: round; }
/* The thread disappears behind captions: they carry the slide's own background. */
.aip-captions:not(.plain) .aip-caption { background: var(--bg); box-shadow: 0 0 14px 12px var(--bg); }
.aip-caption { justify-self: start; grid-area: 1 / 1; font-size: 1.35rem; color: var(--fg); opacity: 0; transform: translateY(6px); transition: opacity 0.45s ease, transform 0.45s ease; }
.aip-caption.is-on { opacity: 1; transform: none; transition-delay: 0.75s; }

.on.back .v-on .vdr { transition: stroke-dashoffset 0.28s ease, opacity 0.5s ease 1.25s; }
.on .zoom .vdr, .zoom .vdr, .on.zoom .v-on .vdr { opacity: 0; transition: opacity 0.25s ease; }

@media (prefers-reduced-motion: reduce) {
  .aip-cam, .st, .it, .dr, .vdr, .slot, .link, .aip-caption, .a-event, .runner { transition: none; }
  .play *, .ocr *, .tests *, .rev *, .sub *, .risk * { animation: none !important; }
}
</style>
