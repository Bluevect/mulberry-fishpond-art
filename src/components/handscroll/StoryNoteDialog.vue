<script setup lang="ts">
import { nextTick, onBeforeUnmount, ref, watch } from 'vue'

import type { FieldNote } from '@/data/story'

const props = defineProps<{ note: FieldNote | null }>()

const emit = defineEmits<{
  close: []
}>()

const dialogEl = ref<HTMLElement | null>(null)
const closeEl = ref<HTMLButtonElement | null>(null)

let returnFocusTo: HTMLElement | null = null

function close(): void {
  emit('close')
}

function handleKeydown(event: KeyboardEvent): void {
  if (event.key === 'Escape') {
    event.preventDefault()
    close()
    return
  }

  if (event.key === 'Tab') {
    event.preventDefault()
    if (document.activeElement === closeEl.value) dialogEl.value?.focus()
    else closeEl.value?.focus()
  }
}

watch(
  () => props.note,
  async (note) => {
    if (typeof window === 'undefined') return

    if (note !== null) {
      returnFocusTo = document.activeElement instanceof HTMLElement ? document.activeElement : null
      window.addEventListener('keydown', handleKeydown)
      await nextTick()
      closeEl.value?.focus()
      return
    }

    window.removeEventListener('keydown', handleKeydown)
    returnFocusTo?.focus()
    returnFocusTo = null
  },
  { immediate: true },
)

onBeforeUnmount(() => {
  if (typeof window !== 'undefined') window.removeEventListener('keydown', handleKeydown)
})
</script>

<template>
  <Transition name="field-note">
    <div
      v-if="note"
      class="field-note"
      role="presentation"
      @click.self="close"
      @wheel.prevent
      @touchmove.prevent
    >
      <article
        ref="dialogEl"
        class="field-note__paper"
        role="dialog"
        aria-modal="true"
        aria-labelledby="field-note-title"
        tabindex="-1"
      >
        <button
          ref="closeEl"
          class="field-note__close"
          type="button"
          aria-label="关闭说明"
          @click="close"
        >
          <span class="field-note__close-mark" aria-hidden="true" />
        </button>

        <span class="field-note__mark" aria-hidden="true">{{ note.marker }}</span>
        <p class="field-note__kicker">{{ note.kicker }}</p>
        <h2 id="field-note-title" class="field-note__title">{{ note.title }}</h2>
        <p class="field-note__body">{{ note.body }}</p>
      </article>
    </div>
  </Transition>
</template>

<style scoped>
.field-note {
  position: fixed;
  inset: 0;
  z-index: 100;
  display: grid;
  place-items: center;
  padding: clamp(16px, 4vw, 52px);
  background: color-mix(in oklab, var(--void) 84%, transparent);
  backdrop-filter: blur(4px);
}

.field-note__paper {
  position: relative;
  width: min(560px, 100%);
  padding: clamp(36px, 6vw, 68px) clamp(28px, 6vw, 64px);
  background:
    linear-gradient(
      90deg,
      transparent 0,
      transparent 94%,
      color-mix(in oklab, var(--seal) 10%, transparent) 94%,
      transparent 94.6%
    ),
    radial-gradient(
      120% 100% at 50% 0,
      color-mix(in oklab, var(--paper) 94%, white) 0,
      var(--paper) 66%,
      color-mix(in oklab, var(--paper-deep) 62%, var(--paper)) 100%
    );
  border: 1px solid color-mix(in oklab, var(--line) 54%, transparent);
  box-shadow:
    inset 0 0 0 8px color-mix(in oklab, var(--silk) 52%, transparent),
    inset 0 0 0 9px color-mix(in oklab, var(--line) 32%, transparent),
    0 28px 90px color-mix(in oklab, var(--void) 72%, transparent);
  outline: none;
}

.field-note__mark {
  position: absolute;
  top: clamp(18px, 3vw, 28px);
  left: clamp(18px, 3vw, 28px);
  display: grid;
  place-items: center;
  width: 32px;
  aspect-ratio: 1;
  font-family: var(--font-kai);
  font-size: 0.86rem;
  color: color-mix(in oklab, var(--paper) 92%, white);
  background: var(--seal);
  border-radius: 50%;
}

.field-note__kicker {
  margin: 2em 0 1.1em;
  font-family: var(--font-kai);
  font-size: clamp(0.78rem, 1.5vw, 0.92rem);
  letter-spacing: 0.28em;
  color: var(--seal);
}

.field-note__title {
  margin: 0 0 1.2em;
  font-family: var(--font-kai);
  font-size: clamp(1.35rem, 3.4vw, 2.1rem);
  font-weight: 500;
  line-height: 1.55;
  letter-spacing: 0.08em;
  color: var(--ink);
}

.field-note__title::after {
  content: '';
  display: block;
  width: 4.5em;
  height: 2px;
  margin-top: 0.8em;
  background: var(--seal);
  opacity: 0.72;
}

.field-note__body {
  margin: 0;
  font-family: var(--font-kai);
  font-size: clamp(0.94rem, 1.8vw, 1.08rem);
  line-height: 2.1;
  letter-spacing: 0.05em;
  color: color-mix(in oklab, var(--ink) 82%, var(--ink-soft));
}

.field-note__close {
  position: absolute;
  top: 12px;
  right: 12px;
  display: grid;
  place-items: center;
  width: 34px;
  aspect-ratio: 1;
  padding: 0;
  border: 0;
  border-radius: 2px;
  background: var(--seal);
  cursor: pointer;
}

.field-note__close-mark {
  position: relative;
  width: 13px;
  aspect-ratio: 1;
}

.field-note__close-mark::before,
.field-note__close-mark::after {
  content: '';
  position: absolute;
  top: 50%;
  left: 0;
  width: 100%;
  height: 1px;
  background: var(--paper);
}

.field-note__close-mark::before {
  transform: rotate(45deg);
}

.field-note__close-mark::after {
  transform: rotate(-45deg);
}

.field-note-enter-active,
.field-note-leave-active {
  transition: opacity 220ms var(--ease-out-soft);
}

.field-note-enter-active .field-note__paper,
.field-note-leave-active .field-note__paper {
  transition:
    transform 300ms var(--ease-out-soft),
    opacity 220ms var(--ease-out-soft);
}

.field-note-enter-from,
.field-note-leave-to {
  opacity: 0;
}

.field-note-enter-from .field-note__paper,
.field-note-leave-to .field-note__paper {
  transform: translateY(10px) rotate(-0.4deg);
  opacity: 0;
}

@media (prefers-reduced-motion: reduce) {
  .field-note,
  .field-note__paper {
    transition: none;
  }
}
</style>
