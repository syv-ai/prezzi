<script setup lang="ts">
import { computed } from 'vue'
const props = defineProps<{ kind: 'bar' | 'scatter' | 'probability' | 'whisker'; variant?: 'vertical' | 'horizontal' | 'grouped'; data?: any[]; series?: any[]; xBounds?: number[]; yBounds?: number[]; xLabel?: string; yLabel?: string; uncertaintyLabel?: string; valueLabel?: string }>()
const W = 920, H = 470, L = props.variant === 'horizontal' ? 190 : 76, R = 28, T = 20, B = 74
const pw = W - L - R, ph = H - T - B
const finite = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n)
const points = computed(() => props.data ?? [])
const series = computed(() => props.series ?? [])
const bounds = (input: number[] | undefined, values: number[]) => input?.length === 2 && input.every(finite) && input[0] < input[1] ? input as [number, number] : [Math.min(0, ...values), Math.max(1, ...values)] as [number, number]
const values = computed(() => props.kind === 'scatter' ? points.value.flatMap(p => [p.x, p.y]) : props.kind === 'whisker' ? points.value.flatMap(p => [p.low, p.high, p.value]) : props.variant === 'grouped' ? series.value.flatMap(s => s.values?.map((v:number)=>v) ?? []) : points.value.map(p => p.value))
const xB = computed(() => props.kind === 'scatter' ? bounds(props.xBounds, points.value.map(p=>p.x)) : [0, Math.max(1, points.value.length)])
const yB = computed(() => props.kind === 'scatter' ? bounds(props.yBounds, points.value.map(p=>p.y)) : props.kind === 'whisker' ? bounds(props.yBounds, values.value) : [Math.min(0,...values.value),Math.max(1,...values.value)] as [number,number])
const ticks = (b: number[]) => Array.from({length:5},(_,i)=>b[0]+(b[1]-b[0])*i/4)
const xp=(v:number)=>L+(v-xB.value[0])/(xB.value[1]-xB.value[0])*pw
const yScale = computed(() => props.yBounds && props.yBounds.length === 2 ? props.yBounds : yB.value)
const xTicks = computed(() => ticks(xB.value))
const yTicks = computed(() => ticks(yScale.value))
const yp=(v:number)=>{
 const min=props.yBounds?.[0] ?? yB.value[0]
 const max=props.yBounds?.[1] ?? yB.value[1]
 return T+ph-(v-min)/(max-min)*ph
}
const barMax = computed(()=>Math.max(1,...values.value))
const total = computed(()=>points.value.reduce((s,p)=>s+(finite(p.value)?p.value:0),0))
const normalized = computed(()=>Math.abs(total.value-1)<0.005 || Math.abs(total.value-100)<0.5)
const error = computed(()=>{
 if (!points.value.length) return 'Provide at least one data item.'
 if (props.kind==='scatter' && (!props.xBounds || !props.yBounds || props.xBounds.length!==2 || props.yBounds.length!==2 || !props.xBounds.every(finite) || !props.yBounds.every(finite) || props.xBounds[0]>=props.xBounds[1] || props.yBounds[0]>=props.yBounds[1] || points.value.length>30 || points.value.some(p=>!finite(p.x)||!finite(p.y)||p.x<props.xBounds![0]||p.x>props.xBounds![1]||p.y<props.yBounds![0]||p.y>props.yBounds![1]))) return 'Scatter plots require explicit xBounds and yBounds containing every finite point.'
 if (props.kind==='whisker' && (!props.yBounds || props.yBounds.length!==2 || !props.yBounds.every(finite) || props.yBounds[0]>=props.yBounds[1] || !props.uncertaintyLabel?.trim() || points.value.some(p=>!finite(p.low)||!finite(p.value)||!finite(p.high)||p.low>p.value||p.value>p.high||p.low<props.yBounds![0]||p.high>props.yBounds![1]))) return 'Provide explicit yBounds and uncertaintyLabel, with finite low ≤ value ≤ high inside the bounds.'
 if ((props.kind==='bar' || props.kind==='probability') && points.value.length>8) return 'Use at most eight categories on one slide.'
 if (props.kind==='bar' && props.variant==='grouped' && series.value.length>4) return 'Grouped bars support at most four series.'
 if (props.kind==='probability' && points.value.some(p=>!finite(p.value)||p.value<0)) return 'Probability values must be finite and non-negative.'
 if (props.kind==='bar' && props.variant==='grouped' && (!series.value.length || series.value.some(s=>!Array.isArray(s.values)||s.values.length!==points.value.length))) return 'Grouped bars need series with one value per category.'
 if (props.kind!=='scatter' && props.kind!=='whisker' && props.kind!=='probability' && values.value.some(v=>!finite(v)||v<0)) return 'Bar values must be finite and non-negative.'
 return ''
})
const label = (v:number) => Number.isInteger(v) ? String(v) : Number(v.toFixed(2)).toString()
</script>
<template>
  <div v-if="error" class="plot-error">{{ error }}</div>
  <div v-else class="plot-wrap">
    <div v-if="kind==='probability' && !normalized" class="plot-note">Non-normalized values · total {{ label(total) }}{{ Math.abs(total-100)<0.5 ? '%' : total<=1.005 ? ' (proportion scale)' : ' (raw scale)' }}</div>
    <div v-if="kind==='bar'&&variant==='grouped'" class="legend"><span v-for="(s,i) in series" :key="i"><i :style="{background:i%2?'var(--muted)':'var(--accent)'}"/>{{ s.name }}</span></div>
    <svg class="plot" viewBox="0 0 920 470" role="img">
      <g v-if="kind==='scatter' || kind==='whisker'">
        <g v-for="tick in kind==='scatter'?xTicks:yTicks" :key="`x${tick}`"><line :x1="kind==='scatter'?xp(tick):L" :x2="kind==='scatter'?xp(tick):L+pw" :y1="kind==='scatter'?T:yp(tick)" :y2="kind==='scatter'?T+ph:yp(tick)" class="grid"/><text v-if="kind==='scatter'" :x="xp(tick)" :y="T+ph+24" text-anchor="middle" class="tick">{{ label(tick) }}</text><text v-else :x="L-12" :y="yp(tick)+5" text-anchor="end" class="tick">{{ label(tick) }}</text></g>
        <g v-if="kind==='scatter'" v-for="tick in yTicks" :key="`y${tick}`"><line :x1="L" :x2="L+pw" :y1="yp(tick)" :y2="yp(tick)" class="grid"/><text :x="L-12" :y="yp(tick)+5" text-anchor="end" class="tick">{{ label(tick) }}</text></g>
        <g v-for="(p,i) in points" :key="i">
          <circle v-if="kind==='scatter'" :cx="xp(p.x)" :cy="yp(p.y)" r="8" class="mark"/><text v-if="kind==='scatter'" :x="xp(p.x)+10" :y="yp(p.y)-10" class="tick">{{ p.label }}</text>
          <g v-if="kind==='whisker'"><line :x1="L+pw*(i+.5)/points.length" :x2="L+pw*(i+.5)/points.length" :y1="yp(p.low)" :y2="yp(p.high)" class="whisker"/><line :x1="L+pw*(i+.5)/points.length-9" :x2="L+pw*(i+.5)/points.length+9" :y1="yp(p.low)" :y2="yp(p.low)" class="whisker"/><line :x1="L+pw*(i+.5)/points.length-9" :x2="L+pw*(i+.5)/points.length+9" :y1="yp(p.high)" :y2="yp(p.high)" class="whisker"/><circle :cx="L+pw*(i+.5)/points.length" :cy="yp(p.value)" r="7" class="mark"/><text :x="L+pw*(i+.5)/points.length" :y="T+ph+24" text-anchor="middle" class="tick">{{ p.label }}</text></g>
        </g>
        <text v-if="kind==='scatter'" :x="L+pw/2" y="455" text-anchor="middle" class="axis-label">{{ xLabel }}</text><text v-if="kind==='scatter'" x="18" :y="T+ph/2" transform="rotate(-90 18 235)" text-anchor="middle" class="axis-label">{{ yLabel }}</text>
        <text v-if="kind==='whisker'" :x="L+pw/2" y="455" text-anchor="middle" class="axis-label">{{ xLabel }}</text><text v-if="kind==='whisker'" x="18" :y="T+ph/2" transform="rotate(-90 18 235)" text-anchor="middle" class="axis-label">{{ yLabel }} · {{ uncertaintyLabel }}</text>
      </g>
      <g v-else-if="variant==='horizontal'">
        <g v-for="tick in [0, .25, .5, .75, 1]" :key="tick"><line :x1="L+pw*tick" :x2="L+pw*tick" :y1="T" :y2="T+ph" class="grid"/><text :x="L+pw*tick" :y="T+ph+24" text-anchor="middle" class="tick">{{ label(barMax*tick) }}</text></g>
        <g v-for="(p,i) in points" :key="i"><text :x="L-12" :y="T+ph*(i+.5)/points.length+5" text-anchor="end" class="tick">{{ p.label }}</text><rect :x="L" :y="T+ph*(i+.18)/points.length" :width="pw*p.value/barMax" :height="ph*.64/points.length" class="bar"/><text :x="L+pw*p.value/barMax+8" :y="T+ph*(i+.5)/points.length+5" class="tick">{{ p.value }}</text></g>
        <text :x="L+pw/2" y="455" text-anchor="middle" class="axis-label">{{ valueLabel || 'Value' }}</text>
      </g>
      <g v-else>
        <g v-for="tick in [0, .25, .5, .75, 1]" :key="tick"><line :x1="L" :x2="L+pw" :y1="T+ph*(1-tick)" :y2="T+ph*(1-tick)" class="grid"/><text :x="L-12" :y="T+ph*(1-tick)+5" text-anchor="end" class="tick">{{ label(barMax*tick) }}</text></g>
        <g v-for="(p,i) in points" :key="i"><text :x="L+pw*(i+.5)/points.length" :y="T+ph+23" text-anchor="middle" class="tick">{{ p.label }}</text>
          <template v-if="variant==='grouped'"><rect v-for="(s,j) in series" :key="j" :x="L+pw*i/points.length+pw*(j+.12)/points.length/series.length" :y="T+ph-ph*s.values[i]/barMax" :width="pw*.76/points.length/series.length" :height="ph*s.values[i]/barMax" class="bar" :style="{fill:j%2?'var(--muted)':'var(--accent)'}"/></template>
          <template v-else><rect :x="L+pw*(i+.2)/points.length" :y="T+ph-ph*p.value/barMax" :width="pw*.6/points.length" :height="ph*p.value/barMax" class="bar"/><text :x="L+pw*(i+.5)/points.length" :y="T+ph-ph*p.value/barMax-8" text-anchor="middle" class="tick">{{ kind==='probability' ? `${label(p.value*(total<=1.005?100:1))}${normalized?'%':''}` : p.value }}</text></template>
        </g>
        <text :x="L+pw/2" y="455" text-anchor="middle" class="axis-label">{{ xLabel || 'Category' }}</text><text x="18" :y="T+ph/2" transform="rotate(-90 18 235)" text-anchor="middle" class="axis-label">{{ valueLabel || (kind==='probability'?'Probability':'Value') }}</text>
      </g>
    </svg>
  </div>
</template>
<style scoped>
.plot-wrap{width:100%;color:var(--fg);font-family:var(--font-body)}.plot{display:block;width:100%;height:auto;overflow:visible}.grid{stroke:var(--rule);stroke-width:1}.tick{fill:var(--muted);font-size:13px}.axis-label{fill:var(--fg);font-size:15px;font-weight:600}.mark{fill:var(--accent);stroke:var(--bg);stroke-width:2}.bar{fill:var(--accent)}.whisker{stroke:var(--accent);stroke-width:3}.plot-error{padding:1rem;border-left:4px solid #ef4444;color:var(--fg);background:var(--accent-soft)}.plot-note{color:var(--muted);font-size:.85rem;text-align:right}.legend{display:flex;justify-content:center;gap:1.5rem}.legend i{display:inline-block;width:.65rem;height:.65rem;margin-right:.4rem}
</style>
