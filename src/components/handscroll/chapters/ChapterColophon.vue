<script setup lang="ts">
import type { Chapter } from '@/data/chapters'

import ChapterShell from '../ChapterShell.vue'
import ChapterText from '../ChapterText.vue'

const text: readonly string[] = [
  '水盈与韧性——大汕岛渔业的生态回响。水会来，也会退；要留住的，不是某一季的收成，而是能恢复的那部分。',
  '保护桑基鱼塘，不是保存一个旧样子，而是留下一种会缓冲、能恢复的生产方式——它不只属于过去，也属于未来。',
  '愿塘水常盈，愿岛上有桑，愿每一次极端天气过去之后，都还有人愿意回到塘边，把塘重新养起来。',
]

defineProps<{ chapter: Chapter; index: number; active?: boolean }>()
</script>

<template>
  <ChapterShell :chapter="chapter" :index="index" :active="active">
    <div class="colophon">
      <ChapterText class="colophon__text" title="水盈与韧性" :text="text" vertical />
    </div>
  </ChapterShell>
</template>

<style scoped>
.colophon {
  display: flex;
  justify-content: flex-end;
  align-items: center;
  height: 100%;
  padding: clamp(26px, 5vh, 58px) clamp(28px, 4vw, 72px) clamp(26px, 5vh, 58px)
    clamp(18px, 3vw, 52px);
}

.colophon__text {
  margin-left: auto;
}

@media (max-width: 720px) {
  .colophon {
    padding-right: 42px;
    padding-left: 12px;
  }
}
</style>
