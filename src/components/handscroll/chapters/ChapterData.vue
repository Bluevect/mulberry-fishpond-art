<script setup lang="ts">
import type { Chapter } from '@/data/chapters'

import ChapterShell from '../ChapterShell.vue'
import ClimateRiskChart from '../ClimateRiskChart.vue'

defineProps<{ chapter: Chapter; index: number; active?: boolean }>()
</script>

<template>
  <ChapterShell :chapter="chapter" :index="index" :active="active">
    <div class="data-chapter">
      <div class="data-chapter__heading" aria-label="灾情风险录">
        <span class="data-chapter__kicker">灾情风险录</span>
        <span class="data-chapter__rule" aria-hidden="true" />
        <span class="data-chapter__method">公开记录与风险推演</span>
      </div>
      <ClimateRiskChart class="data-chapter__chart" />
    </div>
  </ChapterShell>
</template>

<style scoped>
.data-chapter {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  gap: clamp(20px, 2.6vw, 46px);
  align-items: stretch;
  width: min(100%, var(--paper-w));
  height: 100%;
  margin-inline: auto;
  padding: clamp(28px, 5vh, 58px) clamp(28px, 3.6vw, 64px);
}

.data-chapter__heading {
  display: flex;
  align-items: flex-start;
  height: 100%;
  min-height: 0;
  padding: clamp(8px, 2vh, 24px) 0 clamp(36px, 7vh, 72px);
  box-sizing: border-box;
  overflow: hidden;
  font-family: var(--font-kai);
}

.data-chapter__kicker {
  font-size: clamp(1.3rem, 2.1vw, 2rem);
  letter-spacing: 0.2em;
  color: var(--ink);
  writing-mode: vertical-rl;
  text-orientation: upright;
}

.data-chapter__rule {
  width: 1px;
  height: clamp(72px, 13vh, 130px);
  margin: 1em 0.85em;
  background: var(--seal);
  opacity: 0.72;
}

.data-chapter__method {
  font-size: clamp(0.72rem, 0.9vw, 0.86rem);
  letter-spacing: 0.18em;
  color: var(--ink-soft);
  writing-mode: vertical-rl;
  text-orientation: upright;
}

.data-chapter__chart {
  min-width: 0;
  min-height: 0;
}

@media (max-width: 720px) {
  .data-chapter {
    grid-template-columns: minmax(0, 1fr);
    grid-template-rows: auto minmax(0, 1fr);
    gap: clamp(6px, 2vw, 12px);
    padding: clamp(14px, 3.5vw, 24px) clamp(14px, 4vw, 26px);
  }

  .data-chapter__heading {
    align-items: center;
    height: auto;
    min-height: 0;
    padding: 0;
    overflow: visible;
  }

  .data-chapter__kicker,
  .data-chapter__method {
    writing-mode: horizontal-tb;
    text-orientation: mixed;
  }

  .data-chapter__kicker {
    font-size: clamp(1rem, 4vw, 1.3rem);
    letter-spacing: 0.12em;
  }

  .data-chapter__rule {
    width: clamp(24px, 8vw, 48px);
    height: 1px;
    margin: 0 0.75em;
    flex: 0 0 auto;
  }

  .data-chapter__method {
    font-size: clamp(0.65rem, 2.2vw, 0.78rem);
    letter-spacing: 0.08em;
    white-space: nowrap;
  }

  .data-chapter__chart {
    width: 100%;
    height: 100%;
  }
}
</style>
