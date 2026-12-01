<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from 'vue'

interface WebkitFullscreenElement extends HTMLElement {
  webkitRequestFullscreen?: () => Promise<void> | void
}

interface WebkitFullscreenDocument extends Document {
  webkitFullscreenElement?: Element | null
  webkitExitFullscreen?: () => Promise<void> | void
}

const props = withDefaults(
  defineProps<{
    /** 手机端询问进入全屏前的等待时间（毫秒） */
    promptDelay?: number
  }>(),
  { promptDelay: 520 },
)

const active = ref(false)
const promptOpen = ref(false)
const notice = ref('')
const label = computed(() => (active.value ? '退出全屏' : '横屏全屏浏览'))

const buttonEl = ref<HTMLButtonElement | null>(null)
const promptPrimaryEl = ref<HTMLButtonElement | null>(null)
const promptSecondaryEl = ref<HTMLButtonElement | null>(null)

let noticeTimer: number | null = null
let promptTimer: number | null = null

function fullscreenDocument(): WebkitFullscreenDocument {
  return document as WebkitFullscreenDocument
}

function fullscreenElement(): Element | null {
  const doc = fullscreenDocument()
  return doc.fullscreenElement ?? doc.webkitFullscreenElement ?? null
}

function orientationApi(): ScreenOrientation | null {
  if (typeof screen === 'undefined') return null
  return (screen.orientation ?? null) as ScreenOrientation | null
}

function syncState(): void {
  active.value = fullscreenElement() !== null
}

function isMobileDevice(): boolean {
  if (typeof window === 'undefined') return false
  // 只按进入页面时的初始视口判断；短边能覆盖手机横竖屏，不误伤常见平板。
  return Math.min(window.innerWidth, window.innerHeight) <= 600
}

async function openPrompt(): Promise<void> {
  if (promptOpen.value) return
  promptOpen.value = true
  document.documentElement.dataset.fullscreenPrompt = 'open'
  await nextTick()
  promptPrimaryEl.value?.focus()
}

function closePrompt(restoreFocus = true): void {
  if (!promptOpen.value) return
  promptOpen.value = false
  delete document.documentElement.dataset.fullscreenPrompt
  if (restoreFocus) buttonEl.value?.focus()
}

function clearPromptTimer(): void {
  if (promptTimer === null) return
  window.clearTimeout(promptTimer)
  promptTimer = null
}

function chooseStandard(): void {
  closePrompt()
}

function chooseFullscreen(): void {
  closePrompt(false)
  void enterFullscreen()
}

function handlePromptKeydown(event: KeyboardEvent): void {
  if (event.key === 'Escape') {
    event.preventDefault()
    chooseStandard()
    return
  }

  if (event.key !== 'Tab') return
  const first = promptSecondaryEl.value
  const last = promptPrimaryEl.value
  if (first === null || last === null) return

  if (event.shiftKey && document.activeElement === first) {
    event.preventDefault()
    last.focus()
  } else if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault()
    first.focus()
  }
}

function showNotice(message: string): void {
  notice.value = message
  if (noticeTimer !== null) window.clearTimeout(noticeTimer)
  noticeTimer = window.setTimeout(() => {
    notice.value = ''
    noticeTimer = null
  }, 3600)
}

async function lockLandscape(): Promise<boolean> {
  const orientation = orientationApi()
  if (typeof orientation?.lock !== 'function') return false

  try {
    await orientation.lock('landscape')
    return true
  } catch {
    return false
  }
}

function unlockOrientation(): void {
  try {
    orientationApi()?.unlock?.()
  } catch {
    // 部分浏览器在退出全屏时已经自动解锁，这里只是尽力清理。
  }
}

async function enterFullscreen(): Promise<void> {
  const root = document.documentElement as WebkitFullscreenElement
  const request = root.requestFullscreen?.bind(root) ?? root.webkitRequestFullscreen?.bind(root)

  if (request === undefined) {
    showNotice('当前浏览器不支持自动横屏，请旋转手机后继续浏览。')
    return
  }

  try {
    await request()
    syncState()

    if (!(await lockLandscape())) {
      showNotice('已进入全屏，请横置手机浏览。')
    }
  } catch {
    showNotice('无法进入全屏，请检查浏览器的全屏权限。')
  }
}

async function exitFullscreen(): Promise<void> {
  unlockOrientation()
  const doc = fullscreenDocument()
  const exit = doc.exitFullscreen?.bind(doc) ?? doc.webkitExitFullscreen?.bind(doc)

  try {
    await exit?.()
  } finally {
    syncState()
  }
}

async function toggle(): Promise<void> {
  clearPromptTimer()
  if (active.value) await exitFullscreen()
  else await enterFullscreen()
}

onMounted(() => {
  syncState()
  document.addEventListener('fullscreenchange', syncState)
  document.addEventListener('webkitfullscreenchange', syncState as EventListener)

  if (isMobileDevice()) {
    promptTimer = window.setTimeout(() => {
      promptTimer = null
      if (active.value) return
      void openPrompt()
    }, props.promptDelay)
  }
})

onBeforeUnmount(() => {
  document.removeEventListener('fullscreenchange', syncState)
  document.removeEventListener('webkitfullscreenchange', syncState as EventListener)
  unlockOrientation()
  closePrompt(false)

  clearPromptTimer()
  if (noticeTimer !== null) window.clearTimeout(noticeTimer)
  noticeTimer = null
})
</script>

<template>
  <div class="fullscreen-control" :data-prompt-open="promptOpen">
    <button
      ref="buttonEl"
      class="fullscreen-control__button"
      type="button"
      :aria-label="label"
      :aria-pressed="active"
      :data-active="active"
      :tabindex="promptOpen ? -1 : undefined"
      :title="label"
      @click="toggle"
    >
      <svg
        v-if="!active"
        class="fullscreen-control__icon"
        viewBox="0 0 24 24"
        aria-hidden="true"
        focusable="false"
      >
        <path
          d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5"
          fill="none"
          stroke="currentColor"
          stroke-width="1.45"
          stroke-linecap="square"
        />
        <path
          d="M8.5 15.5h7v-7h-7z"
          fill="none"
          stroke="currentColor"
          stroke-width="1.25"
          opacity="0.72"
        />
      </svg>
      <svg
        v-else
        class="fullscreen-control__icon"
        viewBox="0 0 24 24"
        aria-hidden="true"
        focusable="false"
      >
        <path
          d="M9 4v5H4M15 4v5h5M20 15h-5v5M4 15h5v5"
          fill="none"
          stroke="currentColor"
          stroke-width="1.45"
          stroke-linecap="square"
        />
        <path
          d="M8.5 15.5h7v-7h-7z"
          fill="none"
          stroke="currentColor"
          stroke-width="1.25"
          opacity="0.72"
        />
      </svg>
    </button>

    <p v-if="notice" class="fullscreen-control__notice" role="status">
      {{ notice }}
    </p>

    <Transition name="fullscreen-prompt">
      <div
        v-if="promptOpen"
        class="fullscreen-prompt"
        role="presentation"
        @click.self="chooseStandard"
      >
        <section
          class="fullscreen-prompt__dialog"
          role="dialog"
          aria-modal="true"
          aria-labelledby="fullscreen-prompt-title"
          aria-describedby="fullscreen-prompt-copy"
          @keydown="handlePromptKeydown"
        >
          <span class="fullscreen-prompt__accent" aria-hidden="true" />
          <p class="fullscreen-prompt__eyebrow">长卷阅读</p>
          <h2 id="fullscreen-prompt-title" class="fullscreen-prompt__title">
            是否进入横屏全屏浏览？
          </h2>
          <p id="fullscreen-prompt-copy" class="fullscreen-prompt__copy">
            横屏全屏能让长卷展开得更完整，随时可以从右上角退出。
          </p>

          <div class="fullscreen-prompt__actions">
            <button
              ref="promptSecondaryEl"
              class="fullscreen-prompt__button fullscreen-prompt__button--quiet"
              type="button"
              @click="chooseStandard"
            >
              普通浏览
            </button>
            <button
              ref="promptPrimaryEl"
              class="fullscreen-prompt__button fullscreen-prompt__button--primary"
              type="button"
              @click="chooseFullscreen"
            >
              <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                <path
                  d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="1.5"
                  stroke-linecap="square"
                />
              </svg>
              进入全屏
            </button>
          </div>
        </section>
      </div>
    </Transition>
  </div>
</template>

<style scoped>
.fullscreen-control {
  position: fixed;
  top: max(clamp(12px, 2.6vh, 28px), calc(env(safe-area-inset-top) + 8px));
  right: max(clamp(12px, 2.6vw, 32px), calc(env(safe-area-inset-right) + 8px));
  z-index: 55;
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 8px;
  pointer-events: none;
}

.fullscreen-control[data-prompt-open='true'] {
  z-index: 90;
}

.fullscreen-control__button {
  display: grid;
  place-items: center;
  width: 44px;
  height: 44px;
  padding: 0;
  color: color-mix(in oklab, var(--ink) 82%, var(--ink-soft));
  background: color-mix(in oklab, var(--paper) 92%, var(--silk));
  border: 1px solid color-mix(in oklab, var(--line) 55%, transparent);
  border-radius: 2px;
  box-shadow: 0 2px 14px color-mix(in oklab, var(--ink) 22%, transparent);
  cursor: pointer;
  pointer-events: auto;
  touch-action: manipulation;
  opacity: 0.9;
  transition:
    opacity 200ms var(--ease-out-soft),
    box-shadow 200ms var(--ease-out-soft),
    background-color 200ms var(--ease-out-soft);
}

.fullscreen-control__button:hover,
.fullscreen-control__button:focus-visible {
  opacity: 1;
  box-shadow: 0 3px 20px color-mix(in oklab, var(--ink) 30%, transparent);
}

.fullscreen-control__button[data-active='true'] {
  color: color-mix(in oklab, var(--ink) 82%, var(--ink-soft));
  background: color-mix(in oklab, var(--paper) 92%, var(--silk));
  border-color: color-mix(in oklab, var(--line) 55%, transparent);
}

.fullscreen-control__icon {
  width: 23px;
  height: 23px;
}

.fullscreen-control__notice {
  width: max-content;
  max-width: min(260px, calc(100vw - 32px));
  padding: 0.55em 0.72em;
  font-family: var(--font-serif);
  font-size: 0.78rem;
  line-height: 1.55;
  letter-spacing: 0.02em;
  color: color-mix(in oklab, var(--ink) 88%, var(--ink-soft));
  background: color-mix(in oklab, var(--paper) 94%, var(--silk));
  border: 1px solid color-mix(in oklab, var(--line) 52%, transparent);
  box-shadow: 0 3px 18px color-mix(in oklab, var(--ink) 24%, transparent);
  pointer-events: none;
}

/* ---------------------------------------------------------------- 手机询问 */

.fullscreen-prompt {
  position: fixed;
  inset: 0;
  display: grid;
  place-items: center;
  padding:
    max(18px, env(safe-area-inset-top)) max(18px, env(safe-area-inset-right))
    max(18px, env(safe-area-inset-bottom)) max(18px, env(safe-area-inset-left));
  background: color-mix(in oklab, var(--void) 74%, transparent);
  backdrop-filter: blur(4px);
  pointer-events: auto;
}

.fullscreen-prompt__dialog {
  position: relative;
  width: min(390px, 100%);
  padding: clamp(22px, 4.8vw, 30px);
  color: color-mix(in oklab, var(--ink) 90%, var(--ink-soft));
  background:
    radial-gradient(
      122% 100% at 50% 0%,
      color-mix(in oklab, var(--paper) 92%, var(--silk)) 0%,
      var(--paper) 68%
    ),
    var(--paper);
  border: 1px solid color-mix(in oklab, var(--line) 62%, transparent);
  box-shadow:
    inset 0 0 0 5px color-mix(in oklab, var(--silk) 58%, transparent),
    inset 0 0 0 6px color-mix(in oklab, var(--line) 28%, transparent),
    0 24px 72px color-mix(in oklab, var(--void) 72%, transparent);
  outline: none;
}

.fullscreen-prompt__accent {
  position: absolute;
  top: 0;
  left: 0;
  width: 58px;
  height: 3px;
  background: var(--seal);
  opacity: 0.88;
}

.fullscreen-prompt__eyebrow {
  margin: 0 0 0.65em;
  font-family: var(--font-serif);
  font-size: 0.72rem;
  line-height: 1;
  letter-spacing: 0.22em;
  color: color-mix(in oklab, var(--seal) 84%, var(--ink));
}

.fullscreen-prompt__title {
  margin: 0 0 0.7em;
  font-family: var(--font-serif);
  font-size: clamp(1.12rem, 4.6vw, 1.36rem);
  font-weight: 600;
  letter-spacing: 0.06em;
}

.fullscreen-prompt__copy {
  margin: 0 0 1.35em;
  font-family: var(--font-serif);
  font-size: clamp(0.84rem, 3.4vw, 0.94rem);
  line-height: 1.85;
  letter-spacing: 0.02em;
  color: var(--ink-soft);
}

.fullscreen-prompt__actions {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
}

.fullscreen-prompt__button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.42em;
  min-height: 42px;
  padding: 0.58em 1em;
  font-family: var(--font-serif);
  font-size: 0.84rem;
  line-height: 1;
  letter-spacing: 0.08em;
  border-radius: 2px;
  cursor: pointer;
  touch-action: manipulation;
}

.fullscreen-prompt__button svg {
  width: 18px;
  height: 18px;
}

.fullscreen-prompt__button--quiet {
  color: color-mix(in oklab, var(--ink) 78%, var(--ink-soft));
  background: color-mix(in oklab, var(--paper) 92%, var(--silk));
  border: 1px solid color-mix(in oklab, var(--line) 50%, transparent);
}

.fullscreen-prompt__button--primary {
  color: color-mix(in oklab, var(--paper) 95%, var(--silk));
  background: var(--seal);
  border: 1px solid color-mix(in oklab, var(--seal) 72%, var(--ink));
}

.fullscreen-prompt__button:hover,
.fullscreen-prompt__button:focus-visible {
  filter: brightness(1.04);
}

.fullscreen-prompt-enter-active,
.fullscreen-prompt-leave-active {
  transition: opacity 220ms var(--ease-out-soft);
}

.fullscreen-prompt-enter-active .fullscreen-prompt__dialog,
.fullscreen-prompt-leave-active .fullscreen-prompt__dialog {
  transition:
    opacity 220ms var(--ease-out-soft),
    transform 300ms var(--ease-out-soft);
}

.fullscreen-prompt-enter-from,
.fullscreen-prompt-leave-to {
  opacity: 0;
}

.fullscreen-prompt-enter-from .fullscreen-prompt__dialog,
.fullscreen-prompt-leave-to .fullscreen-prompt__dialog {
  opacity: 0;
  transform: translateY(8px) scale(0.98);
}

@media (max-width: 420px) {
  .fullscreen-prompt__actions {
    flex-direction: column-reverse;
  }

  .fullscreen-prompt__button {
    width: 100%;
  }
}

@media (prefers-reduced-motion: reduce) {
  .fullscreen-control__button,
  .fullscreen-prompt-enter-active,
  .fullscreen-prompt-leave-active,
  .fullscreen-prompt-enter-active .fullscreen-prompt__dialog,
  .fullscreen-prompt-leave-active .fullscreen-prompt__dialog {
    transition: none;
  }
}
</style>
