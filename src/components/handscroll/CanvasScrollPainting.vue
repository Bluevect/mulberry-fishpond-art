<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'

import { paintingHotspots, type FieldNote, type PaintingHotspot } from '@/data/story'
import { assetUrl } from '@/utils/assets'

const emit = defineEmits<{
  'open-note': [note: FieldNote]
}>()

const rootEl = ref<HTMLElement | null>(null)
const canvasEl = ref<HTMLCanvasElement | null>(null)

const IMAGE_SOURCES = [
  assetUrl('/assets/mulberry-fishpond-2.jpg'),
  assetUrl('/assets/mulberry-fishpond-1.jpg'),
  assetUrl('/assets/mulberry-fishpond-3.jpg'),
] as const

interface PanelSpec {
  source: number
  left: number
  right: number
  focusX: number
  focusY: number
}

const PANELS: readonly PanelSpec[] = [
  { source: 0, left: 0, right: 0.44, focusX: 0.54, focusY: 0.58 },
  { source: 1, left: 0.37, right: 0.77, focusX: 0.52, focusY: 0.54 },
  { source: 2, left: 0.7, right: 1, focusX: 0.5, focusY: 0.48 },
]

const images: Array<HTMLImageElement | null> = IMAGE_SOURCES.map(() => null)

let frameHandle: number | null = null
let resizeObserver: ResizeObserver | null = null

function cssColor(name: string, fallback: string): string {
  const root = rootEl.value
  if (root === null || typeof getComputedStyle === 'undefined') return fallback
  const value = getComputedStyle(root).getPropertyValue(name).trim()
  return value || fallback
}

function parseColor(
  value: string,
  fallback: readonly [number, number, number],
): [number, number, number] {
  const match = value.match(/^#([\da-f]{6})$/i)
  if (match?.[1] === undefined) return [...fallback]
  const hex = match[1]
  return [
    Number.parseInt(hex.slice(0, 2), 16),
    Number.parseInt(hex.slice(2, 4), 16),
    Number.parseInt(hex.slice(4, 6), 16),
  ]
}

function requestFrame(callback: () => void): number {
  if (typeof requestAnimationFrame === 'function') return requestAnimationFrame(callback)
  return setTimeout(callback, 16) as unknown as number
}

function cancelFrame(handle: number): void {
  if (typeof cancelAnimationFrame === 'function') {
    cancelAnimationFrame(handle)
    return
  }
  clearTimeout(handle as unknown as ReturnType<typeof setTimeout>)
}

function scheduleDraw(): void {
  if (frameHandle !== null) cancelFrame(frameHandle)
  frameHandle = requestFrame(() => {
    frameHandle = null
    drawPainting()
  })
}

function loadImages(): void {
  if (typeof Image === 'undefined') return

  IMAGE_SOURCES.forEach((src, index) => {
    const image = new Image()
    image.decoding = 'async'
    image.onload = () => {
      images[index] = image
      scheduleDraw()
    }
    image.onerror = () => {
      images[index] = null
    }
    image.src = src
  })
}

function drawImageCover(
  context: CanvasRenderingContext2D,
  image: HTMLImageElement,
  width: number,
  height: number,
  focusX: number,
  focusY: number,
): void {
  const sourceWidth = image.naturalWidth || image.width
  const sourceHeight = image.naturalHeight || image.height
  if (sourceWidth <= 0 || sourceHeight <= 0) return

  const scale = Math.max(width / sourceWidth, height / sourceHeight)
  const drawWidth = sourceWidth * scale
  const drawHeight = sourceHeight * scale
  const x = (width - drawWidth) * focusX
  const y = (height - drawHeight) * focusY
  context.drawImage(image, x, y, drawWidth, drawHeight)
}

function stylizePanel(context: CanvasRenderingContext2D, width: number, height: number): void {
  if (width <= 0 || height <= 0) return

  let pixels: ImageData
  try {
    pixels = context.getImageData(0, 0, width, height)
  } catch {
    return
  }

  const paper = parseColor(cssColor('--paper', '#d5cdb8'), [213, 205, 184])
  const ink = parseColor(cssColor('--ink', '#20251f'), [32, 37, 31])
  const wash = parseColor(cssColor('--wash', '#5c6660'), [92, 102, 96])
  const data = pixels.data
  const luma = new Uint8ClampedArray(width * height)

  for (let index = 0, pixel = 0; index < data.length; index += 4, pixel += 1) {
    const red = data[index] ?? 0
    const green = data[index + 1] ?? 0
    const blue = data[index + 2] ?? 0
    luma[pixel] = Math.round(0.299 * red + 0.587 * green + 0.114 * blue)
  }

  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const pixel = y * width + x
      const index = pixel * 4
      const light = luma[pixel] ?? 0
      const left = x > 0 ? (luma[pixel - 1] ?? light) : light
      const up = y > 0 ? (luma[pixel - width] ?? light) : light
      const edge = Math.min(1, (Math.abs(light - left) + Math.abs(light - up)) / 118)
      const shade = (light / 255) ** 1.16
      const sourceRed = data[index] ?? 0
      const sourceGreen = data[index + 1] ?? 0
      const sourceBlue = data[index + 2] ?? 0
      const grain = ((x * 17 + y * 29 + x * y) % 13) - 6

      let red = ink[0] + shade * (paper[0] - ink[0])
      let green = ink[1] + shade * (paper[1] - ink[1])
      let blue = ink[2] + shade * (paper[2] - ink[2])

      red = red * 0.82 + sourceRed * 0.12 + wash[0] * 0.06
      green = green * 0.82 + sourceGreen * 0.12 + wash[1] * 0.06
      blue = blue * 0.82 + sourceBlue * 0.12 + wash[2] * 0.06

      const edgeInk = 1 - edge * 0.42
      data[index] = Math.max(0, Math.min(255, Math.round(((red + grain) * edgeInk) / 5) * 5))
      data[index + 1] = Math.max(0, Math.min(255, Math.round(((green + grain) * edgeInk) / 5) * 5))
      data[index + 2] = Math.max(0, Math.min(255, Math.round(((blue + grain) * edgeInk) / 5) * 5))
    }
  }

  context.putImageData(pixels, 0, 0)
}

function fadePanelEdges(context: CanvasRenderingContext2D, width: number): void {
  const gradient = context.createLinearGradient(0, 0, width, 0)
  gradient.addColorStop(0, 'rgba(0, 0, 0, 0)')
  gradient.addColorStop(0.09, 'rgba(0, 0, 0, 1)')
  gradient.addColorStop(0.91, 'rgba(0, 0, 0, 1)')
  gradient.addColorStop(1, 'rgba(0, 0, 0, 0)')

  context.globalCompositeOperation = 'destination-in'
  context.fillStyle = gradient
  context.fillRect(0, 0, width, context.canvas.height)
  context.globalCompositeOperation = 'source-over'
}

function drawFallback(context: CanvasRenderingContext2D, width: number, height: number): void {
  const paper = cssColor('--paper', '#d5cdb8')
  const line = cssColor('--line', '#807b65')
  const wash = cssColor('--wash', '#5c6660')

  context.fillStyle = paper
  context.fillRect(0, 0, width, height)

  context.globalAlpha = 0.22
  context.strokeStyle = line
  context.lineWidth = Math.max(1, width / 1800)
  for (let index = 0; index < 22; index += 1) {
    const y = height * (0.38 + index * 0.018)
    context.beginPath()
    context.moveTo(width * 0.04, y)
    context.bezierCurveTo(
      width * 0.26,
      y - height * 0.04,
      width * 0.56,
      y + height * 0.035,
      width * 0.96,
      y,
    )
    context.stroke()
  }

  const mist = context.createLinearGradient(0, 0, width, 0)
  mist.addColorStop(0, 'transparent')
  mist.addColorStop(0.3, wash)
  mist.addColorStop(0.56, 'transparent')
  mist.addColorStop(0.8, wash)
  mist.addColorStop(1, 'transparent')
  context.globalAlpha = 0.08
  context.fillStyle = mist
  context.fillRect(0, 0, width, height)
  context.globalAlpha = 1
}

function drawAtmosphere(context: CanvasRenderingContext2D, width: number, height: number): void {
  const wash = cssColor('--wash', '#5c6660')
  const seal = cssColor('--seal', '#a8342c')
  const line = cssColor('--line', '#807b65')

  const sky = context.createLinearGradient(0, 0, 0, height)
  sky.addColorStop(0, 'rgba(255, 250, 232, 0.16)')
  sky.addColorStop(0.6, 'transparent')
  sky.addColorStop(1, 'rgba(47, 55, 46, 0.16)')
  context.fillStyle = sky
  context.fillRect(0, 0, width, height)

  context.globalAlpha = 0.16
  context.strokeStyle = wash
  context.lineWidth = Math.max(1, width / 2300)
  for (let band = 0; band < 7; band += 1) {
    const y = height * (0.18 + band * 0.105)
    context.beginPath()
    context.moveTo(0, y)
    for (let x = 0; x <= width; x += width / 16) {
      context.lineTo(x, y + Math.sin(x / 180 + band * 1.7) * height * 0.012)
    }
    context.stroke()
  }

  context.globalAlpha = 0.11
  context.strokeStyle = line
  for (let index = 0; index < 150; index += 1) {
    const x = ((index * 977) % width) + ((index * 37) % 19)
    const y = (index * 613) % height
    const length = 6 + ((index * 11) % 26)
    context.beginPath()
    context.moveTo(x, y)
    context.lineTo(x + length, y + Math.sin(index) * 2)
    context.stroke()
  }

  context.globalAlpha = 0.5
  context.fillStyle = seal
  context.fillRect(width - width * 0.026, height * 0.82, width * 0.0035, width * 0.0035)
  context.globalAlpha = 1
}

function pseudoRandom(seed: number): number {
  const value = Math.sin(seed * 12.9898) * 43758.5453
  return value - Math.floor(value)
}

function drawBrushwork(context: CanvasRenderingContext2D, width: number, height: number): void {
  const ink = cssColor('--ink', '#20251f')
  const wash = cssColor('--wash', '#5c6660')
  const line = cssColor('--line', '#807b65')

  context.save()
  context.globalCompositeOperation = 'multiply'

  // 远山只留一层薄影，让三段不同的实景共用一条地平线。
  context.globalAlpha = 0.1
  context.fillStyle = wash
  context.beginPath()
  context.moveTo(0, height * 0.58)
  for (let x = 0; x <= width; x += width / 18) {
    const ripple = Math.sin(x / 270) * height * 0.035 + Math.cos(x / 530) * height * 0.026
    context.lineTo(x, height * 0.49 + ripple)
  }
  context.lineTo(width, height * 0.72)
  context.lineTo(0, height * 0.72)
  context.closePath()
  context.fill()

  // 水纹与塘基：疏密不同的长线，把照片细节收进笔触里。
  context.strokeStyle = ink
  for (let band = 0; band < 24; band += 1) {
    const baseY = height * (0.54 + band * 0.012)
    const offset = pseudoRandom(band + 3) * width
    context.globalAlpha = 0.08 + pseudoRandom(band + 8) * 0.08
    context.lineWidth = Math.max(1, width / (1500 + pseudoRandom(band) * 1600))
    context.beginPath()
    for (let x = -80; x <= width + 80; x += width / 28) {
      const y = baseY + Math.sin((x + offset) / 220 + band * 0.6) * height * 0.012
      if (x < 0) context.moveTo(x, y)
      else context.lineTo(x, y)
    }
    context.stroke()
  }

  // 右侧芦草与几笔破墨，压住实景照片的现代边缘。
  context.globalAlpha = 0.34
  context.strokeStyle = line
  context.lineWidth = Math.max(1, width / 1800)
  for (let stem = 0; stem < 26; stem += 1) {
    const anchorX = width * (0.88 + pseudoRandom(stem + 41) * 0.12)
    const anchorY = height * (0.69 + pseudoRandom(stem + 73) * 0.2)
    const sway = (pseudoRandom(stem + 101) - 0.5) * width * 0.035
    context.beginPath()
    context.moveTo(anchorX, anchorY)
    context.quadraticCurveTo(
      anchorX + sway,
      anchorY - height * 0.18,
      anchorX + sway * 1.8,
      anchorY - height * (0.28 + pseudoRandom(stem + 131) * 0.18),
    )
    context.stroke()
  }

  context.globalCompositeOperation = 'source-over'

  // 纸雾遮住拼接边界，也把水印与过细的摄影纹理融回绢面。
  const seamPositions = [0.39, 0.74]
  for (const [index, seam] of seamPositions.entries()) {
    const gradient = context.createRadialGradient(
      width * seam,
      height * 0.5,
      0,
      width * seam,
      height * 0.5,
      width * 0.105,
    )
    gradient.addColorStop(0, 'rgba(225, 217, 194, 0.44)')
    gradient.addColorStop(0.45, 'rgba(225, 217, 194, 0.24)')
    gradient.addColorStop(1, 'rgba(225, 217, 194, 0)')
    context.globalAlpha = 0.8 - index * 0.12
    context.fillStyle = gradient
    context.fillRect(width * (seam - 0.12), 0, width * 0.24, height)
  }

  // 大块淡云压住天空与图库水印，保留屋舍、水面与塘基的轮廓。
  const mistCenters = [
    { x: 0.19, y: 0.3, scale: 0.15 },
    { x: 0.52, y: 0.37, scale: 0.12 },
    { x: 0.84, y: 0.29, scale: 0.15 },
  ] as const
  for (const center of mistCenters) {
    const x = width * center.x
    const y = height * center.y
    const radius = width * center.scale
    const gradient = context.createRadialGradient(x, y, 0, x, y, radius)
    gradient.addColorStop(0, 'rgba(229, 221, 199, 0.58)')
    gradient.addColorStop(0.55, 'rgba(229, 221, 199, 0.28)')
    gradient.addColorStop(1, 'rgba(229, 221, 199, 0)')
    context.globalAlpha = 0.82
    context.fillStyle = gradient
    context.beginPath()
    context.ellipse(x, y, radius * 1.7, radius * 0.56, 0, 0, Math.PI * 2)
    context.fill()
  }

  for (let patch = 0; patch < 34; patch += 1) {
    const x = width * (0.03 + pseudoRandom(patch + 171) * 0.94)
    const y = height * (0.12 + pseudoRandom(patch + 211) * 0.76)
    const radius = width * (0.008 + pseudoRandom(patch + 251) * 0.018)
    const gradient = context.createRadialGradient(x, y, 0, x, y, radius)
    gradient.addColorStop(0, 'rgba(226, 218, 195, 0.28)')
    gradient.addColorStop(1, 'rgba(226, 218, 195, 0)')
    context.globalAlpha = 0.7
    context.fillStyle = gradient
    context.beginPath()
    context.ellipse(x, y, radius * 2.5, radius, pseudoRandom(patch + 291) * Math.PI, 0, Math.PI * 2)
    context.fill()
  }

  context.restore()
}

function drawPainting(): void {
  const root = rootEl.value
  const canvas = canvasEl.value
  if (root === null || canvas === null) return

  const bounds = root.getBoundingClientRect()
  if (bounds.width <= 0 || bounds.height <= 0) return

  const ratio = Math.min(typeof window === 'undefined' ? 1 : window.devicePixelRatio || 1, 1.5)
  let width = Math.round(bounds.width * ratio)
  let height = Math.round(bounds.height * ratio)

  if (width > 2600) {
    height = Math.round((height * 2600) / width)
    width = 2600
  }
  if (height > 1200) {
    width = Math.round((width * 1200) / height)
    height = 1200
  }

  canvas.width = Math.max(1, width)
  canvas.height = Math.max(1, height)

  const context = canvas.getContext('2d')
  if (context === null) return

  drawFallback(context, canvas.width, canvas.height)

  for (const panel of PANELS) {
    const image = images[panel.source]
    if (image === null || image === undefined || !(image.naturalWidth > 0)) continue

    const panelWidth = Math.max(1, Math.round((panel.right - panel.left) * canvas.width) + 2)
    const renderWidth = Math.min(panelWidth, 720)
    const renderHeight = Math.max(1, Math.round((canvas.height * renderWidth) / panelWidth))
    const panelCanvas = document.createElement('canvas')
    panelCanvas.width = renderWidth
    panelCanvas.height = renderHeight
    const panelContext = panelCanvas.getContext('2d')
    if (panelContext === null) continue

    drawImageCover(panelContext, image, renderWidth, renderHeight, panel.focusX, panel.focusY)
    stylizePanel(panelContext, panelCanvas.width, panelCanvas.height)
    fadePanelEdges(panelContext, panelCanvas.width)
    context.imageSmoothingEnabled = true
    context.imageSmoothingQuality = 'high'
    context.drawImage(
      panelCanvas,
      Math.round(panel.left * canvas.width),
      0,
      panelWidth,
      canvas.height,
    )
  }

  drawAtmosphere(context, canvas.width, canvas.height)
  drawBrushwork(context, canvas.width, canvas.height)
}

function nearestHotspot(x: number, y: number): PaintingHotspot | null {
  let nearest: PaintingHotspot | null = null
  let nearestDistance = 1

  for (const hotspot of paintingHotspots) {
    const dx = (x - hotspot.x) / 9
    const dy = (y - hotspot.y) / 15
    const distance = Math.hypot(dx, dy)
    if (distance < 1 && distance < nearestDistance) {
      nearest = hotspot
      nearestDistance = distance
    }
  }

  return nearest
}

function handleSurfaceClick(event: MouseEvent): void {
  const root = rootEl.value
  if (root === null) return
  const bounds = root.getBoundingClientRect()
  if (bounds.width <= 0 || bounds.height <= 0) return

  const x = ((event.clientX - bounds.left) / bounds.width) * 100
  const y = ((event.clientY - bounds.top) / bounds.height) * 100
  const hotspot = nearestHotspot(x, y)
  if (hotspot !== null) emit('open-note', hotspot)
}

onMounted(() => {
  loadImages()
  scheduleDraw()

  if (typeof ResizeObserver !== 'undefined') {
    resizeObserver = new ResizeObserver(scheduleDraw)
    if (rootEl.value !== null) resizeObserver.observe(rootEl.value)
  }
})

onBeforeUnmount(() => {
  resizeObserver?.disconnect()
  resizeObserver = null
  if (frameHandle !== null) cancelFrame(frameHandle)
  frameHandle = null
})
</script>

<template>
  <div ref="rootEl" class="painting" @click="handleSurfaceClick">
    <canvas ref="canvasEl" class="painting__canvas" aria-hidden="true" />

    <button
      v-for="hotspot in paintingHotspots"
      :key="hotspot.id"
      class="painting__hotspot"
      type="button"
      :style="{ left: `${hotspot.x}%`, top: `${hotspot.y}%` }"
      :aria-label="`查看说明：${hotspot.kicker}`"
      @click.stop="emit('open-note', hotspot)"
    >
      <span class="painting__mark" aria-hidden="true">{{ hotspot.marker }}</span>
      <span class="painting__label">{{ hotspot.kicker }}</span>
    </button>
  </div>
</template>

<style scoped>
.painting {
  position: relative;
  width: 100%;
  height: 100%;
  overflow: hidden;
  background: var(--paper);
  cursor: crosshair;
}

.painting::after {
  content: '';
  position: absolute;
  inset: 0;
  z-index: 1;
  pointer-events: none;
  background:
    linear-gradient(
      90deg,
      color-mix(in oklab, var(--paper) 40%, transparent) 0,
      transparent 7%,
      transparent 93%,
      color-mix(in oklab, var(--paper) 46%, transparent) 100%
    ),
    radial-gradient(
      ellipse 120% 102% at 50% 46%,
      transparent 56%,
      color-mix(in oklab, var(--ink) 22%, transparent) 100%
    );
}

.painting__canvas {
  width: 100%;
  height: 100%;
}

.painting__hotspot {
  position: absolute;
  z-index: 3;
  display: flex;
  align-items: center;
  gap: 0.5em;
  padding: 0;
  color: var(--ink);
  background: none;
  border: 0;
  transform: translate(-50%, -50%);
  cursor: pointer;
}

.painting__mark {
  display: grid;
  place-items: center;
  width: clamp(25px, 2.35vw, 36px);
  aspect-ratio: 1;
  font-family: var(--font-kai);
  font-size: clamp(0.72rem, 0.95vw, 0.9rem);
  line-height: 1;
  color: color-mix(in oklab, var(--paper) 92%, white);
  background: var(--seal);
  border: 1px solid color-mix(in oklab, var(--seal) 70%, var(--ink));
  border-radius: 50%;
  box-shadow:
    0 0 0 4px color-mix(in oklab, var(--paper) 72%, transparent),
    0 0 0 5px color-mix(in oklab, var(--seal) 56%, transparent),
    0 5px 16px color-mix(in oklab, var(--ink) 32%, transparent);
  transition:
    transform 220ms var(--ease-out-soft),
    box-shadow 220ms var(--ease-out-soft);
}

.painting__mark::after {
  content: '';
  position: absolute;
  width: clamp(42px, 3.4vw, 56px);
  aspect-ratio: 1;
  border: 1px solid color-mix(in oklab, var(--seal) 58%, transparent);
  border-radius: 50%;
  opacity: 0;
  animation: hotspot-breathe 3.2s ease-out infinite;
}

.painting__label {
  padding: 0.34em 0.48em;
  font-family: var(--font-kai);
  font-size: clamp(0.72rem, 0.95vw, 0.92rem);
  line-height: 1.15;
  letter-spacing: 0.12em;
  writing-mode: vertical-rl;
  text-orientation: upright;
  background: color-mix(in oklab, var(--paper) 86%, transparent);
  border-left: 2px solid var(--seal);
  box-shadow: 0 2px 10px color-mix(in oklab, var(--ink) 16%, transparent);
  opacity: 0.84;
  transition:
    opacity 220ms var(--ease-out-soft),
    background 220ms var(--ease-out-soft);
}

.painting__hotspot:hover .painting__mark,
.painting__hotspot:focus-visible .painting__mark {
  transform: scale(1.12);
  box-shadow:
    0 0 0 5px color-mix(in oklab, var(--paper) 78%, transparent),
    0 0 0 6px color-mix(in oklab, var(--seal) 76%, transparent),
    0 7px 20px color-mix(in oklab, var(--ink) 40%, transparent);
}

.painting__hotspot:hover .painting__label,
.painting__hotspot:focus-visible .painting__label {
  opacity: 1;
  background: color-mix(in oklab, var(--paper) 96%, white);
}

@keyframes hotspot-breathe {
  0% {
    transform: scale(0.72);
    opacity: 0;
  }
  34% {
    opacity: 0.55;
  }
  100% {
    transform: scale(1.38);
    opacity: 0;
  }
}

@media (prefers-reduced-motion: reduce) {
  .painting__mark,
  .painting__label {
    transition: none;
  }

  .painting__mark::after {
    animation: none;
  }
}
</style>
