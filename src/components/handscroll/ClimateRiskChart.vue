<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'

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
const view = ref<'records' | 'scenario'>('records')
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
  const chartWidth = chartEl.value?.getBoundingClientRect().width ?? 0
  const narrowChart = chartWidth <= 520

  if (view.value === 'records') {
    const records = [
      { name: '养殖受灾面积', value: 87, displayValue: '13,054 公顷', scale: '刻度上限 15,000 公顷', context: '广东省 · 2023 年台风、洪涝', source: '2024 中国渔业统计年鉴' },
      { name: '水产品损失', value: 95, displayValue: '38,107 吨', scale: '刻度上限 40,000 吨', context: '广东省 · 2023 年台风、洪涝', source: '2024 中国渔业统计年鉴' },
      { name: '伦教累计雨量', value: 82, displayValue: '411.8 毫米', scale: '刻度上限 500 毫米', context: '顺德 · 2023 年 9 月 7—8 日', source: '南方+' },
      { name: '居民安全转移', value: 75, displayValue: '150 人', scale: '刻度上限 200 人', context: '大汕岛 · 2024 年 6 月防汛', source: '南方+' },
    ]

    return {
      animation: !reduced,
      animationDuration: 720,
      animationEasing: 'cubicOut',
      grid: {
        top: narrowChart ? 76 : 72,
        right: narrowChart ? 88 : 124,
        bottom: 42,
        left: narrowChart ? 88 : 112,
        containLabel: false,
      },
      title: {
        text: '公开灾情与应急记录',
        subtext: '广东省年度统计与地方事件 · 条形长度按各项独立刻度显示',
        left: 8,
        top: 4,
        textStyle: {
          color: ink,
          fontFamily: '魏晋楷体, STKaiti, KaiTi, serif',
          fontSize: narrowChart ? 17 : 20,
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
          fontSize: narrowChart ? 10 : 12,
        },
        formatter: (params: unknown) => {
          const point = Array.isArray(params) ? params[0] : params
          if (typeof point !== 'object' || point === null) return ''
          const data = 'data' in point ? point.data : null
          if (typeof data !== 'object' || data === null || !('context' in data)) return ''
          const fields = data as Record<string, unknown>
          const lines = ['name', 'displayValue', 'scale', 'context', 'source'].map((key) => {
            const value = fields[key]
            return typeof value === 'string' ? value : ''
          })
          return lines.filter(Boolean).join('<br/>')
        },
      },
      xAxis: {
        type: 'value',
        min: 0,
        max: 100,
        interval: 25,
        axisLabel: {
          color: inkSoft,
          fontFamily: '魏晋楷体, STKaiti, KaiTi, serif',
          fontSize: 10,
          formatter: '{value}%',
        },
        axisLine: { lineStyle: { color: line } },
        axisTick: { show: false },
        splitLine: { lineStyle: { color: line, type: 'dashed', opacity: 0.32 } },
      },
      yAxis: {
        type: 'category',
        data: records.map((record) => record.name),
        inverse: true,
        axisLabel: {
          color: inkSoft,
          fontFamily: '魏晋楷体, STKaiti, KaiTi, serif',
          fontSize: 12,
          margin: 16,
        },
        axisLine: { show: false },
        axisTick: { show: false },
      },
      series: [{
        type: 'bar',
        barMaxWidth: 26,
        data: records.map((record) => ({
          ...record,
          itemStyle: { color: seal, borderRadius: [0, 13, 13, 0], opacity: 0.9 },
          label: {
            show: true,
            position: 'right',
            distance: 10,
            formatter: record.displayValue,
            color: ink,
            fontFamily: 'Georgia, serif',
            fontSize: narrowChart ? 11 : 13,
          },
        })),
        showBackground: true,
        backgroundStyle: { color: 'rgba(128, 123, 101, 0.08)', borderRadius: 13 },
        emphasis: { itemStyle: { opacity: 1 } },
      }],
    }
  }

  return {
    animation: !reduced,
    animationDuration: 720,
    animationEasing: 'cubicOut',
    color: [seal, wash, inkSoft],
    grid: { top: 78, right: 24, bottom: 50, left: 54, containLabel: false },
    title: {
      text: '极端情境风险对照',
      subtext: '风险指数 / 0—100',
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

function selectView(nextView: 'records' | 'scenario'): void {
  view.value = nextView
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
  if (typeof ResizeObserver !== 'undefined') {
    observer = new ResizeObserver(resizeChart)
  }
  mountChart()
  if (chartEl.value !== null) observer?.observe(chartEl.value)
})

watch(view, async () => {
  await nextTick()
  observer?.disconnect()
  chart?.dispose()
  chart = null
  mountChart()
  if (chartEl.value !== null) observer?.observe(chartEl.value)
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
    <div class="climate-chart__views" role="tablist" aria-label="数据浏览方式">
      <button
        type="button"
        role="tab"
        :aria-selected="view === 'records'"
        :class="{ 'climate-chart__view--active': view === 'records' }"
        @click="selectView('records')"
      >
        公开记录
      </button>
      <button
        type="button"
        role="tab"
        :aria-selected="view === 'scenario'"
        :class="{ 'climate-chart__view--active': view === 'scenario' }"
        @click="selectView('scenario')"
      >
        风险情境
      </button>
    </div>

    <section
      v-if="view === 'records'"
      class="climate-chart__records"
      role="tabpanel"
      aria-label="公开记录条形图"
    >
      <div class="climate-chart__viewport" role="region" tabindex="0" aria-label="横向滚动查看公开记录图表">
        <div ref="chartEl" class="climate-chart__canvas" role="img" aria-label="公开灾情与应急记录条形图，显示广东省养殖受灾面积和水产品损失、伦教累计雨量与大汕岛居民转移人数。每项按独立刻度展示，数值标签标明单位。" />
      </div>
    </section>

    <section
      v-else
      class="climate-chart__scenario-panel"
      role="tabpanel"
      aria-label="风险情境示意图"
    >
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
      <div class="climate-chart__viewport" role="region" tabindex="0" aria-label="横向滚动查看风险情境图表">
        <div
          ref="chartEl"
          class="climate-chart__canvas"
          role="img"
          aria-label="常态、强降雨和复合灾害三种假设情境下的风险指数对照。研究示意值，不代表实测灾情或厄尔尼诺类型预测。"
        />
      </div>
      <p class="climate-chart__source">风险指数为相对值 · 用于情境间对照</p>
    </section>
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

.climate-chart__viewport {
  width: 100%;
  min-width: 0;
  min-height: 0;
  flex: 1;
  overflow-x: auto;
  overflow-y: hidden;
}
.climate-chart__canvas {
  width: 100%;
  min-width: 0;
  height: 100%;
  flex: 1;
}
.climate-chart__scenario-panel {
  display: flex;
  flex: 1;
  min-height: 0;
  flex-direction: column;
}

.climate-chart__views {
  position: relative;
  z-index: 2;
  align-self: flex-end;
  display: flex;
  gap: 4px;
  flex: 0 0 auto;
  margin: 0 2px 5px 0;
  padding: 3px;
  border: 1px solid color-mix(in oklab, var(--line) 36%, transparent);
  border-radius: 20px;
  background: color-mix(in oklab, var(--paper) 84%, transparent);
}
.climate-chart__views button {
  padding: 5px 12px;
  border: 0;
  border-radius: 16px;
  color: var(--ink-soft);
  background: transparent;
  font: 12px var(--font-kai);
  letter-spacing: 0.08em;
  cursor: pointer;
}
.climate-chart__views button.climate-chart__view--active {
  color: var(--paper);
  background: var(--ink-soft);
}
.climate-chart__records {
  display: flex;
  flex: 1;
  min-height: 0;
  flex-direction: column;
  justify-content: center;
  padding: clamp(26px, 4vh, 48px) clamp(10px, 1.8vw, 24px) 10px;
}
.climate-chart__filters {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 5px;
  margin: 0 4px 5px;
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
  .climate-chart__views button {
    padding: 4px 8px;
    font-size: 11px;
  }
  .climate-chart__viewport {
    overscroll-behavior-x: contain;
    touch-action: pan-x pan-y;
    scrollbar-color: color-mix(in oklab, var(--seal) 54%, transparent) transparent;
    scrollbar-width: thin;
  }
  .climate-chart__canvas {
    width: 640px;
    min-width: 640px;
    max-width: none;
    flex: none;
  }
  .climate-chart__filters {
    justify-content: flex-end;
    gap: 4px;
    margin: 0 4px 5px;
  }
  .climate-chart__filters button {
    padding: 3px 7px;
    font-size: 9px;
  }
}
</style>
