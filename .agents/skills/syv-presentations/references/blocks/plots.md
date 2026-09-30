# Plot blocks

Four raw-data layouts ship with `@syv/slidev-blocks`; each uses `SlideFrame`, Syv semantic tokens, and editor metadata. Put numeric values in frontmatter—never CSS percentages. Keep units and whether figures are illustrative in labels/subtitles.

## `bar-chart`

Vertical bars are the default; set `variant: horizontal` for horizontal bars or `variant: grouped` for side-by-side series.

```yaml
layout: bar-chart
variant: grouped
title: Illustrative totals
xLabel: Month
valueLabel: Count (illustrative)
data:
  - { label: Jan, value: 10 }
  - { label: Feb, value: 14 }
series:
  - name: A
    values: [10, 14]
  - name: B
    values: [7, 11]
```

Values are raw non-negative numbers. Bars share one scale starting at zero and show numeric ticks; single-series bars also label each value. Grouped series must have one value per category and use a legend. Categories are limited to eight and grouped series to four. For horizontal bars, `xLabel` names the value axis (`valueLabel` takes precedence if both are set).

## `scatter-plot`

Requires explicit bounds that contain every point, preventing misleading auto-cropped axes. Provide labeled axes and labeled observations.

```yaml
layout: scatter-plot
xLabel: Hours
xBounds: [0, 10]
yLabel: Score
yBounds: [0, 100]
data:
  - { label: A, x: 2, y: 45 }
```

## `probability-bars`

Values must be non-negative finite proportions summing to 1 (within 0.005) or percentage points summing to 100 (within 0.5). The block converts either accepted form to a fixed 0–100% axis, labels bars and ticks as percentages, and shows a validation error for any other total. State what the outcomes represent and whether they are exhaustive and mutually exclusive.

```yaml
layout: probability-bars
title: Illustrative forecast
data:
  - { label: Low, value: 0.2 }
  - { label: Mid, value: 0.6 }
  - { label: High, value: 0.2 }
```

## `dot-and-whisker`

Each dot is an estimate with low/high endpoints. Always give the interval meaning (for example, `95% confidence interval`); do not imply the interval is a confidence interval unless it is one. Explicit `xBounds` must contain all endpoints.

```yaml
layout: dot-and-whisker
xLabel: Change (points)
yLabel: Group
xBounds: [-5, 20]
uncertaintyLabel: 95% confidence interval
data:
  - { label: Group A, low: 1, value: 6, high: 12 }
```

Scatter bounds use explicit `xBounds` and `yBounds`; dot-and-whisker bounds use explicit `xBounds`. All bounds are `[min, max]` pairs. Missing, malformed or out-of-range data yields a visible in-slide plot validation error rather than a broken chart.
