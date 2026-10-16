import { describe, expect, it } from 'vitest'
import { mutateSlideElements } from './slideElementMutations'
import type { SlideElementData } from './slideElements'

function info(items: SlideElementData[]) {
  return { frontmatter: { slideElements: items } } as any
}

describe('mutateSlideElements', () => {
  it('serializes edits against the latest elements and targets the captured slide', async () => {
    let current = info([{ id: 'one', type: 'text', x: 0, y: 0, width: 10, height: 5 }])
    const saved: Array<{ no: number, x: number }> = []
    const update = async (patch: any, no: number) => {
      saved.push({ no, x: patch.frontmatter.slideElements[0].x })
      return info(patch.frontmatter.slideElements)
    }
    const args = [
      4,
      () => current,
      (value: any) => { current = value },
      update,
    ] as const

    await Promise.all([
      mutateSlideElements(...args, items => items.map(item => ({ ...item, x: item.x + 1 }))),
      mutateSlideElements(...args, items => items.map(item => ({ ...item, x: item.x + 1 }))),
    ])

    expect(saved).toEqual([{ no: 4, x: 1 }, { no: 4, x: 2 }])
    expect(current.frontmatter.slideElements[0].x).toBe(2)
  })

  it('allows later saves after a failed save while reporting the failure', async () => {
    let current = info([{ id: 'one', type: 'text', x: 0, y: 0, width: 10, height: 5 }])
    let calls = 0
    const update = async (patch: any) => {
      calls++
      if (calls === 1) throw new Error('save failed')
      return info(patch.frontmatter.slideElements)
    }
    const args = [7, () => current, (value: any) => { current = value }, update] as const
    await expect(mutateSlideElements(...args, items => items)).rejects.toThrow('save failed')
    await mutateSlideElements(...args, items => items)
    expect(calls).toBe(2)
  })
})
