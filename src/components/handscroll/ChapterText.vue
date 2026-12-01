<script setup lang="ts">
/**
 * 正文大块：横排用于长篇说明，竖排用于卷尾题跋。
 *
 * 版式上刻意做成一块完整的纸：绢底、双层细边、投一点影，
 * 左上角压一道朱砂短线当题头；段落正常横排，首行缩进两个字。
 */
defineProps<{
  /** 段落数组：每一段渲染成一个自然段 */
  text: readonly string[]
  /** 题名；卷尾使用竖排题名 */
  title?: string
  /** 使用传统竖排，由右向左阅读 */
  vertical?: boolean
}>()
</script>

<template>
  <div class="chapter-text" :class="{ 'chapter-text--vertical': vertical }">
    <span class="chapter-text__accent" aria-hidden="true" />
    <h2 v-if="title" class="chapter-text__title">{{ title }}</h2>
    <div class="chapter-text__body">
      <p v-for="(paragraph, index) in text" :key="index" class="chapter-text__p">
        {{ paragraph }}
      </p>
    </div>
  </div>
</template>

<style scoped>
.chapter-text {
  position: relative;
  display: flex;
  flex-direction: column;
  padding: clamp(16px, 2.6vh, 34px) clamp(16px, 1.9vw, 36px);
  background: color-mix(in oklab, var(--paper) 93%, var(--silk));
  border: 1px solid color-mix(in oklab, var(--line) 62%, transparent);
  box-shadow:
    inset 0 0 0 5px color-mix(in oklab, var(--paper) 96%, transparent),
    inset 0 0 0 6px color-mix(in oklab, var(--line) 26%, transparent),
    0 3px 22px color-mix(in oklab, var(--ink) 12%, transparent);
  font-family: var(--font-kai);
  font-size: clamp(12px, 1.55vh, 17px);
  line-height: 2;
  letter-spacing: 0.02em;
  color: color-mix(in oklab, var(--ink) 90%, var(--ink-soft));
}

.chapter-text__body {
  display: flex;
  flex-direction: column;
  gap: 0.7em;
}

/* 题头：左上角一道朱砂短线，像题的签 */
.chapter-text__accent {
  position: absolute;
  top: 0;
  left: 0;
  width: clamp(28px, 4vw, 52px);
  height: 3px;
  background: var(--seal);
  opacity: 0.8;
}

.chapter-text__title {
  margin: 0;
  font-family: var(--font-kai);
  font-size: clamp(1.5rem, 2.5vw, 2.8rem);
  font-weight: 500;
  line-height: 1.4;
  letter-spacing: 0.14em;
  color: var(--ink);
}

.chapter-text__p {
  margin: 0;
  text-align: justify;
  text-indent: 2em;
}

/* 最后一段不缩进，收尾更干净 */
.chapter-text__p:last-child {
  text-indent: 0;
}

/* 卷尾题跋：从右向左成列，题名在最右，正文向左展开。 */
.chapter-text--vertical {
  display: block;
  width: min(100%, 680px);
  max-width: 100%;
  height: min(72vh, 660px);
  padding: clamp(28px, 4vh, 48px) clamp(22px, 2.4vw, 38px);
  box-sizing: border-box;
  overflow: hidden;
  writing-mode: vertical-rl;
  text-orientation: upright;
}

.chapter-text--vertical .chapter-text__accent {
  top: 0;
  left: auto;
  right: 0;
  width: 3px;
  height: clamp(52px, 9vh, 92px);
}

.chapter-text--vertical .chapter-text__title {
  margin: 0 0 0.9em;
  padding-top: 0.2em;
  font-size: clamp(1.8rem, 3.2vw, 3.4rem);
  letter-spacing: 0.18em;
}

.chapter-text--vertical .chapter-text__body {
  display: block;
  height: 100%;
  font-size: clamp(0.9rem, 1.22vw, 1.08rem);
  line-height: 1.95;
  letter-spacing: 0.08em;
}

.chapter-text--vertical .chapter-text__p {
  margin: 0;
  text-align: start;
  text-indent: 0;
}

.chapter-text--vertical .chapter-text__p + .chapter-text__p {
  margin-block-start: 1.25em;
}

@media (max-width: 720px) {
  .chapter-text--vertical {
    height: min(68vh, 560px);
    padding: 24px 46px 24px 22px;
  }

  .chapter-text--vertical .chapter-text__title {
    font-size: 1.38rem;
    letter-spacing: 0.14em;
  }

  .chapter-text--vertical .chapter-text__body {
    font-size: 0.88rem;
    line-height: 1.82;
    letter-spacing: 0.055em;
  }
}
</style>
