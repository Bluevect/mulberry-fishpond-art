<script setup lang="ts">
import { onMounted, ref } from 'vue'

const canvas = ref<HTMLCanvasElement | null>(null)

// 一笔叶片从根部收锋，回笔的弧度决定叶腹的宽度。
function leaf(ctx: CanvasRenderingContext2D, x: number, y: number, dx: number, dy: number) {
  ctx.beginPath()
  ctx.moveTo(x, y)
  ctx.quadraticCurveTo(x + dx * 0.4, y + dy * 0.96, x + dx, y + dy)
  ctx.quadraticCurveTo(x + dx * 0.57, y + dy * 0.98 + 7, x, y)
  ctx.fill()
}

onMounted(() => {
  const ctx = canvas.value?.getContext('2d')
  if (!ctx) return
  ctx.scale(2, 2)
  ctx.lineCap = 'round'
  // 各茎共生于一段塘岸，向水面散开。
  const reeds = [
    [53, -39, 75],
    [70, -52, 104],
    [79, -15, 120],
    [82, 20, 97],
    [90, 46, 147],
    [103, 72, 109],
    [120, 46, 71],
    [137, 62, 61],
  ] as const
  reeds.forEach(([root, lean, height], i) => {
    const base = 171 + (i % 3) * 2
    const ink = i % 3 === 0 ? '#526255' : '#263c33'
    ctx.fillStyle = ctx.strokeStyle = ink
    ctx.globalAlpha = 0.48 + (i % 3) * 0.13
    ctx.lineWidth = 1.1 + (i % 2) * 0.55
    ctx.beginPath()
    ctx.moveTo(root, base)
    ctx.quadraticCurveTo(root + lean * 0.22, base - height * 0.69, root + lean, base - height)
    ctx.stroke()
    leaf(ctx, root + lean * 0.11, base - height * 0.29, lean * 1.14, -height * 0.37)
    leaf(ctx, root + lean * 0.32, base - height * 0.57, -lean * 0.66, -height * 0.31)

    // 芦花用错落的短笔点出，让细茎仍可透出。
    for (let tuft = 0; tuft < 7; tuft++) {
      const t = tuft / 7
      leaf(
        ctx,
        root + lean * (1 + t * 0.19),
        base - height - t * 12,
        lean * (0.19 + (tuft % 2) * 0.09),
        -7 + t * 3,
      )
    }
  })

  ctx.fillStyle = '#435a51'
  for (let i = 0; i < 17; i++) {
    const x = 18 + ((i * 43) % 235)
    const y = 173 + ((i * 7) % 19)
    ctx.globalAlpha = 0.1 + (i % 4) * 0.045
    leaf(ctx, x, y, 18 + ((i * 13) % 56), -1.8)
  }
})
</script>

<template>
  <canvas ref="canvas" width="640" height="400" aria-hidden="true" />
</template>
