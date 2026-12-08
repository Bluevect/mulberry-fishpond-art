<script setup lang="ts">
import { ref } from 'vue'
import { assetUrl } from '@/utils/assets'
import ReedBank from './ReedBank.vue'

const original = ref(false)
const failed = ref<number[]>([])
const scenes = [
  { file: '5.png', name: '水网环岛，塘基相依', position: '50% 58%' },
  { file: '1.png', name: '桑树与鱼塘', position: '50% 65%' },
  { file: '4.png', name: '桥梁穿过连片鱼塘', position: '50% 65%' },
  { file: '2.png', name: '江面渔船与远岸', position: '50% 62%' },
  { file: '3.jpg', name: '城市与江心绿洲', position: '52% 52%' },
]
</script>

<template>
  <div class="ink-landscape" :class="{ 'ink-landscape--original': original }">
    <svg class="ink-landscape__filters" aria-hidden="true">
      <defs>
        <filter
          id="landscape-ink"
          x="-3%"
          y="-3%"
          width="106%"
          height="106%"
          color-interpolation-filters="sRGB"
        >
          <feColorMatrix in="SourceGraphic" type="saturate" values="0" result="light" />
          <feGaussianBlur in="light" stdDeviation="1.3" result="wash" />
          <!-- 湿墨由实景明度铺开，暗边用邻域明度差勾出，亮处透出纸色。 -->
          <feComponentTransfer in="wash" result="pigment">
            <feFuncR type="table" tableValues=".035 .08 .19 .37 .62 .85 .97 1" />
            <feFuncG type="table" tableValues=".05 .12 .24 .43 .66 .87 .98 1" />
            <feFuncB type="table" tableValues=".055 .11 .22 .38 .59 .82 .95 1" />
          </feComponentTransfer>
          <feComposite
            in="light"
            in2="wash"
            operator="arithmetic"
            k2="2.4"
            k3="-2.4"
            k4="1"
            result="outline"
          />
          <feBlend in="pigment" in2="outline" mode="multiply" result="brush" />
          <feTurbulence
            type="fractalNoise"
            baseFrequency="0.06 0.12"
            numOctaves="3"
            seed="8"
            result="grain"
          />
          <feDisplacementMap
            in="brush"
            in2="grain"
            scale="4"
            xChannelSelector="R"
            yChannelSelector="G"
          />
        </filter>
      </defs>
    </svg>
    <div class="ink-landscape__panorama">
      <figure v-for="(scene, index) in scenes" :key="scene.file" class="ink-landscape__scene">
        <img
          v-if="!failed.includes(index)"
          :src="assetUrl(`/assets/mulberry-fishpond-${scene.file}`)"
          :alt="scene.name"
          :style="{ objectPosition: scene.position }"
          draggable="false"
          @error="failed.push(index)"
        />
        <span v-else class="ink-landscape__missing">{{ scene.name }} · 图片暂不可用</span>
      </figure>
    </div>
    <div class="ink-landscape__mist" aria-hidden="true" />
    <div class="ink-landscape__water" aria-hidden="true" />
    <ReedBank v-show="!original" class="ink-landscape__reeds" />
    <button
      class="ink-landscape__toggle"
      type="button"
      :aria-pressed="original"
      @click.stop="original = !original"
    >
      {{ original ? '返回水墨' : '对照实景' }} <span aria-hidden="true">◉</span>
    </button>
  </div>
</template>

<style scoped>
.ink-landscape {
  position: absolute;
  inset: 0;
  z-index: 1;
  overflow: hidden;
}
.ink-landscape__filters {
  position: absolute;
  width: 0;
  height: 0;
}
.ink-landscape__panorama {
  position: absolute;
  inset: 9% -3% 5%;
  display: flex;
  align-items: stretch;
}
.ink-landscape__scene {
  flex: 1 0 24%;
  margin-left: -5%;
  overflow: hidden;
  mask-image: linear-gradient(90deg, transparent, #000 14%, #000 84%, transparent);
}
.ink-landscape__scene:first-child {
  margin-left: 0;
}
.ink-landscape__scene img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  filter: url(#landscape-ink);
  mix-blend-mode: multiply;
  opacity: 0.96;
  transition: opacity 400ms;
}
.ink-landscape__panorama {
  mix-blend-mode: multiply;
  mask-image: linear-gradient(0deg, transparent, #000 18%, #000 75%, transparent);
}
.ink-landscape--original .ink-landscape__scene img {
  filter: none;
  opacity: 1;
}
.ink-landscape--original .ink-landscape__panorama {
  mix-blend-mode: normal;
}
.ink-landscape--original .ink-landscape__mist,
.ink-landscape--original .ink-landscape__water {
  visibility: hidden;
}
.ink-landscape__reeds {
  position: absolute;
  bottom: 4%;
  left: 1.5%;
  width: min(15%, 58vh);
  height: auto;
  mix-blend-mode: multiply;
  pointer-events: none;
}
.ink-landscape__mist {
  position: absolute;
  inset: 0;
  pointer-events: none;
  background: linear-gradient(
    180deg,
    var(--paper) 0%,
    transparent 30%,
    transparent 70%,
    var(--paper) 100%
  );
}
.ink-landscape__mist::after {
  content: '';
  position: absolute;
  inset: 18% -12%;
  background:
    radial-gradient(ellipse at 25% 45%, var(--paper), transparent 48%),
    radial-gradient(ellipse at 80% 18%, var(--paper), transparent 42%);
  opacity: 0.38;
  animation: ink-mist 24s ease-in-out infinite alternate;
}
.ink-landscape__water {
  position: absolute;
  inset: 60% 0 12%;
  pointer-events: none;
  background: repeating-linear-gradient(
    178deg,
    transparent 0 17px,
    #e9e5cd55 18px,
    transparent 19px 30px
  );
  opacity: 0.2;
  animation: ink-water 9s ease-in-out infinite alternate;
  mask-image: linear-gradient(90deg, transparent, #000 30%, transparent);
}
.ink-landscape__toggle {
  position: absolute;
  top: 5%;
  left: 4%;
  border: 1px solid #7d796844;
  padding: 9px 15px;
  color: var(--ink-soft);
  background: color-mix(in srgb, var(--paper) 88%, transparent);
  font: 13px var(--font-kai);
  letter-spacing: 0.18em;
  cursor: pointer;
}
.ink-landscape__toggle span {
  color: var(--seal);
  margin-left: 8px;
}
.ink-landscape__toggle:hover {
  border-color: var(--seal);
}
.ink-landscape__missing {
  display: grid;
  place-items: center;
  height: 100%;
  color: var(--ink-soft);
}
@keyframes ink-mist {
  to {
    transform: translateX(5%);
    opacity: 0.6;
  }
}
@keyframes ink-water {
  to {
    transform: translate(25px, 4px);
    opacity: 0.4;
  }
}
@media (prefers-reduced-motion: reduce) {
  .ink-landscape__mist::after,
  .ink-landscape__water {
    animation: none;
  }
}
</style>
