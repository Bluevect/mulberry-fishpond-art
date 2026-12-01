<script setup lang="ts">
import type { Chapter } from '@/data/chapters'
import type { FieldNote } from '@/data/story'

import ChapterShell from '../ChapterShell.vue'
import CanvasScrollPainting from '../CanvasScrollPainting.vue'

defineProps<{ chapter: Chapter; index: number; active?: boolean }>()

const emit = defineEmits<{
  'open-note': [note: FieldNote]
}>()
</script>

<template>
  <ChapterShell :chapter="chapter" :index="index" :active="active">
    <div class="painting-chapter">
      <CanvasScrollPainting @open-note="emit('open-note', $event)" />
    </div>
  </ChapterShell>
</template>

<style scoped>
.painting-chapter {
  width: 100%;
  height: 100%;
  padding: clamp(8px, 1.08vw, 18px) 0;
}
</style>
