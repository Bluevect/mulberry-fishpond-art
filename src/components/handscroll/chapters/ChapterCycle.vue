<script setup lang="ts">
import type { Chapter } from '@/data/chapters'

import ChapterShell from '../ChapterShell.vue'
import CycleCanvas from '../CycleCanvas.vue'

defineProps<{ chapter: Chapter; index: number; active?: boolean }>()
</script>

<template>
  <ChapterShell :chapter="chapter" :index="index" :active="active">
    <div class="ecology">
      <div class="ecology__heading">
        <span class="ecology__kicker">桑基鱼塘</span>
        <span class="ecology__rule" aria-hidden="true" />
        <span class="ecology__nodes">生态循环交互图</span>
        <span class="ecology__note">桑叶养蚕 · 蚕沙喂鱼 · 塘泥肥桑</span>
      </div>
      <CycleCanvas class="ecology__diagram" />
    </div>
  </ChapterShell>
</template>

<style scoped>
.ecology {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  gap: clamp(18px, 2.8vw, 48px);
  height: 100%;
  padding: clamp(26px, 4.8vh, 58px) clamp(28px, 3.6vw, 68px);
}

.ecology__heading {
  display: flex;
  align-items: flex-start;
  height: 100%;
  min-height: 0;
  padding: clamp(8px, 2vh, 24px) 0 clamp(36px, 7vh, 72px);
  box-sizing: border-box;
  overflow: hidden;
  font-family: var(--font-kai);
}

.ecology__kicker {
  font-size: clamp(1.3rem, 2.1vw, 2rem);
  letter-spacing: 0.2em;
  color: var(--ink);
  writing-mode: vertical-rl;
  text-orientation: upright;
}

.ecology__rule {
  width: 1px;
  height: clamp(72px, 13vh, 130px);
  margin: 1em 0.85em;
  background: var(--seal);
  opacity: 0.72;
}

.ecology__nodes {
  font-size: clamp(0.72rem, 0.9vw, 0.86rem);
  letter-spacing: 0.16em;
  color: var(--ink-soft);
  writing-mode: vertical-rl;
  text-orientation: upright;
}

.ecology__note {
  margin-left: clamp(8px, 0.9vw, 16px);
  font-size: clamp(0.68rem, 0.82vw, 0.78rem);
  letter-spacing: 0.12em;
  color: color-mix(in oklab, var(--ink-soft) 78%, transparent);
  writing-mode: vertical-rl;
  text-orientation: upright;
}

.ecology__diagram {
  min-width: 0;
  min-height: 0;
}

@media (max-width: 720px) {
  .ecology {
    gap: 12px;
    padding: 24px 20px 24px 12px;
  }

  .ecology__heading {
    padding-bottom: 32px;
  }
}
</style>
