# Plots

> **Layout form only.** There is no HTML form yet, so plot slides are not editable in the
> browser. Edit their frontmatter in `slides.md`.

Four chart layouts drawn from raw numbers in frontmatter. Each uses the slide frame (`title`,
`subtitle`, `eyebrow`, `source`) and the preset's colours. Write the numbers, never CSS
percentages, and say in a label or subtitle what the unit is and whether figures are
illustrative. Missing, malformed or out-of-range data shows a validation message on the slide
instead of a broken chart.

Bounds are `[min, max]` pairs and must contain every value; they are explicit so an axis is never
cropped to flatter the data.

## bar-chart

Vertical bars by default. `variant: horizontal` lays them sideways; `variant: grouped` draws
side-by-side series.

```yaml
layout: bar-chart
variant: grouped
title: Sager pr. måned
xLabel: Måned
valueLabel: Sager (illustrativt)
data:
  - { label: Jan, value: 10 }
  - { label: Feb, value: 14 }
series:
  - name: Team A
    values: [10, 14]
  - name: Team B
    values: [7, 11]
```

- Values are non-negative. Bars share one scale from zero with numeric ticks; single-series bars
  also label each value.
- Up to eight categories. Grouped: up to four series, one value per category, with a legend.
- For horizontal bars, `xLabel` names the value axis; `valueLabel` wins when both are set.

## scatter-plot

Labelled observations on two labelled axes, with explicit bounds.

```yaml
layout: scatter-plot
xLabel: Timer
xBounds: [0, 10]
yLabel: Score
yBounds: [0, 100]
data:
  - { label: A, x: 2, y: 45 }
```

- Up to 30 points.

## probability-bars

The chance of each outcome, on a fixed 0–100% axis.

```yaml
layout: probability-bars
title: Udfald (illustrativt)
data:
  - { label: Lav, value: 0.2 }
  - { label: Mellem, value: 0.6 }
  - { label: Høj, value: 0.2 }
```

- Values are proportions summing to 1 (within 0.005) or percentage points summing to 100
  (within 0.5); any other total is an error.
- Say what the outcomes are and whether they are exhaustive and mutually exclusive.

## dot-and-whisker

An estimate per row with a low and high end.

```yaml
layout: dot-and-whisker
xLabel: Ændring (point)
yLabel: Gruppe
xBounds: [-5, 20]
uncertaintyLabel: 95% konfidensinterval
data:
  - { label: Gruppe A, low: 1, value: 6, high: 12 }
```

- Each row needs `low ≤ value ≤ high`, inside `xBounds`.
- `uncertaintyLabel` says what the interval is. Do not call it a confidence interval unless it is
  one.

## Text limits

- axis labels 50 · frame title 90 · subtitle 160 · eyebrow 60 · source 80
