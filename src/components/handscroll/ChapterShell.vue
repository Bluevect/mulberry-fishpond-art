<script setup lang="ts">
import { computed, type CSSProperties } from 'vue'

import type { Chapter } from '@/data/chapters'

/**
 * 一页长卷的外壳：宽度与当前章节状态。
 *
 * 里面留一个空槽——每一页的排版由各自的版式组件决定，
 * 这层只负责所有页都必须一致的「卷」的骨架。
 */
const props = defineProps<{
  chapter: Chapter
  index: number
  active?: boolean
}>()

/** 章节宽度交给 CSS：--chapter-span 是叙事节奏的唯一来源。 */
const chapterStyle = computed<CSSProperties>(() => ({
  '--chapter-span': `${props.chapter.span}`,
}))
</script>

<template>
  <section
    class="chapter"
    :class="{ 'chapter--active': active }"
    :style="chapterStyle"
    :data-chapter="chapter.id"
    :data-index="index"
  >
    <div class="chapter__inner">
      <slot />
    </div>
  </section>
</template>

<style scoped>
.chapter {
  position: relative;
  flex: 0 0 auto;
  width: max(calc(var(--chapter-span, 100) * 1vw), 640px);
  height: 100%;
  overflow: hidden;
  opacity: 0.94;
  transition: opacity 620ms var(--ease-out-soft);
}

.chapter--active {
  opacity: 1;
}

/* 版式只在这个盒子里自由发挥 */
.chapter__inner {
  position: absolute;
  inset: 0;
}

@media (prefers-reduced-motion: reduce) {
  .chapter {
    transition: none;
  }
}
</style>
