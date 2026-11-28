// Single source of truth for block frontmatter fields: name, type, whether the
// field is required, its enum options, its character limit, and a one-line note.
//
// Two consumers read from here:
//   1. The validators in ../utils/assert-count.ts (and each layout's validate*
//      calls) — a limit number lives exactly once, here, not as a literal at the
//      call site. See `fieldMax` / `itemMax` below.
//   2. The in-editor field-hint popover (./BlockFieldHints.vue), which surfaces
//      this metadata at the caret while authoring a block slide.
//
// `max` is a visible-character limit (tags/soft-hyphens/entities don't count —
// see visibleLength in assert-count.ts). For an array of plain strings (e.g.
// case-card `outcomes`) `max` on the array field is the per-element limit; for
// an array of objects the per-sub-field limits live in `items`.

export type FieldType =
  | 'string'
  | 'number'
  | 'boolean'
  | 'enum'
  | 'array'
  | 'image'

export interface FieldSpec {
  name: string
  type: FieldType
  required?: boolean
  enum?: string[] // present iff type === 'enum'
  max?: number // visible-character limit (was the validator literal)
  maxAlt?: number // conditional secondary limit (see stat-grid hero caption)
  items?: FieldSpec[] // present iff type === 'array' of objects — sub-field limits
  itemType?: 'string' | 'number' // scalar array element type
  note?: string // one-line human hint shown in the popover
}

export const blockSchema: Record<string, FieldSpec[]> = {
  'agenda': [
    { name: 'title', type: 'string', max: 90 },
    { name: 'subtitle', type: 'string', max: 160 },
    { name: 'eyebrow', type: 'string', max: 60 },
    { name: 'source', type: 'string', max: 80 },
    { name: 'numbered', type: 'boolean', note: 'Auto-number rows 01, 02, 03… (reorder-safe). Overrides per-item markers.' },
    { name: 'columns', type: 'number', note: 'Force column count; auto (5 per column, up to 3) if omitted' },
    {
      name: 'items',
      type: 'array',
      note: 'Up to 15 rows (5 per column, up to 3 columns)',
      items: [
        { name: 'marker', type: 'string', max: 16, note: 'Optional left label — a time (09:30), a range, a letter. Empty collapses the row full-width. Ignored when numbered.' },
        { name: 'title', type: 'string', required: true, max: 60 },
        { name: 'body', type: 'string', max: 150 },
      ],
    },
  ],
  'case-card': [
    { name: 'title', type: 'string', max: 90 },
    { name: 'eyebrow', type: 'string', max: 60 },
    { name: 'source', type: 'string', max: 80 },
    { name: 'prose', type: 'string', max: 700 },
    { name: 'image', type: 'image' },
    { name: 'outcomes', type: 'array', max: 70, note: 'Up to 12; each ≤70 chars' },
    {
      name: 'stats',
      type: 'array',
      note: 'Up to 3; move larger sets to a stat-grid slide',
      items: [
        { name: 'value', type: 'string', required: true, max: 8 },
        { name: 'caption', type: 'string', max: 70 },
      ],
    },
  ],
  'bar-chart': [
    { name: 'title', type: 'string', max: 90 }, { name: 'subtitle', type: 'string', max: 160 }, { name: 'eyebrow', type: 'string', max: 60 }, { name: 'source', type: 'string', max: 80 },
    { name: 'variant', type: 'enum', enum: ['vertical', 'horizontal', 'grouped'], note: 'Vertical (default), horizontal, or grouped vertical bars' },
    { name: 'xLabel', type: 'string', max: 50, note: 'Category axis label' }, { name: 'valueLabel', type: 'string', max: 50, note: 'Numeric axis label' },
    { name: 'data', type: 'array', required: true, note: 'Categories with raw numeric values (up to 8)' , items: [{ name: 'label', type: 'string', required: true, max: 30 }, { name: 'value', type: 'number', required: true }] },
    { name: 'series', type: 'array', note: 'Grouped variant only: up to 4 named series; one value per category', items: [{ name: 'name', type: 'string', required: true, max: 30 }, { name: 'values', type: 'array', itemType: 'number', required: true }] },
  ],
  'scatter-plot': [
    { name: 'title', type: 'string', max: 90 }, { name: 'subtitle', type: 'string', max: 160 }, { name: 'eyebrow', type: 'string', max: 60 }, { name: 'source', type: 'string', max: 80 },
    { name: 'xLabel', type: 'string', required: true, max: 50 }, { name: 'yLabel', type: 'string', required: true, max: 50 },
    { name: 'xBounds', type: 'array', itemType: 'number', required: true, note: 'Explicit [min, max] axis bounds' }, { name: 'yBounds', type: 'array', itemType: 'number', required: true, note: 'Explicit [min, max] axis bounds' },
    { name: 'data', type: 'array', required: true, note: 'Up to 30 labeled {x, y} observations', items: [{ name: 'label', type: 'string', required: true, max: 30 }, { name: 'x', type: 'number', required: true }, { name: 'y', type: 'number', required: true }] },
  ],
  'probability-bars': [
    { name: 'title', type: 'string', max: 90 }, { name: 'subtitle', type: 'string', max: 160 }, { name: 'eyebrow', type: 'string', max: 60 }, { name: 'source', type: 'string', max: 80 },
    { name: 'xLabel', type: 'string', max: 50 }, { name: 'valueLabel', type: 'string', max: 50, note: 'Probability axis label (percent scale)' },
    { name: 'data', type: 'array', required: true, note: 'Non-negative finite values must total 1 (proportions) or 100 (percentage points); fixed 0–100% axis', items: [{ name: 'label', type: 'string', required: true, max: 30 }, { name: 'value', type: 'number', required: true }] },
  ],
  'dot-and-whisker': [
    { name: 'title', type: 'string', max: 90 }, { name: 'subtitle', type: 'string', max: 160 }, { name: 'eyebrow', type: 'string', max: 60 }, { name: 'source', type: 'string', max: 80 },
    { name: 'xLabel', type: 'string', max: 50 }, { name: 'yLabel', type: 'string', required: true, max: 50 }, { name: 'uncertaintyLabel', type: 'string', required: true, max: 100, note: 'Meaning of interval, e.g. 95% confidence interval' },
    { name: 'xBounds', type: 'array', itemType: 'number', required: true, note: 'Explicit [min, max] estimate axis bounds' },
    { name: 'data', type: 'array', required: true, note: 'Each estimate requires low ≤ value ≤ high', items: [{ name: 'label', type: 'string', required: true, max: 30 }, { name: 'low', type: 'number', required: true }, { name: 'value', type: 'number', required: true }, { name: 'high', type: 'number', required: true }] },
  ],
  compare: [
    { name: 'title', type: 'string', max: 90 },
    { name: 'subtitle', type: 'string', max: 160 },
    { name: 'eyebrow', type: 'string', max: 60 },
    { name: 'source', type: 'string', max: 80 },
    {
      name: 'columns',
      type: 'array',
      required: true,
      note: '2-4 columns',
      items: [
        { name: 'eyebrow', type: 'string', required: true, max: 30 },
        { name: 'title', type: 'string', required: true, max: 40 },
        { name: 'body', type: 'string', required: true, max: 300 },
        { name: 'accent', type: 'boolean', note: 'Highlight this column' },
      ],
    },
  ],
  'cover-centered': [
    { name: 'chip', type: 'string', max: 40 },
    { name: 'title', type: 'string', max: 90 },
    { name: 'subtitle', type: 'string', max: 100 },
    { name: 'author', type: 'string', max: 60 },
  ],
  'cover-classic': [
    { name: 'chip', type: 'string', max: 40 },
    { name: 'title', type: 'string', max: 90 },
    { name: 'subtitle', type: 'string', max: 100 },
  ],
  'customer-logos': [
    { name: 'title', type: 'string', max: 90 },
    { name: 'subtitle', type: 'string', max: 160 },
    { name: 'eyebrow', type: 'string', max: 60 },
    { name: 'source', type: 'string', max: 80 },
    { name: 'focus', type: 'string', note: 'key of the cell shown expanded first' },
    {
      name: 'cells',
      type: 'array',
      note: 'Up to 20 logos',
      items: [
        { name: 'key', type: 'string', required: true, note: 'Stable id for focus/selection' },
        { name: 'label', type: 'string', required: true, max: 40 },
        { name: 'logo', type: 'image', note: "Logo image in the deck's public/, e.g. /logos/acme.png" },
        { name: 'title', type: 'string', max: 60 },
        { name: 'body', type: 'string', required: true, max: 300 },
      ],
    },
  ],
  'image-full-bleed': [
    { name: 'image', type: 'image', required: true },
    { name: 'fit', type: 'enum', enum: ['cover', 'contain'], note: 'How the image fills the frame' },
    { name: 'caption', type: 'string', max: 200 },
    { name: 'source', type: 'string', max: 80 },
    { name: 'captionBg', type: 'string', note: 'CSS color; defaults to --bg' },
    { name: 'captionText', type: 'string', note: 'CSS color; defaults to --fg' },
  ],
  'miro-board': [
    { name: 'board', type: 'string', required: true, note: 'Miro board URL or bare board id' },
    { name: 'title', type: 'string', max: 90 },
    { name: 'source', type: 'string', max: 80 },
  ],
  exercise: [
    { name: 'title', type: 'string', max: 90, note: 'The task, as an instruction' },
    { name: 'subtitle', type: 'string', max: 160, note: 'One line on why the exercise exists' },
    { name: 'eyebrow', type: 'string', max: 60, note: 'The concept being practised — skill name, technique' },
    { name: 'source', type: 'string', max: 80 },
    { name: 'label', type: 'string', max: 16, note: "Chip beside the eyebrow, e.g. 'Øvelse 1'" },
    { name: 'notesTitle', type: 'string', max: 60, note: 'Heading for the right-hand rail' },
    {
      name: 'steps',
      type: 'array',
      note: 'Up to 6 numbered steps; body accepts inline HTML',
      items: [
        { name: 'title', type: 'string', required: true, max: 70 },
        { name: 'body', type: 'string', max: 160 },
      ],
    },
    {
      name: 'notes',
      type: 'array',
      note: 'Up to 4 what-to-watch-for notes; omit to let steps run full width',
      items: [
        { name: 'title', type: 'string', required: true, max: 60 },
        { name: 'body', type: 'string', max: 160 },
      ],
    },
  ],
  'numbered-steps': [
    { name: 'title', type: 'string', max: 90 },
    { name: 'subtitle', type: 'string', max: 160 },
    { name: 'eyebrow', type: 'string', max: 60 },
    { name: 'source', type: 'string', max: 80 },
    {
      name: 'steps',
      type: 'array',
      note: 'Up to 12 steps',
      items: [
        { name: 'title', type: 'string', required: true, max: 70 },
        { name: 'body', type: 'string', max: 180 },
      ],
    },
  ],
  'pull-quote': [
    { name: 'quote', type: 'string', max: 240 },
    { name: 'attribution', type: 'string', max: 50 },
    { name: 'role', type: 'string', max: 70 },
    { name: 'source', type: 'string', max: 80 },
  ],
  'quadrant-2x2': [
    { name: 'title', type: 'string', max: 90 },
    { name: 'source', type: 'string', max: 80 },
    { name: 'axisX', type: 'string', max: 40, note: 'Horizontal axis label' },
    { name: 'axisY', type: 'string', max: 40, note: 'Vertical axis label' },
    { name: 'focus', type: 'string', note: 'key of the cell shown expanded first' },
    {
      name: 'cells',
      type: 'array',
      required: true,
      note: 'Exactly 4: top-left, top-right, bottom-left, bottom-right',
      items: [
        { name: 'key', type: 'string', required: true, note: 'Stable id for focus/selection' },
        { name: 'label', type: 'string', required: true, max: 40 },
        { name: 'title', type: 'string', required: true, max: 60 },
        { name: 'body', type: 'string', required: true, max: 300 },
      ],
    },
  ],
  question: [
    { name: 'eyebrow', type: 'string', max: 60 },
    { name: 'question', type: 'string', max: 200 },
    { name: 'hint', type: 'string', max: 160 },
  ],
  'section-letter': [
    { name: 'marker', type: 'string', max: 2, note: 'One or two letters' },
    { name: 'title', type: 'string', max: 90 },
    { name: 'subtitle', type: 'string', max: 140 },
    { name: 'source', type: 'string', max: 80 },
  ],
  'section-numbered': [
    { name: 'index', type: 'number', note: 'Section number; rendered zero-padded' },
    { name: 'title', type: 'string', max: 90 },
    { name: 'subtitle', type: 'string', max: 140 },
    { name: 'source', type: 'string', max: 80 },
  ],
  'stat-grid': [
    { name: 'title', type: 'string', max: 90 },
    { name: 'subtitle', type: 'string', max: 160 },
    { name: 'eyebrow', type: 'string', max: 60 },
    { name: 'source', type: 'string', max: 80 },
    {
      name: 'stats',
      type: 'array',
      required: true,
      note: '1-8 items; a lone stat is the hero composition',
      items: [
        { name: 'value', type: 'string', required: true, max: 8 },
        // maxAlt is the single-stat hero limit; max is the multi-stat grid limit.
        { name: 'caption', type: 'string', required: true, max: 120, maxAlt: 200 },
      ],
    },
  ],
  'stat-prose': [
    { name: 'title', type: 'string', max: 90 },
    { name: 'subtitle', type: 'string', max: 160 },
    { name: 'eyebrow', type: 'string', max: 60 },
    { name: 'source', type: 'string', max: 80 },
    { name: 'value', type: 'string', max: 8 },
    { name: 'caption', type: 'string', max: 120 },
    { name: 'prose', type: 'string', max: 1200 },
  ],
}

function findField(layout: string, name: string): FieldSpec | undefined {
  return blockSchema[layout]?.find(f => f.name === name)
}

function findItem(layout: string, arrayField: string, itemField: string): FieldSpec | undefined {
  return findField(layout, arrayField)?.items?.find(i => i.name === itemField)
}

/** Character limit for a top-level field (or the per-element limit of a
 *  string[] array field). `undefined` when the field has no limit. */
export function fieldMax(layout: string, field: string): number | undefined {
  return findField(layout, field)?.max
}

/** Character limit for a sub-field of an object array (e.g. stats[].caption). */
export function itemMax(layout: string, arrayField: string, itemField: string): number | undefined {
  return findItem(layout, arrayField, itemField)?.max
}

/** Secondary (conditional) limit for an object-array sub-field — currently only
 *  stat-grid's single-stat hero caption. */
export function itemMaxAlt(layout: string, arrayField: string, itemField: string): number | undefined {
  return findItem(layout, arrayField, itemField)?.maxAlt
}
