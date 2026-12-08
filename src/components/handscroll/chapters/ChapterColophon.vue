<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'

import type { Chapter } from '@/data/chapters'

import ChapterShell from '../ChapterShell.vue'
import ChapterText from '../ChapterText.vue'

const text: readonly string[] = [
  '水盈与韧性——大汕岛渔业的生态回响。水会来，也会退；要留住的，不是某一季的收成，而是能恢复的那部分。',
  '保护桑基鱼塘，不是保存一个旧样子，而是留下一种会缓冲、能恢复的生产方式——它不只属于过去，也属于未来。',
  '愿塘水常盈，愿岛上有桑，愿每一次极端天气过去之后，都还有人愿意回到塘边，把塘重新养起来。',
]

const landscapeCanvas = ref<HTMLCanvasElement | null>(null)
let landscapeObserver: ResizeObserver | null = null

function paintClosingLandscape(): void {
  const canvas = landscapeCanvas.value
  if (canvas === null) return

  const bounds = canvas.getBoundingClientRect()
  if (bounds.width === 0 || bounds.height === 0) return

  const pixelRatio = Math.min(window.devicePixelRatio || 1, 2)
  canvas.width = Math.round(bounds.width * pixelRatio)
  canvas.height = Math.round(bounds.height * pixelRatio)

  const context = canvas.getContext('2d')
  if (context === null) return
  context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0)
  context.clearRect(0, 0, bounds.width, bounds.height)

  const color = getComputedStyle(canvas).getPropertyValue('--ink').trim()
  const hex = /^#([\da-f]{6})$/i.exec(color)?.[1] ?? '20271a'
  const red = Number.parseInt(hex.slice(0, 2), 16)
  const green = Number.parseInt(hex.slice(2, 4), 16)
  const blue = Number.parseInt(hex.slice(4, 6), 16)
  const ink = (opacity: number) => `rgba(${red}, ${green}, ${blue}, ${opacity})`
  const width = bounds.width
  const height = bounds.height

  const mist = context.createRadialGradient(width * 0.45, height * 0.48, 0, width * 0.45, height * 0.48, width * 0.62)
  mist.addColorStop(0, ink(0.045))
  mist.addColorStop(0.62, ink(0.018))
  mist.addColorStop(1, ink(0))
  context.fillStyle = mist
  context.fillRect(0, 0, width, height)

  context.fillStyle = ink(0.055)
  context.beginPath()
  context.moveTo(0, height * 0.52)
  context.quadraticCurveTo(width * 0.16, height * 0.4, width * 0.3, height * 0.49)
  context.quadraticCurveTo(width * 0.43, height * 0.36, width * 0.59, height * 0.5)
  context.quadraticCurveTo(width * 0.78, height * 0.34, width, height * 0.47)
  context.lineTo(width, height * 0.7)
  context.quadraticCurveTo(width * 0.78, height * 0.61, width * 0.57, height * 0.72)
  context.quadraticCurveTo(width * 0.32, height * 0.62, 0, height * 0.74)
  context.closePath()
  context.fill()

  context.fillStyle = ink(0.105)
  context.beginPath()
  context.moveTo(0, height * 0.72)
  context.quadraticCurveTo(width * 0.2, height * 0.66, width * 0.4, height * 0.71)
  context.quadraticCurveTo(width * 0.63, height * 0.77, width, height * 0.64)
  context.lineTo(width, height * 0.76)
  context.quadraticCurveTo(width * 0.62, height * 0.84, width * 0.35, height * 0.77)
  context.quadraticCurveTo(width * 0.16, height * 0.74, 0, height * 0.8)
  context.closePath()
  context.fill()

  const drawMulberry = (x: number, baseY: number, scale: number) => {
    context.save()
    context.translate(x, baseY)
    context.scale(scale, scale)
    context.strokeStyle = ink(0.23)
    context.lineWidth = 3
    context.lineCap = 'round'
    context.beginPath()
    context.moveTo(0, 0)
    context.quadraticCurveTo(-2, -24, 2, -48)
    context.moveTo(1, -29)
    context.quadraticCurveTo(-14, -40, -20, -52)
    context.moveTo(2, -38)
    context.quadraticCurveTo(16, -49, 19, -63)
    context.moveTo(-9, -41)
    context.quadraticCurveTo(-8, -52, -12, -58)
    context.moveTo(12, -48)
    context.quadraticCurveTo(8, -59, 10, -68)
    context.stroke()

    const leaves = [
      [-24, -55, 15, 8], [-13, -65, 16, 9], [0, -69, 17, 9],
      [14, -75, 17, 9], [25, -67, 14, 8], [-4, -56, 18, 9],
      [18, -57, 15, 8], [-27, -68, 12, 7], [7, -84, 14, 8],
    ] as const
    leaves.forEach(([leafX, leafY, leafWidth, leafHeight], index) => {
      context.fillStyle = ink(index % 3 === 0 ? 0.12 : 0.085)
      context.beginPath()
      context.ellipse(leafX, leafY, leafWidth, leafHeight, -0.22, 0, Math.PI * 2)
      context.fill()
    })
    context.restore()
  }

  drawMulberry(width * 0.19, height * 0.72, Math.min(width / 330, height / 390, 1.1))
  drawMulberry(width * 0.43, height * 0.75, Math.min(width / 430, height / 480, 0.82))

  context.save()
  context.strokeStyle = ink(0.14)
  context.lineWidth = 1
  for (let index = 0; index < 8; index += 1) {
    const y = height * (0.8 + index * 0.023)
    context.globalAlpha = 1 - index * 0.085
    context.beginPath()
    context.moveTo(width * (index % 2 === 0 ? 0.02 : 0.12), y)
    context.bezierCurveTo(width * 0.27, y - height * 0.018, width * 0.62, y + height * 0.018, width * 0.96, y - height * 0.006)
    context.stroke()
  }
  context.restore()

  context.save()
  context.strokeStyle = ink(0.2)
  context.lineWidth = 1.2
  context.beginPath()
  context.moveTo(width * 0.62, height * 0.24)
  context.quadraticCurveTo(width * 0.66, height * 0.2, width * 0.7, height * 0.24)
  context.moveTo(width * 0.72, height * 0.2)
  context.quadraticCurveTo(width * 0.76, height * 0.16, width * 0.8, height * 0.2)
  context.stroke()
  context.restore()
}

defineProps<{ chapter: Chapter; index: number; active?: boolean }>()

onMounted(() => {
  paintClosingLandscape()
  if (typeof ResizeObserver !== 'undefined' && landscapeCanvas.value?.parentElement) {
    landscapeObserver = new ResizeObserver(paintClosingLandscape)
    landscapeObserver.observe(landscapeCanvas.value.parentElement)
  }
})

onBeforeUnmount(() => {
  landscapeObserver?.disconnect()
  landscapeObserver = null
})
</script>

<template>
  <ChapterShell :chapter="chapter" :index="index" :active="active">
    <div class="colophon">
      <div class="colophon__landscape" aria-hidden="true">
        <canvas ref="landscapeCanvas" class="colophon__canvas" />
      </div>
      <div class="colophon__text-frame">
        <ChapterText class="colophon__text" title="水盈与韧性" :text="text" vertical />
      </div>
    </div>
  </ChapterShell>
</template>

<style scoped>
.colophon {
  position: relative;
  display: flex;
  justify-content: flex-end;
  align-items: center;
  height: 100%;
  padding: clamp(26px, 5vh, 58px) clamp(28px, 4vw, 72px) clamp(26px, 5vh, 58px)
    clamp(18px, 3vw, 52px);
}

.colophon__landscape {
  position: absolute;
  inset: 7% auto 7% 2%;
  width: 54%;
  overflow: hidden;
  pointer-events: none;
  mask-image: linear-gradient(90deg, #000 0%, #000 56%, transparent 100%);
}

.colophon__canvas {
  display: block;
  width: 100%;
  height: 100%;
}

.colophon__text-frame {
  position: relative;
  z-index: 1;
  width: min(480px, 100%);
  display: flex;
  justify-content: flex-end;
  margin-left: auto;
}

@media (max-width: 720px) {
  .colophon {
    padding-right: 42px;
    padding-left: 12px;
  }

  .colophon__text-frame {
    width: min(450px, 78%);
  }

  .colophon__landscape {
    inset: 10% auto 8% 0;
    width: 58%;
    mask-image: linear-gradient(90deg, #000 0%, #000 48%, transparent 100%);
  }
}
</style>
