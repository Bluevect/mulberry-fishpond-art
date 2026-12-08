# 长卷实现契约

当前版本按最新需求改为「一图到底，文在卷尾」，并保留生态循环交互：

- 使用 public/assets 中五张更新后的实景图，由 InkLandscape.vue 拼接成连续水墨长卷；CanvasScrollPainting.vue 保留淡墨底稿与四个点位。
- 图与图之间不插正文。图上只保留四个朱砂点位，点击弹出对应图注。
- 画卷之后接一段 ECharts 灾情风险图，最后以竖排题跋收卷。
- 数据图与卷尾之间保留桑基鱼塘 Canvas，可点选桑、蚕、鱼、泥并查看物质回环说明。
- 正文字体优先「魏晋楷体」，缺失时退回系统楷体。

## 1. 章节骨架

`src/data/chapters.ts` 只保留跨页计算需要的参数：

| id | 序号 | 内容 | span | tone |
| --- | --- | --- | ---: | ---: |
| `painting` | 壹 | Canvas 连续画卷与四个点位 | 268vw | 0 |
| `data` | 贰 | ECharts 极端情境风险图 | 108vw | 0.58 |
| `ecology` | 叁 | 桑基鱼塘循环 Canvas | 116vw | 0.78 |
| `colophon` | 肆 | 竖排题跋 | 76vw | 1 |

章节组件在 `HandscrollStage.vue` 中按 id 分发：

```text
painting -> ChapterPainting.vue
data     -> ChapterData.vue
ecology  -> ChapterCycle.vue
colophon -> ChapterColophon.vue
```

## 2. 连续画卷

`src/components/handscroll/CanvasScrollPainting.vue` 负责全部画面绘制：

1. InkLandscape.vue 按 5.png、1.png、4.png、2.png、3.jpg 的顺序拼接实景。SVG 色阶与轻微位移模拟淡墨笔触，CSS 蒙版柔化接缝，纸色正片叠底统一画面。提供原图对照按钮；薄雾和水纹动画尊重减少动态效果设置。底层 Canvas 用路径、椭圆、矩形和贝塞尔曲线构造淡墨背景。
2. 三段内容连续铺在同一张 canvas 上：
   - 左侧：水网、塘基、桑树、村舍、飞鸟与鱼塘格网；
   - 中段：台风云层、雨线、漫水塘面、翻塘鱼群、芦草与缺口塘基；
   - 右侧：城市楼群、桥梁、江面船只与江心沙洲。
3. 线条、暗部、水面和植被颜色均从舞台 CSS 变量读取，跟随长卷色调变化。
4. 纸纤维、墨点、淡墨晕染与拼接处纸雾全部由确定性程序绘制。
5. `ResizeObserver` 只在尺寸变化时重绘；卸载时断开观察并取消排队帧。
6. 拿不到 2D context 时保留纸色背景，不抛错，单测环境可以安全渲染。

### 点位与图注

点位内容定义在 `src/data/story.ts`：

```ts
export interface FieldNote {
  id: string
  marker: string
  kicker: string
  title: string
  body: string
}

export interface PaintingHotspot extends FieldNote {
  x: number
  y: number
}
```

- 点位按钮用百分比坐标压在 canvas 上，支持鼠标、触摸和键盘。
- 点击点位，或点击点位附近的画面区域，派发 `open-note`。
- `HandscrollStage.vue` 接住事件后打开 `StoryNoteDialog.vue`。
- 弹窗支持 `Esc`、点遮罩、关闭按钮；打开时焦点进入弹窗，关闭后还给触发按钮。

## 3. ECharts 风险图

`src/components/handscroll/ClimateRiskChart.vue` 使用 ECharts 6 的模块化引入，只注册柱状图、坐标轴、图例、提示和 Canvas renderer。

- 三个假设情境：常态、强降雨、复合灾害；不使用未经验证的厄尔尼诺类型风险排序。
- 三个指标：塘基漫溢、缺氧翻塘、补苗成本压力。
- 纵轴为 0–100 的风险指数；当前值明确标为「研究示意值」，正式数据来源待补。
- 颜色从舞台根节点的 CSS 变量读取，跟随长卷冷暖变化。
- `prefers-reduced-motion` 下关闭图表入场动画。
- 无 2D context 的测试环境不初始化 ECharts。

## 4. 生态转换 Canvas

`src/components/handscroll/chapters/ChapterCycle.vue` 重新接入原来的 `CycleCanvas.vue`：

- 左边塘基、桑树，右边池塘与线鱼，上方桑蚕，下方塘泥；
- 桑→蚕、蚕→鱼、塘泥→桑三条箭头由朱砂粒子串联；
- 悬停画面或标签、点击画布、点击「桑 / 蚕 / 鱼 / 泥」四枚小签均可切换高亮；
- 底部说明通过 `aria-live` 播报；
- 仅在进入视口时运行动画，减少动态效果偏好下只画静帧；
- 颜色从舞台 CSS 变量读取，跟随长卷主题色变化。

## 5. 竖排题跋

`ChapterText.vue` 支持可选的 `title` 与 `vertical`：

```ts
defineProps<{
  text: readonly string[]
  title?: string
  vertical?: boolean
}>()
```

卷尾使用：

```vue
<ChapterText title="水盈与韧性" :text="text" vertical />
```

- `writing-mode: vertical-rl`，`text-orientation: upright`。
- 题名在最右，段落向左成列。
- 移动端单独收窄字号与内边距，防止题名越出纸心。

## 6. 滚动引擎

滚动映射保持原实现，入口是 `src/composables/useHandscrollProgress.ts`：

```text
unrollScroll = viewportHeight * 0.8
panScroll    = (stripScrollWidth - paperWidth) * 0.72
runwayHeight = viewportHeight + unrollScroll + panScroll

travel  = clamp(scrollY - runwayTop, 0, unrollScroll + panScroll)
reveal  = easeOutCubic(clamp(travel / unrollScroll))
pan     = clamp((travel - unrollScroll) / panScroll)
progress = travel / (unrollScroll + panScroll)
```

逐帧只写 CSS 变量，不进入 Vue 响应式：

- `--progress`
- `--reveal`
- `--pan`
- `--roll-l` / `--roll-r`
- `--paper-w`
- `--tone`
- `--paper` / `--paper-deep` / `--wash` / `--ink` / `--ink-soft` / `--line`

主题色的渐变带以章界为中心，宽度取相邻两章中较窄的一章。这样第一章的长跨度不会把第一至第二章的换色区间拉长，各章界保持一致的过渡节奏。

只有当前章节与减少动态效果偏好使用 `ref`。

## 7. 弹窗层级

`StoryNoteDialog` 与 `OnboardingHint` 都必须挂在 `.handscroll` 根节点下，不能放进 sticky 舞台：

- sticky 舞台内部有 `overflow` 和 `transform` 祖先，`position: fixed` 会被裁切。
- 挂在根节点还能继承主题色变量。

## 8. 资源与部署

- 所有 `public/assets/` 路径必须经过 `assetUrl()`，避免 GitHub Pages 子路径 404。
- 正式提交前仍需替换带图库水印的实景源图，或补齐授权与来源说明。
- 生产构建：`pnpm build`。
- 本地预览：`pnpm dev`。

## 9. 调试

- 开发环境 URL 加 `?p=0.5` 可直接渲染整卷 50% 位置。
- 画卷点位坐标在 `src/data/story.ts`。
- Canvas 的墨色、水纹、纸雾和拼缝参数在 `CanvasScrollPainting.vue`。
- 图表示意数值与场景标签在 `ClimateRiskChart.vue`。

