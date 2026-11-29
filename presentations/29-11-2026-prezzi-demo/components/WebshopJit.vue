<script setup lang="ts">
// The webshop thought experiment, played out. Left, today: three shops in a
// column, each with its own layout and its own nuisance (an ad, a cookie bar,
// a pop-up). On reveal, dotted lines carry their products to one agent, which
// builds your own shop on the right: your search, your filters, every shop's
// products in one grid, each tinted by the shop it came from (the same tints
// as the slide before).
defineProps<{ reveal?: boolean }>()

// Wire geometry, in rem × 16 so the SVG keeps its proportions: three shops of
// 8.6rem with 1.6rem gaps, merging at the agent on the shop's centre line.
const wires = [68.8, 232, 395.2]

const products = [
  { name: 'Trail runner, waterproof', price: '749 kr', when: 'Thu', cls: 'is-b' },
  { name: 'Lightweight trail', price: '799 kr', when: 'Fri', cls: 'is-a' },
  { name: 'Trail runner, wide fit', price: '849 kr', when: 'Thu', cls: 'is-c' },
  { name: 'Mountain runner', price: '899 kr', when: 'Wed', cls: 'is-a' },
  { name: 'Trail runner, recycled', price: '949 kr', when: 'Fri', cls: 'is-b' },
  { name: 'Ultra trail', price: '979 kr', when: 'Thu', cls: 'is-c' },
]
const chips = ['No sponsored', 'Price ↑', 'Size 44']
</script>

<template>
  <div class="wj" :class="{ 'is-revealed': reveal }">
    <!-- Today: three shops, each its own world -->
    <div class="wj-shops">
      <div class="wj-win" style="--n: 0">
        <div class="wj-bar"><span class="wj-tint is-a" /></div>
        <div class="wj-ad">Sponsored</div>
        <div class="wj-grid"><div v-for="k in 4" :key="k" class="wj-prod" /></div>
      </div>
      <div class="wj-win" style="--n: 1">
        <div class="wj-bar"><span class="wj-tint is-b" /></div>
        <div class="wj-hero" />
        <div class="wj-cookie">We value your privacy <span>Accept all</span></div>
      </div>
      <div class="wj-win" style="--n: 2">
        <div class="wj-bar"><span class="wj-tint is-c" /></div>
        <div class="wj-grid"><div v-for="k in 4" :key="k" class="wj-prod" /></div>
        <div class="wj-popup">10 % off! Sign up <span>×</span></div>
      </div>
    </div>

    <!-- The wires: each shop's data flows to one agent, then into your shop -->
    <svg viewBox="0 0 160 464" class="wj-wires" aria-hidden="true">
      <path v-for="y in wires" :key="y" :d="`M0,${y} C70,${y} 70,232 122,232`" class="wj-wire" />
      <path d="M134,232 H160" class="wj-wire" />
      <circle cx="128" cy="232" r="9" class="wj-agent" />
    </svg>

    <!-- Your shop, built just now -->
    <div class="wj-shop">
      <div class="wj-shop-top">
        <div class="wj-logo"><span class="wj-tint is-me" />My shop</div>
        <div class="wj-search">trail shoes · size 44 · under 1,000 kr · by Friday</div>
        <svg viewBox="0 0 24 24" class="wj-basket" aria-hidden="true">
          <path d="M3,5 H6 L8.5,16 H18.5 L20.5,8 H7" />
          <circle cx="9.5" cy="20" r="1.4" /><circle cx="17.5" cy="20" r="1.4" />
        </svg>
      </div>
      <div class="wj-chips">
        <span v-for="(c, i) in chips" :key="c" class="wj-chip" :style="{ '--i': i }">{{ c }}</span>
      </div>
      <div class="wj-cards">
        <div v-for="(p, i) in products" :key="p.name" class="wj-card" :style="{ '--i': i }">
          <div class="wj-img">
            <svg viewBox="0 0 62 36" class="wj-shoe" aria-hidden="true">
              <path d="M4,28 L4,10 C4,7 7,6 10,7 L17,9 C19,13 24,14 28,12 L31,11 C37,17 47,19 55,22 C59,23 60,26 59,28 Z" /><rect x="3" y="28" width="57" height="4" rx="2" class="wj-sole" />
            </svg>
            <span class="wj-tint wj-from" :class="p.cls" />
          </div>
          <div class="wj-card-name">{{ p.name }}</div>
          <div class="wj-card-meta"><span class="wj-price">{{ p.price }}</span><span class="wj-when">{{ p.when }}</span></div>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.wj { display: grid; grid-template-columns: 17rem 10rem 1fr; align-items: center; width: 100%; height: 29rem; }

.wj-tint { display: inline-block; width: 0.6rem; height: 0.6rem; border-radius: 50%; flex: none; }
.wj-tint.is-a { background: var(--accent); }
.wj-tint.is-b { background: var(--subtitle); }
.wj-tint.is-c { background: var(--muted); }
.wj-tint.is-me { background: var(--fg); }

/* Today: three small shop windows in a column. */
.wj-shops { display: flex; flex-direction: column; gap: 1.6rem; }
.wj-win { position: relative; height: 8.6rem; border-radius: 8px; background: var(--surface); border: 1.5px solid var(--rule); overflow: hidden; animation: wj-rise 0.5s cubic-bezier(0.2, 0.8, 0.2, 1) calc(0.2s + var(--n) * 0.2s) both; }
.wj-bar { height: 1.3rem; display: flex; align-items: center; padding: 0 0.6rem; border-bottom: 1px solid var(--rule); }
.wj-ad { margin: 0.5rem 0.6rem; padding: 0.3rem 0.6rem; border-radius: 4px; outline: 1.5px solid var(--subtitle); background: var(--surface-strong); font-size: 0.75rem; color: var(--fg); }
.wj-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 0.4rem; margin: 0.6rem; }
.wj-prod { height: 2.4rem; border-radius: 4px; background: var(--surface-strong); opacity: 0.7; }
.wj-hero { height: 3rem; margin: 0.6rem; border-radius: 4px; background: var(--surface-strong); opacity: 0.7; }
.wj-cookie { position: absolute; left: 0; right: 0; bottom: 0; padding: 0.5rem 0.6rem; background: var(--surface-strong); font-size: 0.75rem; color: var(--subtitle); display: flex; justify-content: space-between; white-space: nowrap; animation: wj-fade 0.4s ease 1s both; }
.wj-cookie span, .wj-popup span { color: var(--fg); }
.wj-popup { position: absolute; left: 50%; top: 58%; transform: translate(-50%, -50%); padding: 0.55rem 0.8rem; border-radius: 6px; background: var(--bg); border: 1.5px solid var(--fg); font-size: 0.8rem; color: var(--fg); white-space: nowrap; display: flex; gap: 0.8rem; animation: wj-pop 0.4s cubic-bezier(0.2, 0.8, 0.2, 1.3) 1.3s both; }

/* The wires appear on reveal and keep marching towards your shop. */
.wj-wires { width: 100%; height: 100%; overflow: visible; }
.wj-wire { fill: none; stroke: var(--accent); stroke-width: 2; stroke-dasharray: 3 6; opacity: 0; transition: opacity 0.5s ease; animation: wj-march 0.9s linear infinite; }
.wj-agent { fill: var(--accent); opacity: 0; transform-box: fill-box; transform-origin: center; transform: scale(0.3); transition: opacity 0.4s ease 0.3s, transform 0.4s cubic-bezier(0.2, 0.8, 0.2, 1.4) 0.3s; }
.wj.is-revealed .wj-wire { opacity: 0.8; }
.wj.is-revealed .wj-agent { opacity: 1; transform: none; }

/* Your shop: a real shop front, built for one customer. */
.wj-shop { height: 100%; display: flex; flex-direction: column; border-radius: 10px; border: 1.5px solid var(--fg); background: var(--surface); overflow: hidden; opacity: 0; transform: translateX(1.5rem); transition: opacity 0.6s ease 0.6s, transform 0.6s cubic-bezier(0.2, 0.8, 0.2, 1) 0.6s; }
.wj.is-revealed .wj-shop { opacity: 1; transform: none; }
.wj-shop-top { display: flex; align-items: center; gap: 1rem; padding: 0.8rem 1.1rem; border-bottom: 1px solid var(--rule); }
.wj-logo { display: flex; align-items: center; gap: 0.5rem; font-size: 1.05rem; font-weight: 600; color: var(--fg); white-space: nowrap; }
.wj-search { flex: 1; padding: 0.45rem 0.8rem; border-radius: 999px; background: var(--surface-strong); font-family: var(--font-mono); font-size: 0.72rem; color: var(--fg); white-space: nowrap; overflow: hidden; }
.wj-basket { width: 1.4rem; height: 1.4rem; flex: none; }
.wj-basket path { fill: none; stroke: var(--fg); stroke-width: 1.6; stroke-linejoin: round; stroke-linecap: round; }
.wj-basket circle { fill: var(--fg); }
.wj-chips { display: flex; gap: 0.5rem; padding: 0.8rem 1.1rem 0.2rem; }
.wj-chip { font-size: 0.78rem; padding: 0.22rem 0.7rem; border-radius: 999px; border: 1px solid var(--accent); color: var(--accent); }
.wj-cards { flex: 1; display: grid; grid-template-columns: repeat(3, 1fr); grid-template-rows: repeat(2, 1fr); gap: 0.8rem; padding: 0.7rem 1.1rem 1rem; min-height: 0; }
.wj-card { display: flex; flex-direction: column; gap: 0.3rem; min-height: 0; }
.wj-img { position: relative; flex: 1; min-height: 0; border-radius: 6px; background: var(--surface-strong); display: flex; align-items: center; justify-content: center; }
.wj-shoe { width: 55%; height: auto; }
.wj-shoe path { fill: var(--subtitle); opacity: 0.55; }
.wj-sole { fill: var(--fg); opacity: 0.7; }
.wj-from { position: absolute; top: 0.5rem; right: 0.5rem; }
.wj-card-name { font-size: 0.85rem; line-height: 1.25; color: var(--fg); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.wj-card-meta { display: flex; justify-content: space-between; font-size: 0.85rem; }
.wj-price { color: var(--fg); font-weight: 600; font-variant-numeric: tabular-nums; }
.wj-when { color: var(--subtitle); }
.wj-chip, .wj-card { opacity: 0; transform: translateY(6px); transition: opacity 0.4s ease, transform 0.4s ease; }
.wj-chip { transition-delay: calc(1.1s + var(--i) * 0.1s); }
.wj-card { transition-delay: calc(1.4s + var(--i) * 0.12s); }
.wj.is-revealed .wj-chip, .wj.is-revealed .wj-card { opacity: 1; transform: none; }

@keyframes wj-rise { from { opacity: 0; transform: translateY(10px); } to { opacity: 1; transform: none; } }
@keyframes wj-fade { from { opacity: 0; } to { opacity: 1; } }
@keyframes wj-pop { from { opacity: 0; transform: translate(-50%, -50%) scale(0.8); } to { opacity: 1; transform: translate(-50%, -50%); } }
@keyframes wj-march { to { stroke-dashoffset: -9; } }
@media (prefers-reduced-motion: reduce) {
  .wj-win, .wj-cookie, .wj-popup, .wj-wire { animation: none; }
  .wj-agent, .wj-shop, .wj-chip, .wj-card { transition: none; }
}
</style>
