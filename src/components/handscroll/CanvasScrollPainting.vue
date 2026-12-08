<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import InkLandscape from './InkLandscape.vue'

import { paintingHotspots, type FieldNote, type PaintingHotspot } from '@/data/story'

const emit = defineEmits<{
  'open-note': [note: FieldNote]
}>()

const rootEl = ref<HTMLElement | null>(null)
const canvasEl = ref<HTMLCanvasElement | null>(null)

interface Palette {
  paper: string
  paperDeep: string
  wash: string
  ink: string
  inkSoft: string
  line: string
  seal: string
}

const FALLBACK_PALETTE: Palette = {
  paper: '#cbd2cc',
  paperDeep: '#a5b0aa',
  wash: '#53666a',
  ink: '#1b2628',
  inkSoft: '#46565a',
  line: '#778387',
  seal: '#a8342c',
}

let frameHandle: number | null = null
let themeRedrawHandle: ReturnType<typeof setTimeout> | null = null
let resizeObserver: ResizeObserver | null = null
let themeObserver: MutationObserver | null = null
let lastPaletteSignature = ''

/** 主题色每帧都在变，画布按较低频率重绘；CSS 叠色层负责补足中间帧。 */
const THEME_REDRAW_DELAY = 64

type Point = readonly [number, number]

function cssColor(name: string, fallback: string): string {
  const root = rootEl.value
  if (root === null || typeof getComputedStyle === 'undefined') return fallback
  const value = getComputedStyle(root).getPropertyValue(name).trim()
  return value || fallback
}

function readPalette(): Palette {
  return {
    paper: cssColor('--paper', FALLBACK_PALETTE.paper),
    paperDeep: cssColor('--paper-deep', FALLBACK_PALETTE.paperDeep),
    wash: cssColor('--wash', FALLBACK_PALETTE.wash),
    ink: cssColor('--ink', FALLBACK_PALETTE.ink),
    inkSoft: cssColor('--ink-soft', FALLBACK_PALETTE.inkSoft),
    line: cssColor('--line', FALLBACK_PALETTE.line),
    seal: cssColor('--seal', FALLBACK_PALETTE.seal),
  }
}

function paletteSignature(palette: Palette): string {
  return Object.values(palette).join('|')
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

function scheduleThemeDraw(): void {
  if (themeRedrawHandle !== null) return
  themeRedrawHandle = setTimeout(() => {
    themeRedrawHandle = null
    if (paletteSignature(readPalette()) !== lastPaletteSignature) scheduleDraw()
  }, THEME_REDRAW_DELAY)
}

function pseudoRandom(seed: number): number {
  const value = Math.sin(seed * 12.9898) * 43758.5453
  return value - Math.floor(value)
}

function lineWidth(width: number, weight = 1): number {
  return Math.max(1, (width / 1000) * weight)
}

function drawPolygon(
  context: CanvasRenderingContext2D,
  points: readonly Point[],
  width: number,
  height: number,
  fill: string,
  stroke: string,
  alpha = 1,
): void {
  const first = points[0]
  if (first === undefined) return

  context.save()
  context.globalAlpha = alpha
  context.beginPath()
  context.moveTo(first[0] * width, first[1] * height)
  for (const point of points.slice(1)) context.lineTo(point[0] * width, point[1] * height)
  context.closePath()
  context.fillStyle = fill
  context.fill()
  context.strokeStyle = stroke
  context.lineWidth = lineWidth(width)
  context.globalAlpha = Math.min(1, alpha * 4)
  context.stroke()
  context.restore()
}

function drawPaper(
  context: CanvasRenderingContext2D,
  width: number,
  height: number,
  palette: Palette,
): void {
  context.fillStyle = palette.paper
  context.fillRect(0, 0, width, height)

  const sky = context.createLinearGradient(0, 0, 0, height)
  sky.addColorStop(0, 'rgba(246, 241, 224, 0.2)')
  sky.addColorStop(0.62, 'rgba(255, 255, 255, 0)')
  sky.addColorStop(1, 'rgba(91, 94, 75, 0.08)')
  context.fillStyle = sky
  context.fillRect(0, 0, width, height)

  context.save()
  context.strokeStyle = palette.line
  context.lineWidth = lineWidth(width, 0.55)
  for (let index = 0; index < 220; index += 1) {
    const x = pseudoRandom(index + 3) * width
    const y = pseudoRandom(index + 503) * height
    const length = width * (0.006 + pseudoRandom(index + 1009) * 0.024)
    context.globalAlpha = 0.035 + pseudoRandom(index + 2003) * 0.04
    context.beginPath()
    context.moveTo(x, y)
    context.lineTo(x + length, y + (pseudoRandom(index + 3001) - 0.5) * 2)
    context.stroke()
  }
  context.restore()
}

function drawAtmosphericWash(
  context: CanvasRenderingContext2D,
  width: number,
  height: number,
  palette: Palette,
): void {
  context.save()
  context.globalCompositeOperation = 'multiply'

  const sky = context.createLinearGradient(0, 0, 0, height * 0.56)
  sky.addColorStop(0, palette.paper)
  sky.addColorStop(0.5, palette.wash)
  sky.addColorStop(1, palette.paper)
  context.globalAlpha = 0.08
  context.fillStyle = sky
  context.fillRect(0, 0, width, height * 0.56)

  const water = context.createLinearGradient(0, height * 0.5, 0, height * 0.9)
  water.addColorStop(0, palette.paper)
  water.addColorStop(0.38, palette.wash)
  water.addColorStop(0.72, palette.paperDeep)
  water.addColorStop(1, palette.paper)
  context.globalAlpha = 0.1
  context.fillStyle = water
  context.fillRect(0, height * 0.5, width, height * 0.4)

  for (let bloom = 0; bloom < 24; bloom += 1) {
    const x = width * pseudoRandom(bloom + 4101)
    const y = height * (0.16 + pseudoRandom(bloom + 4409) * 0.68)
    const radius = width * (0.018 + pseudoRandom(bloom + 4703) * 0.06)
    const gradient = context.createRadialGradient(x, y, 0, x, y, radius)
    gradient.addColorStop(0, palette.wash)
    gradient.addColorStop(0.55, palette.paperDeep)
    gradient.addColorStop(1, palette.paper)
    context.globalAlpha = 0.025 + pseudoRandom(bloom + 5003) * 0.045
    context.fillStyle = gradient
    context.beginPath()
    context.ellipse(
      x,
      y,
      radius * (1.2 + pseudoRandom(bloom + 5309)),
      radius * (0.36 + pseudoRandom(bloom + 5501) * 0.38),
      pseudoRandom(bloom + 5701) * Math.PI,
      0,
      Math.PI * 2,
    )
    context.fill()
  }

  context.restore()
}

function drawDistantRidges(
  context: CanvasRenderingContext2D,
  width: number,
  height: number,
  palette: Palette,
): void {
  const ridges = [
    { y: 0.42, amplitude: 0.025, alpha: 0.07, offset: 0 },
    { y: 0.47, amplitude: 0.018, alpha: 0.09, offset: 1.9 },
  ] as const

  context.save()
  context.globalCompositeOperation = 'multiply'
  for (const [index, ridge] of ridges.entries()) {
    context.globalAlpha = ridge.alpha
    context.fillStyle = palette.wash
    context.beginPath()
    context.moveTo(0, height * (ridge.y + ridge.amplitude))
    for (let step = 0; step <= 28; step += 1) {
      const x = width * (step / 28)
      const y =
        height *
        (ridge.y +
          Math.sin(step * 0.82 + ridge.offset) * ridge.amplitude +
          Math.cos(step * 0.31 + index) * ridge.amplitude * 0.42)
      context.lineTo(x, y)
    }
    context.lineTo(width, height * 0.58)
    context.lineTo(0, height * 0.58)
    context.closePath()
    context.fill()
    context.globalAlpha = ridge.alpha * 2.4
    context.strokeStyle = palette.line
    context.lineWidth = lineWidth(width, 0.55)
    context.stroke()
  }
  context.restore()
}

function drawPigmentStrokes(
  context: CanvasRenderingContext2D,
  width: number,
  height: number,
  palette: Palette,
): void {
  context.save()
  context.lineCap = 'round'
  context.globalCompositeOperation = 'multiply'

  for (let index = 0; index < 34; index += 1) {
    const startX = width * (pseudoRandom(index + 6101) * 0.9 - 0.04)
    const y = height * (0.18 + pseudoRandom(index + 6311) * 0.65)
    const length = width * (0.035 + pseudoRandom(index + 6521) * 0.18)
    const rise = height * (pseudoRandom(index + 6701) - 0.5) * 0.04
    context.globalAlpha = 0.03 + pseudoRandom(index + 6911) * 0.045
    context.strokeStyle = index % 4 === 0 ? palette.inkSoft : palette.wash
    context.lineWidth = width * (0.0012 + pseudoRandom(index + 7103) * 0.0028)
    context.beginPath()
    context.moveTo(startX, y)
    context.bezierCurveTo(
      startX + length * 0.32,
      y - rise,
      startX + length * 0.7,
      y + rise * 0.7,
      startX + length,
      y - rise * 0.25,
    )
    context.stroke()
  }

  // 干笔擦痕集中在水岸与树冠边缘，避免整张纸均匀发灰。
  context.strokeStyle = palette.inkSoft
  for (let cluster = 0; cluster < 20; cluster += 1) {
    const x = width * pseudoRandom(cluster + 7601)
    const y = height * (0.42 + pseudoRandom(cluster + 7801) * 0.42)
    const count = 3 + Math.floor(pseudoRandom(cluster + 8011) * 5)
    context.globalAlpha = 0.045 + pseudoRandom(cluster + 8211) * 0.05
    context.lineWidth = lineWidth(width, 0.38)
    for (let mark = 0; mark < count; mark += 1) {
      const offset = (pseudoRandom(cluster * 9 + mark + 8419) - 0.5) * width * 0.035
      context.beginPath()
      context.moveTo(x + offset, y)
      context.lineTo(
        x + offset + width * (0.018 + pseudoRandom(mark + cluster + 8603) * 0.04),
        y + height * (pseudoRandom(mark + cluster + 8807) - 0.5) * 0.012,
      )
      context.stroke()
    }
  }

  context.restore()
}

function drawTree(
  context: CanvasRenderingContext2D,
  width: number,
  height: number,
  x: number,
  y: number,
  scale: number,
  palette: Palette,
  alpha = 0.7,
): void {
  const baseX = x * width
  const baseY = y * height

  context.save()
  context.globalAlpha = alpha
  context.strokeStyle = palette.inkSoft
  context.lineWidth = lineWidth(width, 1.25)
  context.lineCap = 'round'

  context.beginPath()
  context.moveTo(baseX, baseY)
  context.quadraticCurveTo(
    baseX - width * 0.006 * scale,
    baseY - height * 0.045 * scale,
    baseX - width * 0.004 * scale,
    baseY - height * 0.1 * scale,
  )
  context.moveTo(baseX - width * 0.003 * scale, baseY - height * 0.065 * scale)
  context.lineTo(baseX - width * 0.028 * scale, baseY - height * 0.09 * scale)
  context.moveTo(baseX - width * 0.004 * scale, baseY - height * 0.08 * scale)
  context.lineTo(baseX + width * 0.026 * scale, baseY - height * 0.1 * scale)
  context.stroke()

  const clusters = [
    { x: -0.028, y: -0.1, rx: 0.042, ry: 0.025 },
    { x: 0.002, y: -0.12, rx: 0.05, ry: 0.03 },
    { x: 0.035, y: -0.1, rx: 0.038, ry: 0.023 },
  ]
  context.fillStyle = palette.wash
  context.strokeStyle = palette.line
  for (const cluster of clusters) {
    context.globalAlpha = alpha * 0.3
    context.beginPath()
    context.ellipse(
      baseX + width * cluster.x * scale,
      baseY + height * cluster.y * scale,
      width * cluster.rx * scale,
      height * cluster.ry * scale,
      -0.1,
      0,
      Math.PI * 2,
    )
    context.fill()
    context.globalAlpha = alpha * 0.58
    context.stroke()
  }
  context.restore()
}

function drawHouse(
  context: CanvasRenderingContext2D,
  width: number,
  height: number,
  x: number,
  y: number,
  scale: number,
  palette: Palette,
): void {
  const houseX = x * width
  const houseY = y * height
  const houseW = width * 0.022 * scale
  const houseH = height * 0.035 * scale

  context.save()
  context.globalAlpha = 0.62
  context.strokeStyle = palette.inkSoft
  context.lineWidth = lineWidth(width, 0.9)
  context.strokeRect(houseX, houseY, houseW, houseH)
  context.beginPath()
  context.moveTo(houseX - houseW * 0.12, houseY)
  context.lineTo(houseX + houseW * 0.22, houseY - houseH * 0.42)
  context.lineTo(houseX + houseW * 0.5, houseY)
  context.lineTo(houseX + houseW * 0.82, houseY - houseH * 0.42)
  context.lineTo(houseX + houseW * 1.12, houseY)
  context.stroke()
  context.beginPath()
  context.moveTo(houseX + houseW * 0.48, houseY + houseH)
  context.lineTo(houseX + houseW * 0.48, houseY + houseH * 0.52)
  context.stroke()
  context.restore()
}

function drawBirds(
  context: CanvasRenderingContext2D,
  width: number,
  height: number,
  startX: number,
  endX: number,
  baseY: number,
  count: number,
  palette: Palette,
): void {
  context.save()
  context.globalAlpha = 0.34
  context.strokeStyle = palette.inkSoft
  context.lineWidth = lineWidth(width, 0.7)
  for (let index = 0; index < count; index += 1) {
    const x = width * (startX + ((endX - startX) * index) / count)
    const y = height * (baseY + (pseudoRandom(index + 701) - 0.5) * 0.06)
    const size = width * (0.006 + pseudoRandom(index + 811) * 0.005)
    context.beginPath()
    context.moveTo(x - size, y)
    context.quadraticCurveTo(x - size * 0.45, y - size * 0.55, x, y)
    context.quadraticCurveTo(x + size * 0.45, y - size * 0.55, x + size, y)
    context.stroke()
  }
  context.restore()
}

function drawTreeLine(
  context: CanvasRenderingContext2D,
  width: number,
  height: number,
  startX: number,
  endX: number,
  y: number,
  palette: Palette,
): void {
  context.save()
  context.fillStyle = palette.wash
  context.strokeStyle = palette.line
  context.lineWidth = lineWidth(width, 0.65)
  for (let index = 0; index < 15; index += 1) {
    const x = width * (startX + ((endX - startX) * index) / 14)
    const treeY = height * (y + (pseudoRandom(index + 911) - 0.5) * 0.045)
    const radiusX = width * (0.012 + pseudoRandom(index + 1013) * 0.018)
    const radiusY = height * (0.015 + pseudoRandom(index + 1117) * 0.02)
    context.globalAlpha = 0.14 + pseudoRandom(index + 1213) * 0.1
    context.beginPath()
    context.ellipse(x, treeY, radiusX, radiusY, 0, 0, Math.PI * 2)
    context.fill()
    context.globalAlpha = 0.3
    context.stroke()
  }
  context.restore()
}

function drawReed(
  context: CanvasRenderingContext2D,
  width: number,
  height: number,
  x: number,
  y: number,
  scale: number,
  palette: Palette,
): void {
  const baseX = x * width
  const baseY = y * height

  context.save()
  context.strokeStyle = palette.line
  context.lineWidth = lineWidth(width, 0.75)
  context.globalAlpha = 0.5
  for (let stem = 0; stem < 7; stem += 1) {
    const offset = (pseudoRandom(stem + x * 100) - 0.5) * width * 0.015 * scale
    const stemHeight = height * (0.045 + pseudoRandom(stem + y * 100) * 0.065) * scale
    const topX = baseX + offset * 1.8
    const topY = baseY - stemHeight
    context.beginPath()
    context.moveTo(baseX + offset, baseY)
    context.quadraticCurveTo(baseX + offset * 0.6, baseY - stemHeight * 0.55, topX, topY)
    context.stroke()

    context.beginPath()
    context.moveTo(baseX + offset * 0.8, baseY - stemHeight * 0.5)
    context.quadraticCurveTo(
      baseX + offset * 2.7,
      baseY - stemHeight * 0.58,
      baseX + offset * 3.2,
      baseY - stemHeight * 0.75,
    )
    context.stroke()
  }
  context.restore()
}

function drawFish(
  context: CanvasRenderingContext2D,
  width: number,
  height: number,
  x: number,
  y: number,
  size: number,
  angle: number,
  palette: Palette,
): void {
  const fishX = x * width
  const fishY = y * height
  const fishSize = width * size

  context.save()
  context.translate(fishX, fishY)
  context.rotate(angle)
  context.globalAlpha = 0.62
  context.strokeStyle = palette.inkSoft
  context.lineWidth = lineWidth(width, 0.75)
  context.beginPath()
  context.ellipse(0, 0, fishSize, fishSize * 0.32, 0, 0, Math.PI * 2)
  context.stroke()
  context.beginPath()
  context.moveTo(fishSize * 0.85, 0)
  context.lineTo(fishSize * 1.55, -fishSize * 0.42)
  context.lineTo(fishSize * 1.55, fishSize * 0.42)
  context.closePath()
  context.stroke()
  context.beginPath()
  context.arc(-fishSize * 0.42, -fishSize * 0.05, Math.max(0.7, fishSize * 0.08), 0, Math.PI * 2)
  context.fillStyle = palette.inkSoft
  context.fill()
  context.restore()
}

function drawBoat(
  context: CanvasRenderingContext2D,
  width: number,
  height: number,
  x: number,
  y: number,
  scale: number,
  palette: Palette,
): void {
  const boatX = x * width
  const boatY = y * height
  const boatW = width * 0.038 * scale
  const boatH = height * 0.014 * scale

  context.save()
  context.globalAlpha = 0.58
  context.strokeStyle = palette.inkSoft
  context.lineWidth = lineWidth(width, 0.8)
  context.beginPath()
  context.moveTo(boatX - boatW, boatY)
  context.quadraticCurveTo(boatX, boatY + boatH, boatX + boatW, boatY)
  context.quadraticCurveTo(boatX, boatY + boatH * 0.34, boatX - boatW, boatY)
  context.stroke()
  context.beginPath()
  context.moveTo(boatX - boatW * 0.45, boatY)
  context.lineTo(boatX - boatW * 0.3, boatY - boatH * 0.85)
  context.lineTo(boatX + boatW * 0.35, boatY - boatH * 0.85)
  context.lineTo(boatX + boatW * 0.46, boatY)
  context.stroke()
  context.restore()
}

function drawPondHatching(
  context: CanvasRenderingContext2D,
  width: number,
  height: number,
  points: readonly Point[],
  palette: Palette,
): void {
  const first = points[0]
  if (first === undefined) return
  const xs = points.map((point) => point[0] * width)
  const ys = points.map((point) => point[1] * height)
  const left = Math.min(...xs)
  const right = Math.max(...xs)
  const top = Math.min(...ys)
  const bottom = Math.max(...ys)

  context.save()
  context.beginPath()
  context.moveTo(first[0] * width, first[1] * height)
  for (const point of points.slice(1)) context.lineTo(point[0] * width, point[1] * height)
  context.closePath()
  context.clip()
  context.strokeStyle = palette.line
  context.lineWidth = lineWidth(width, 0.48)
  context.globalAlpha = 0.24

  for (let x = left - (bottom - top); x < right; x += width * 0.013) {
    context.beginPath()
    context.moveTo(x, bottom)
    context.lineTo(x + (bottom - top), top)
    context.stroke()
  }
  context.restore()
}

function drawLandScene(
  context: CanvasRenderingContext2D,
  width: number,
  height: number,
  palette: Palette,
): void {
  const hills = context.createLinearGradient(0, height * 0.2, 0, height * 0.52)
  hills.addColorStop(0, 'rgba(93, 105, 93, 0)')
  hills.addColorStop(1, 'rgba(93, 105, 93, 0.18)')
  context.fillStyle = hills
  context.fillRect(0, height * 0.2, width * 0.5, height * 0.34)

  context.save()
  context.globalAlpha = 0.32
  context.strokeStyle = palette.line
  context.lineWidth = lineWidth(width)
  context.beginPath()
  context.moveTo(0, height * 0.31)
  context.bezierCurveTo(
    width * 0.12,
    height * 0.24,
    width * 0.25,
    height * 0.3,
    width * 0.48,
    height * 0.27,
  )
  context.stroke()
  context.restore()

  drawTreeLine(context, width, height, 0.01, 0.5, 0.53, palette)
  drawBirds(context, width, height, 0.06, 0.44, 0.25, 7, palette)

  drawPolygon(
    context,
    [
      [0.02, 0.66],
      [0.14, 0.55],
      [0.3, 0.54],
      [0.48, 0.6],
      [0.48, 0.9],
      [0.02, 0.9],
    ],
    width,
    height,
    palette.wash,
    palette.line,
    0.11,
  )

  const ponds: readonly Point[][] = [
    [
      [0.04, 0.64],
      [0.14, 0.57],
      [0.22, 0.59],
      [0.18, 0.7],
      [0.07, 0.72],
    ],
    [
      [0.16, 0.57],
      [0.27, 0.55],
      [0.32, 0.61],
      [0.24, 0.69],
      [0.19, 0.68],
    ],
    [
      [0.29, 0.56],
      [0.42, 0.57],
      [0.45, 0.64],
      [0.35, 0.7],
      [0.31, 0.65],
    ],
    [
      [0.07, 0.73],
      [0.18, 0.72],
      [0.23, 0.8],
      [0.16, 0.86],
      [0.05, 0.82],
    ],
    [
      [0.23, 0.72],
      [0.35, 0.72],
      [0.4, 0.79],
      [0.31, 0.87],
      [0.22, 0.82],
    ],
    [
      [0.38, 0.66],
      [0.47, 0.65],
      [0.48, 0.78],
      [0.39, 0.82],
    ],
  ]

  for (const pond of ponds) {
    drawPolygon(context, pond, width, height, palette.wash, palette.line, 0.13)
    drawPondHatching(context, width, height, pond, palette)
  }

  context.save()
  context.strokeStyle = palette.line
  context.globalAlpha = 0.38
  context.lineWidth = lineWidth(width, 0.7)
  for (let index = 0; index < 9; index += 1) {
    context.beginPath()
    context.moveTo(width * (0.04 + index * 0.052), height * 0.62)
    context.quadraticCurveTo(
      width * (0.06 + index * 0.052),
      height * 0.52,
      width * (0.1 + index * 0.05),
      height * 0.53,
    )
    context.stroke()
  }
  context.restore()

  for (const [x, y, scale] of [
    [0.1, 0.6, 0.8],
    [0.26, 0.55, 1],
    [0.43, 0.61, 0.82],
    [0.16, 0.81, 1.15],
    [0.38, 0.83, 0.9],
    [0.48, 0.72, 0.74],
  ] as const) {
    drawTree(context, width, height, x, y, scale, palette)
  }

  for (const [x, y, scale] of [
    [0.1, 0.76, 0.8],
    [0.19, 0.79, 1],
    [0.3, 0.79, 0.9],
    [0.43, 0.76, 0.8],
  ] as const) {
    drawHouse(context, width, height, x, y, scale, palette)
  }

  for (const [x, y, scale] of [
    [0.02, 0.88, 0.9],
    [0.27, 0.9, 1.05],
    [0.46, 0.87, 0.8],
  ] as const) {
    drawReed(context, width, height, x, y, scale, palette)
  }

  drawBoat(context, width, height, 0.38, 0.62, 0.8, palette)
}

function drawTyphoonVortex(
  context: CanvasRenderingContext2D,
  width: number,
  height: number,
  palette: Palette,
): void {
  const centerX = width * 0.53
  const centerY = height * 0.24

  context.save()
  context.lineCap = 'round'
  context.globalCompositeOperation = 'multiply'

  for (let spiral = 0; spiral < 3; spiral += 1) {
    context.beginPath()
    for (let step = 0; step <= 150; step += 1) {
      const t = step / 150
      const angle = -0.9 + t * Math.PI * 2.35
      const radius = width * (0.018 + spiral * 0.018 + t * 0.112)
      const x = centerX + Math.cos(angle) * radius * 1.36
      const y = centerY + Math.sin(angle) * radius * 0.43
      if (step === 0) context.moveTo(x, y)
      else context.lineTo(x, y)
    }
    context.globalAlpha = 0.29 - spiral * 0.045
    context.strokeStyle = spiral === 1 ? palette.inkSoft : palette.line
    context.lineWidth = lineWidth(width, 1.75 - spiral * 0.22)
    context.stroke()

    if (spiral === 0) {
      const endAngle = -0.9 + Math.PI * 2.35
      const radius = width * (0.018 + 0.112)
      const endX = centerX + Math.cos(endAngle) * radius * 1.36
      const endY = centerY + Math.sin(endAngle) * radius * 0.43
      const tangentX = -Math.sin(endAngle) * 1.36
      const tangentY = Math.cos(endAngle) * 0.43
      const angle = Math.atan2(tangentY, tangentX)
      const size = width * 0.012
      context.save()
      context.translate(endX, endY)
      context.rotate(angle)
      context.globalAlpha = 0.38
      context.fillStyle = palette.inkSoft
      context.beginPath()
      context.moveTo(size, 0)
      context.lineTo(-size * 0.7, size * 0.46)
      context.lineTo(-size * 0.7, -size * 0.46)
      context.closePath()
      context.fill()
      context.restore()
    }
  }

  context.globalAlpha = 0.78
  context.fillStyle = palette.paper
  context.beginPath()
  context.ellipse(centerX, centerY, width * 0.035, height * 0.035, 0.08, 0, Math.PI * 2)
  context.fill()
  context.globalAlpha = 0.45
  context.strokeStyle = palette.inkSoft
  context.lineWidth = lineWidth(width, 0.8)
  context.stroke()

  // 风眼周围再压几片破碎云团，避免只像一圈数学螺旋线。
  for (let cloud = 0; cloud < 12; cloud += 1) {
    const angle = (cloud / 12) * Math.PI * 2 + 0.2
    const distance = width * (0.09 + pseudoRandom(cloud + 9031) * 0.045)
    const x = centerX + Math.cos(angle) * distance
    const y = centerY + Math.sin(angle) * distance * 0.38
    const radiusX = width * (0.018 + pseudoRandom(cloud + 9239) * 0.027)
    const radiusY = height * (0.012 + pseudoRandom(cloud + 9431) * 0.02)
    context.globalAlpha = 0.06 + pseudoRandom(cloud + 9623) * 0.08
    context.fillStyle = palette.paperDeep
    context.beginPath()
    context.ellipse(x, y, radiusX, radiusY, angle, 0, Math.PI * 2)
    context.fill()
  }

  context.restore()
}

function drawStormDebris(
  context: CanvasRenderingContext2D,
  width: number,
  height: number,
  palette: Palette,
): void {
  context.save()
  context.strokeStyle = palette.inkSoft
  context.fillStyle = palette.paperDeep
  context.lineWidth = lineWidth(width, 0.72)

  for (let piece = 0; piece < 13; piece += 1) {
    const x = width * (0.39 + pseudoRandom(piece + 11317) * 0.32)
    const y = height * (0.27 + pseudoRandom(piece + 11443) * 0.22)
    const size = width * (0.006 + pseudoRandom(piece + 11551) * 0.01)
    const angle = -0.5 + pseudoRandom(piece + 11657) * 1
    context.globalAlpha = 0.24 + pseudoRandom(piece + 11779) * 0.14
    context.save()
    context.translate(x, y)
    context.rotate(angle)
    context.fillRect(-size, -size * 0.3, size * 2.2, size * 0.6)
    context.strokeRect(-size, -size * 0.3, size * 2.2, size * 0.6)
    context.beginPath()
    context.moveTo(size * 1.2, 0)
    context.quadraticCurveTo(size * 2.6, -size * 0.9, size * 3.8, -size * 0.15)
    context.stroke()
    context.restore()
  }

  context.restore()
}

function drawWindStreaks(
  context: CanvasRenderingContext2D,
  width: number,
  height: number,
  palette: Palette,
): void {
  context.save()
  context.lineCap = 'round'
  context.globalAlpha = 0.22
  context.strokeStyle = palette.inkSoft

  for (let index = 0; index < 11; index += 1) {
    const startX = width * (0.32 + pseudoRandom(index + 10103) * 0.14)
    const startY = height * (0.16 + pseudoRandom(index + 10211) * 0.34)
    const endX = width * (0.56 + pseudoRandom(index + 10321) * 0.24)
    const endY = startY - height * (0.03 + pseudoRandom(index + 10427) * 0.09)
    context.lineWidth = lineWidth(width, 0.62 + pseudoRandom(index + 10529) * 0.5)
    context.beginPath()
    context.moveTo(startX, startY)
    context.bezierCurveTo(
      width * (0.46 + pseudoRandom(index + 10631) * 0.12),
      startY - height * 0.08,
      width * (0.55 + pseudoRandom(index + 10733) * 0.11),
      endY + height * 0.06,
      endX,
      endY,
    )
    context.stroke()
  }
  context.restore()
}

function drawWindBentTree(
  context: CanvasRenderingContext2D,
  width: number,
  height: number,
  x: number,
  y: number,
  scale: number,
  palette: Palette,
): void {
  const baseX = x * width
  const baseY = y * height
  const lean = width * 0.04 * scale

  context.save()
  context.lineCap = 'round'
  context.strokeStyle = palette.inkSoft
  context.lineWidth = lineWidth(width, 1.4)
  context.globalAlpha = 0.7
  context.beginPath()
  context.moveTo(baseX, baseY)
  context.bezierCurveTo(
    baseX - lean * 0.28,
    baseY - height * 0.05 * scale,
    baseX + lean * 0.42,
    baseY - height * 0.1 * scale,
    baseX + lean,
    baseY - height * 0.15 * scale,
  )
  context.stroke()

  context.lineWidth = lineWidth(width, 0.9)
  for (let branch = 0; branch < 4; branch += 1) {
    const branchY = baseY - height * (0.06 + branch * 0.022) * scale
    const branchX = baseX + lean * (0.24 + branch * 0.16)
    context.beginPath()
    context.moveTo(branchX, branchY)
    context.quadraticCurveTo(
      branchX + lean * 0.52,
      branchY - height * 0.02,
      branchX + lean * 0.9,
      branchY - height * 0.04,
    )
    context.stroke()
  }

  context.globalAlpha = 0.18
  context.fillStyle = palette.wash
  for (let leaf = 0; leaf < 8; leaf += 1) {
    const leafX = baseX + lean * (0.45 + leaf * 0.09)
    const leafY = baseY - height * (0.1 + (leaf % 3) * 0.035) * scale
    context.beginPath()
    context.ellipse(
      leafX,
      leafY,
      width * 0.018 * scale,
      height * 0.009 * scale,
      -0.35,
      0,
      Math.PI * 2,
    )
    context.fill()
  }
  context.restore()
}

function drawStormScene(
  context: CanvasRenderingContext2D,
  width: number,
  height: number,
  palette: Palette,
): void {
  context.save()
  context.globalAlpha = 0.22
  context.fillStyle = palette.wash
  context.beginPath()
  context.moveTo(width * 0.34, height * 0.17)
  context.bezierCurveTo(
    width * 0.42,
    height * 0.08,
    width * 0.58,
    height * 0.12,
    width * 0.64,
    height * 0.18,
  )
  context.bezierCurveTo(
    width * 0.7,
    height * 0.1,
    width * 0.79,
    height * 0.18,
    width * 0.79,
    height * 0.29,
  )
  context.lineTo(width * 0.35, height * 0.3)
  context.closePath()
  context.fill()
  context.restore()

  drawTyphoonVortex(context, width, height, palette)
  drawWindStreaks(context, width, height, palette)

  context.save()
  context.strokeStyle = palette.line
  context.lineWidth = lineWidth(width, 0.55)
  context.globalAlpha = 0.38
  for (let index = 0; index < 68; index += 1) {
    const x = width * (0.35 + pseudoRandom(index + 31) * 0.44)
    const y = height * (0.08 + pseudoRandom(index + 131) * 0.54)
    const length = height * (0.045 + pseudoRandom(index + 231) * 0.075)
    context.beginPath()
    context.moveTo(x, y)
    context.lineTo(x - width * 0.018, y + length)
    context.stroke()
  }
  context.restore()

  drawPolygon(
    context,
    [
      [0.34, 0.64],
      [0.45, 0.58],
      [0.61, 0.57],
      [0.77, 0.62],
      [0.78, 0.87],
      [0.34, 0.87],
    ],
    width,
    height,
    palette.wash,
    palette.line,
    0.14,
  )

  context.save()
  context.strokeStyle = palette.line
  context.lineWidth = lineWidth(width, 0.62)
  context.globalAlpha = 0.42
  for (let index = 0; index < 13; index += 1) {
    const y = height * (0.62 + index * 0.017)
    context.beginPath()
    context.moveTo(width * 0.36, y)
    for (let x = 0.37; x < 0.78; x += 0.035) {
      context.lineTo(
        width * x,
        y + Math.sin(x * 30 + index * 0.7) * height * (0.003 + index * 0.00035),
      )
    }
    context.stroke()
  }
  context.restore()

  for (const [x, y, size, angle] of [
    [0.41, 0.69, 0.012, -0.2],
    [0.47, 0.74, 0.014, 0.15],
    [0.53, 0.7, 0.011, -0.08],
    [0.58, 0.77, 0.015, 0.22],
    [0.64, 0.72, 0.012, -0.13],
    [0.69, 0.79, 0.013, 0.08],
    [0.73, 0.69, 0.01, -0.25],
  ] as const) {
    drawFish(context, width, height, x, y, size, angle, palette)
  }

  context.save()
  context.globalAlpha = 0.33
  context.strokeStyle = palette.inkSoft
  context.lineWidth = lineWidth(width, 0.8)
  context.beginPath()
  context.moveTo(width * 0.36, height * 0.64)
  context.lineTo(width * 0.42, height * 0.59)
  context.lineTo(width * 0.47, height * 0.62)
  context.lineTo(width * 0.45, height * 0.68)
  context.lineTo(width * 0.4, height * 0.7)
  context.stroke()
  context.restore()

  drawHouse(context, width, height, 0.42, 0.58, 0.82, palette)

  for (const [x, y, scale] of [
    [0.37, 0.86, 1.1],
    [0.47, 0.88, 0.9],
    [0.71, 0.84, 1.2],
    [0.76, 0.88, 0.85],
  ] as const) {
    drawReed(context, width, height, x, y, scale, palette)
  }

  drawWindBentTree(context, width, height, 0.36, 0.86, 1.08, palette)
  drawWindBentTree(context, width, height, 0.75, 0.85, 0.92, palette)
  drawStormDebris(context, width, height, palette)

  context.save()
  context.globalAlpha = 0.36
  context.strokeStyle = palette.paper
  context.lineWidth = lineWidth(width, 1.8)
  for (let spray = 0; spray < 8; spray += 1) {
    const x = width * (0.37 + spray * 0.052)
    const y = height * (0.69 + pseudoRandom(spray + 11239) * 0.08)
    context.beginPath()
    context.moveTo(x, y)
    context.quadraticCurveTo(
      x + width * 0.028,
      y - height * 0.025,
      x + width * 0.06,
      y - height * 0.005,
    )
    context.stroke()
  }
  context.restore()
}

function drawCityScene(
  context: CanvasRenderingContext2D,
  width: number,
  height: number,
  palette: Palette,
): void {
  drawPolygon(
    context,
    [
      [0.7, 0.61],
      [0.79, 0.55],
      [0.95, 0.56],
      [1.02, 0.63],
      [1.02, 0.9],
      [0.7, 0.9],
    ],
    width,
    height,
    palette.wash,
    palette.line,
    0.1,
  )

  const buildings = [
    [0.74, 0.48, 0.025, 0.13],
    [0.77, 0.42, 0.031, 0.19],
    [0.81, 0.47, 0.024, 0.14],
    [0.84, 0.38, 0.035, 0.23],
    [0.88, 0.44, 0.026, 0.17],
    [0.913, 0.33, 0.035, 0.28],
    [0.95, 0.42, 0.028, 0.19],
    [0.982, 0.46, 0.022, 0.15],
  ] as const

  context.save()
  context.strokeStyle = palette.inkSoft
  context.lineWidth = lineWidth(width, 0.72)
  context.globalAlpha = 0.5
  for (const [x, y, buildingWidth, buildingHeight] of buildings) {
    context.strokeRect(width * x, height * y, width * buildingWidth, height * buildingHeight)
    for (let windowY = y + 0.018; windowY < y + buildingHeight - 0.01; windowY += 0.023) {
      context.beginPath()
      context.moveTo(width * (x + 0.006), height * windowY)
      context.lineTo(width * (x + buildingWidth - 0.006), height * windowY)
      context.stroke()
    }
  }
  context.restore()

  context.save()
  context.globalAlpha = 0.42
  context.strokeStyle = palette.line
  context.lineWidth = lineWidth(width, 1)
  context.beginPath()
  context.moveTo(width * 0.7, height * 0.58)
  context.quadraticCurveTo(width * 0.82, height * 0.49, width * 0.99, height * 0.57)
  context.stroke()
  context.beginPath()
  context.moveTo(width * 0.75, height * 0.58)
  context.quadraticCurveTo(width * 0.78, height * 0.53, width * 0.81, height * 0.58)
  context.moveTo(width * 0.82, height * 0.58)
  context.quadraticCurveTo(width * 0.86, height * 0.51, width * 0.9, height * 0.58)
  context.stroke()
  context.restore()

  drawBoat(context, width, height, 0.86, 0.68, 1.35, palette)

  const island = [
    [0.72, 0.68],
    [0.79, 0.66],
    [0.87, 0.7],
    [0.84, 0.76],
    [0.76, 0.75],
  ] satisfies Point[]
  drawPolygon(context, island, width, height, palette.paperDeep, palette.line, 0.17)

  for (const [x, y, scale] of [
    [0.75, 0.73, 0.65],
    [0.79, 0.72, 0.8],
    [0.83, 0.74, 0.62],
    [0.88, 0.8, 0.8],
  ] as const) {
    drawTree(context, width, height, x, y, scale, palette, 0.42)
  }

  context.save()
  context.globalAlpha = 0.32
  context.strokeStyle = palette.line
  context.lineWidth = lineWidth(width, 0.68)
  for (let index = 0; index < 11; index += 1) {
    const y = height * (0.62 + index * 0.018)
    context.beginPath()
    context.moveTo(width * 0.72, y)
    context.quadraticCurveTo(width * 0.86, y - height * 0.006, width, y)
    context.stroke()
  }
  context.restore()
}

function drawConnectingMist(
  context: CanvasRenderingContext2D,
  width: number,
  height: number,
  palette: Palette,
): void {
  for (const [x, radius] of [
    [0.38, 0.11],
    [0.73, 0.1],
  ] as const) {
    const gradient = context.createRadialGradient(
      width * x,
      height * 0.52,
      0,
      width * x,
      height * 0.52,
      width * radius,
    )
    gradient.addColorStop(0, 'rgba(228, 220, 197, 0.66)')
    gradient.addColorStop(0.55, 'rgba(228, 220, 197, 0.24)')
    gradient.addColorStop(1, 'rgba(228, 220, 197, 0)')
    context.fillStyle = gradient
    context.fillRect(width * (x - radius), 0, width * radius * 2, height)
  }

  context.save()
  context.fillStyle = palette.paper
  for (let patch = 0; patch < 42; patch += 1) {
    const x = width * (0.02 + pseudoRandom(patch + 171) * 0.96)
    const y = height * (0.1 + pseudoRandom(patch + 211) * 0.78)
    const radius = width * (0.006 + pseudoRandom(patch + 251) * 0.018)
    context.globalAlpha = 0.15 + pseudoRandom(patch + 401) * 0.16
    context.beginPath()
    context.ellipse(
      x,
      y,
      radius * 2.2,
      radius * 0.72,
      pseudoRandom(patch + 291) * Math.PI,
      0,
      Math.PI * 2,
    )
    context.fill()
  }
  context.restore()
}

function drawTexture(
  context: CanvasRenderingContext2D,
  width: number,
  height: number,
  palette: Palette,
): void {
  context.save()
  context.fillStyle = palette.inkSoft
  for (let index = 0; index < 460; index += 1) {
    const x = pseudoRandom(index + 619) * width
    const y = pseudoRandom(index + 919) * height
    context.globalAlpha = 0.018 + pseudoRandom(index + 1219) * 0.032
    context.fillRect(x, y, lineWidth(width, 0.7), lineWidth(width, 0.7))
  }

  context.strokeStyle = palette.line
  for (let index = 0; index < 90; index += 1) {
    const x = pseudoRandom(index + 1523) * width
    const y = pseudoRandom(index + 1823) * height
    const length = width * (0.005 + pseudoRandom(index + 2123) * 0.022)
    context.globalAlpha = 0.035
    context.beginPath()
    context.moveTo(x, y)
    context.lineTo(x + length, y + (pseudoRandom(index + 2423) - 0.5) * 2)
    context.stroke()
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

  const palette = readPalette()
  lastPaletteSignature = paletteSignature(palette)
  drawPaper(context, canvas.width, canvas.height, palette)
  drawAtmosphericWash(context, canvas.width, canvas.height, palette)
  drawDistantRidges(context, canvas.width, canvas.height, palette)
  drawLandScene(context, canvas.width, canvas.height, palette)
  drawStormScene(context, canvas.width, canvas.height, palette)
  drawCityScene(context, canvas.width, canvas.height, palette)
  drawConnectingMist(context, canvas.width, canvas.height, palette)
  drawPigmentStrokes(context, canvas.width, canvas.height, palette)
  drawTexture(context, canvas.width, canvas.height, palette)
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
  scheduleDraw()

  if (typeof ResizeObserver !== 'undefined') {
    resizeObserver = new ResizeObserver(scheduleDraw)
    if (rootEl.value !== null) resizeObserver.observe(rootEl.value)
  }

  const themeRoot = rootEl.value?.closest<HTMLElement>('.handscroll') ?? null
  if (themeRoot !== null && typeof MutationObserver !== 'undefined') {
    themeObserver = new MutationObserver(scheduleThemeDraw)
    themeObserver.observe(themeRoot, { attributes: true, attributeFilter: ['style'] })
  }
})

onBeforeUnmount(() => {
  resizeObserver?.disconnect()
  resizeObserver = null
  themeObserver?.disconnect()
  themeObserver = null
  if (themeRedrawHandle !== null) clearTimeout(themeRedrawHandle)
  themeRedrawHandle = null
  if (frameHandle !== null) cancelFrame(frameHandle)
  frameHandle = null
})
</script>

<template>
  <div ref="rootEl" class="painting" @click="handleSurfaceClick">
    <canvas ref="canvasEl" class="painting__canvas" aria-hidden="true" />
    <InkLandscape />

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

.painting::before {
  content: '';
  position: absolute;
  inset: 0;
  z-index: 1;
  pointer-events: none;
  background:
    linear-gradient(
      108deg,
      color-mix(in oklab, var(--wash) 24%, transparent) 0%,
      color-mix(in oklab, var(--paper) 7%, transparent) 39%,
      color-mix(in oklab, var(--wash) 14%, transparent) 72%,
      color-mix(in oklab, var(--paper-deep) 22%, transparent) 100%
    ),
    radial-gradient(
      ellipse 42% 58% at 62% 48%,
      color-mix(in oklab, var(--wash) 18%, transparent) 0%,
      transparent 72%
    );
  mix-blend-mode: multiply;
  opacity: calc(0.54 + var(--tone) * 0.18);
}

.painting::after {
  content: '';
  position: absolute;
  inset: 0;
  z-index: 2;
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
  opacity: 0.12;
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
