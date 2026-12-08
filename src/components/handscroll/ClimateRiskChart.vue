<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'

import { BarChart } from 'echarts/charts'
import {
  GridComponent,
  LegendComponent,
  TitleComponent,
  TooltipComponent,
} from 'echarts/components'
import * as echarts from 'echarts/core'
import { CanvasRenderer } from 'echarts/renderers'
import type { EChartsType } from 'echarts/core'

echarts.use([
  BarChart,
  GridComponent,
  LegendComponent,
  TitleComponent,
  TooltipComponent,
  CanvasRenderer,
])

const chartEl = ref<HTMLElement | null>(null)
const selectedMetric = ref('all')

let chart: EChartsType | null = null
let observer: ResizeObserver | null = null

const SCENARIOS = ['常态情境', '强降雨情境', '复合灾害情境']

const SERIES = [
  { name: '塘基漫溢', values: [24, 56, 84] },
  { name: '缺氧翻塘', values: [30, 51, 78] },
  { name: '补苗成本压力', values: [22, 48, 88] },
] as const

function cssColor(name: string, fallback: string): string {
  const element = chartEl.value
  if (element === null || typeof getComputedStyle === 'undefined') return fallback
  const value = getComputedStyle(element).getPropertyValue(name).trim()
  return value || fallback
}

function buildOption(): Record<string, unknown> {
  const ink = cssColor('--ink', '#20251f')
  const inkSoft = cssColor('--ink-soft', '#4b5349')
  const line = cssColor('--line', '#807b65')
  const paper = cssColor('--paper', '#d5cdb8')
  const seal = cssColor('--seal', '#a8342c')
  const wash = cssColor('--wash', '#5c6660')
  const visibleSeries =
    selectedMetric.value === 'all'
      ? SERIES
      : SERIES.filter((series) => series.name === selectedMetric.value)
  const reduced =
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches

  return {
    animation: !reduced,
    animationDuration: 720,
    animationEasing: 'cubicOut',
    color: [seal, wash, inkSoft],
    grid: { top: 78, right: 24, bottom: 50, left: 54, containLabel: false },
    title: {
      text: '极端情境风险对照',
      subtext: '风险指数 / 研究示意值',
      left: 8,
      top: 4,
      textStyle: {
        color: ink,
        fontFamily: '魏晋楷体, STKaiti, KaiTi, serif',
        fontSize: 20,
        fontWeight: 500,
      },
      subtextStyle: {
        color: inkSoft,
        fontFamily: '魏晋楷体, STKaiti, KaiTi, serif',
        fontSize: 11,
        letterSpacing: 2,
      },
    },
    tooltip: {
      trigger: 'axis',
      axisPointer: { type: 'shadow', shadowStyle: { color: 'rgba(75, 83, 73, 0.09)' } },
      backgroundColor: paper,
      borderColor: line,
      borderWidth: 1,
      textStyle: {
        color: ink,
        fontFamily: '魏晋楷体, STKaiti, KaiTi, serif',
        fontSize: 12,
      },
      valueFormatter: (value: unknown) => `${String(value)} / 100`,
    },
    legend: {
      top: 46,
      right: 14,
      itemWidth: 12,
      itemHeight: 7,
      textStyle: {
        color: inkSoft,
        fontFamily: '魏晋楷体, STKaiti, KaiTi, serif',
        fontSize: 11,
      },
    },
    xAxis: {
      type: 'category',
      data: SCENARIOS,
      axisTick: { show: false },
      axisLine: { lineStyle: { color: line } },
      axisLabel: {
        color: inkSoft,
        fontFamily: '魏晋楷体, STKaiti, KaiTi, serif',
        fontSize: 11,
        interval: 0,
      },
    },
    yAxis: {
      type: 'value',
      min: 0,
      max: 100,
      interval: 25,
      axisLabel: {
        color: inkSoft,
        fontFamily: '魏晋楷体, STKaiti, KaiTi, serif',
        fontSize: 10,
      },
      axisLine: { show: false },
      axisTick: { show: false },
      splitLine: { lineStyle: { color: line, type: 'dashed', opacity: 0.32 } },
    },
    series: visibleSeries.map((series, index) => ({
      name: series.name,
      type: 'bar',
      data: series.values,
      barMaxWidth: 24,
      barGap: '22%',
      itemStyle: {
        borderColor: index === 0 ? seal : inkSoft,
        borderWidth: 0,
        opacity: 0.88,
      },
      emphasis: {
        itemStyle: { opacity: 1 },
      },
    })),
  }
}

const metrics = computed(() => ['all', ...SERIES.map((series) => series.name)])
const metricLabel = (metric: string): string => (metric === 'all' ? '三项合览' : metric)

function selectMetric(metric: string): void {
  selectedMetric.value = metric
  chart?.setOption(buildOption(), { notMerge: true })
}

function mountChart(): void {
  const element = chartEl.value
  if (element === null || chart !== null) return

  const probe = document.createElement('canvas').getContext('2d')
  if (probe === null) return

  chart = echarts.init(element, undefined, { renderer: 'canvas' })
  chart.setOption(buildOption())
}

function resizeChart(): void {
  chart?.resize()
  chart?.setOption(buildOption())
}

onMounted(() => {
  mountChart()

  if (typeof ResizeObserver !== 'undefined') {
    observer = new ResizeObserver(resizeChart)
    if (chartEl.value !== null) observer.observe(chartEl.value)
  }
})

onBeforeUnmount(() => {
  observer?.disconnect()
  observer = null
  chart?.dispose()
  chart = null
})
</script>

<template>
  <div class="climate-chart">
    <div class="climate-chart__filters" role="group" aria-label="聚焦查看风险指标">
      <button
        v-for="metric in metrics"
        :key="metric"
        type="button"
        class="climate-chart__filter"
        :aria-pressed="selectedMetric === metric"
        :class="{ 'climate-chart__filter--active': selectedMetric === metric }"
        @click="selectMetric(metric)"
      >
        {{ metricLabel(metric) }}
      </button>
    </div>
    <div
      ref="chartEl"
      class="climate-chart__canvas"
      role="img"
      aria-label="常态、强降雨和复合灾害三种假设情境下的风险指数对照。研究示意值，不代表实测灾情或厄尔尼诺类型预测。"
    />
    <p class="climate-chart__source">研究示意值 · 非实测或预测 · 气象与灾损数据来源待补</p>
  </div>
</template>

<style scoped>
.climate-chart {
  position: relative;
  display: flex;
  flex-direction: column;
  width: 100%;
  height: 100%;
  min-height: 0;
  padding: clamp(10px, 1.5vw, 22px);
  background:
    linear-gradient(
      90deg,
      color-mix(in oklab, var(--seal) 12%, transparent) 0 2px,
      transparent 2px
    ),
    radial-gradient(
      120% 100% at 46% 0,
      color-mix(in oklab, var(--paper) 92%, white) 0,
      var(--paper) 68%,
      color-mix(in oklab, var(--paper-deep) 56%, var(--paper)) 100%
    );
  border: 1px solid color-mix(in oklab, var(--line) 48%, transparent);
  box-shadow:
    inset 0 0 0 7px color-mix(in oklab, var(--silk) 48%, transparent),
    inset 0 0 0 8px color-mix(in oklab, var(--line) 24%, transparent),
    0 12px 44px color-mix(in oklab, var(--ink) 14%, transparent);
}

.climate-chart__canvas {
  width: 100%;
  min-height: 0;
  flex: 1;
}

.climate-chart__filters {
  position: absolute;
  z-index: 1;
  top: clamp(58px, 6vh, 76px);
  left: clamp(64px, 8vw, 106px);
  right: 12px;
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 5px;
}
.climate-chart__filters button {
  padding: 4px 9px;
  border: 1px solid color-mix(in oklab, var(--line) 40%, transparent);
  border-radius: 20px;
  color: var(--ink-soft);
  background: color-mix(in oklab, var(--paper) 82%, transparent);
  font: 11px var(--font-kai);
  letter-spacing: 0.08em;
  cursor: pointer;
  transition:
    background 180ms,
    border-color 180ms,
    color 180ms;
}
.climate-chart__filters button:hover,
.climate-chart__filters button.climate-chart__filter--active {
  border-color: var(--seal);
  color: var(--seal);
  background: color-mix(in oklab, var(--paper) 96%, white);
}

.climate-chart__source {
  margin-top: 4px;
  padding-right: 8px;
  font-family: var(--font-kai);
  font-size: clamp(0.64rem, 0.8vw, 0.76rem);
  line-height: 1.5;
  letter-spacing: 0.1em;
  text-align: right;
  color: color-mix(in oklab, var(--ink-soft) 72%, transparent);
}

@media (max-width: 720px) {
  .climate-chart__filters {
    top: 60px;
    left: 10px;
    justify-content: flex-start;
  }
  .climate-chart__filters button {
    padding: 3px 6px;
    font-size: 10px;
  }
}
</style>
