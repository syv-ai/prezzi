import type { SlideInfo } from '@slidev/types'
import type { SlideElementData } from './slideElements'

const queues = new Map<number, Promise<void>>()

export function mutateSlideElements(
  slideNo: number,
  getInfo: () => SlideInfo | null,
  setInfo: (info: SlideInfo) => void,
  update: (data: { frontmatter: { slideElements: SlideElementData[] } }, no: number) => Promise<SlideInfo | void>,
  mutate: (items: SlideElementData[]) => SlideElementData[],
) {
  const operation = (queues.get(slideNo) ?? Promise.resolve()).then(async () => {
    const current = getInfo()
    const items = (current?.frontmatter.slideElements as SlideElementData[] | undefined) ?? []
    const next = mutate(items).map(item => ({ ...item }))
    if (current)
      setInfo({ ...current, frontmatter: { ...current.frontmatter, slideElements: next } })
    const result = await update({ frontmatter: { slideElements: next } }, slideNo)
    if (result)
      setInfo(result)
  })
  queues.set(slideNo, operation.then(() => {}, () => {}))
  return operation
}
