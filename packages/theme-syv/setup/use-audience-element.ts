import { computed, onBeforeUnmount, onMounted, type Ref, ref, watch } from 'vue'
import { useSlideContext } from '@slidev/client'
import { sharedState } from '@slidev/client/state/shared.ts'
import { AUDIENCE_ID } from './audience-markup'
import { audienceEvents } from './audience-events'
import type { AudienceKind, ElementSpec, Summary } from './audience-results'
import { extractContent } from './audience-content'
import { audienceMode, audienceUi } from './audience-ui'

/** Audience elements per slide in this window, so a second one on a slide stays inactive. */
const onPage = new Map<number, string[]>()

/**
 * An audience element on a slide. It is live when its slide is the one being
 * presented (Slidev's shared page) and this window renders it as a slide, not as
 * a thumbnail or the next-slide preview. While live it tells the dev server what
 * the slot says, again whenever that text is edited. Returns what to draw.
 */
export function useAudienceElement(
  kind: AudienceKind,
  props: { audienceId?: string },
  slot: Ref<HTMLElement | undefined>,
  settings: () => Pick<ElementSpec, 'multi' | 'seconds'> = () => ({}),
) {
  const { $page, $renderContext } = useSlideContext()
  const id = computed(() => props.audienceId ?? '')
  const validId = computed(() => AUDIENCE_ID.test(id.value))
  const first = ref(true)
  const problem = computed(() => !validId.value
    ? 'Mangler audience-id (6 tegn a–z, 0–9)'
    : !first.value ? 'Kun ét publikumselement pr. slide; dette er slået fra' : '')

  const live = computed(() => audienceUi.enabled && validId.value && first.value
    && ($renderContext.value === 'slide' || $renderContext.value === 'presenter')
    && +sharedState.page === +$page.value)

  let sent = ''
  let timer: ReturnType<typeof setTimeout> | undefined
  async function report() {
    if (!live.value || !slot.value || !import.meta.hot) return
    const extracted = await extractContent(slot.value, kind === 'poll' || kind === 'quiz')
    if (!live.value) return
    const spec: ElementSpec = { id: id.value, kind, ...extracted, ...settings() }
    const json = JSON.stringify(spec)
    if (json === sent) return
    sent = json
    // The slide number rides along for the presenter panel ("Gået live ved slide N").
    import.meta.hot.send(audienceEvents.activate, { ...spec, slide: $page.value })
  }
  function leave() {
    if (!sent) return
    sent = ''
    import.meta.hot?.send(audienceEvents.deactivate, { id: id.value })
  }

  watch(live, now => (now ? void report() : leave()))
  // The editor changes slot text in place; follow it so phones see the fix.
  let observer: MutationObserver | undefined
  onMounted(() => {
    const list = onPage.get($page.value) ?? []
    if (validId.value && !list.includes(id.value)) list.push(id.value)
    onPage.set($page.value, list)
    first.value = list[0] === id.value
    if (slot.value) {
      observer = new MutationObserver(() => {
        clearTimeout(timer)
        timer = setTimeout(() => void report(), 300)
      })
      observer.observe(slot.value, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['data-correct', 'src'] })
    }
    if (live.value) void report()
  })
  watch([settings, id], () => { sent = ''; void report() })
  onBeforeUnmount(() => {
    observer?.disconnect()
    clearTimeout(timer)
    const list = onPage.get($page.value)?.filter(x => x !== id.value) ?? []
    onPage.set($page.value, list)
    leave()
  })

  const mode = computed(audienceMode)
  const summary = computed<Summary | null>(() => {
    if (!validId.value) return null
    const source = audienceUi.final ?? audienceUi.snapshot
    return source?.summaries[id.value] ?? null
  })
  return {
    mode,
    summary,
    problem,
    live,
    code: computed(() => audienceUi.snapshot?.code ?? ''),
    joinUrl: computed(() => audienceUi.snapshot?.joinUrl ?? ''),
    quiz: computed(() => audienceUi.snapshot?.quiz?.id === id.value ? audienceUi.snapshot.quiz : undefined),
  }
}
