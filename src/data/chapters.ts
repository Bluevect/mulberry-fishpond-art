/**
 * 长卷的「骨架参数」：每页占多宽、什么色温、用什么主题色。
 *
 * **这里不放内容。** 图、文字、弹窗说明都直接写在各自的页面组件里
 * （`components/handscroll/chapters/Chapter*.vue`），改哪一页就只改那个文件。
 *
 * 这些参数之所以留在这里，是因为滚动与配色要跨页计算：
 * 跑道长度、章节边界、色温插值都需要一张总表。
 */

import { mixPalette, type Palette } from '@/utils/color'
import { clamp, inverseLerp, lerp, smoothstep } from '@/utils/math'

/**
 * 一页的图（类型定义在这里，内容写在页面组件里）。
 *
 * 素材的来源与授权状态见 README「素材来源」一节（现有三张图带图库水印，仅供内部演示）。
 */
export interface MediaSpec {
  /**
   * 图的实际地址。页面组件里用 `assetUrl('/assets/xxx.jpg')` 生成：
   * 部署到 GitHub Pages 项目页时会自动补上 `/<repo>/` 前缀，不要写死 `/assets/...`。
   */
  src: string
  /** 标题：弹窗标题，同时作为按钮的无障碍名称 */
  title: string
  /** 弹窗正文：一两句话，跟着图走，不要写成长文 */
  description: string
  /** 照片用 cover 铺满（会裁切）；示意图用 contain，别裁掉标注 */
  fit?: 'cover' | 'contain'
  /** 裁切重心（CSS object-position），只对 cover 有意义 */
  position?: string
  /** 白底示意图用 multiply 融进绢面，去掉生硬的白底 */
  blend?: 'multiply'
}

export interface Chapter {
  /** 稳定 id，同时用来选版式组件（见 HandscrollStage 的分发表） */
  id: string
  /** 卷上序号，用汉字大写，作为版面设计元素 */
  ordinal: string
  /** 本章在长卷中占的宽度（单位 vw），决定叙事节奏 */
  span: number
  /** 本章的色温：0 = 灾后灰蓝，1 = 桑基翠绿 */
  tone: number
  /** 本章中心处的主题色，滚动时在相邻章之间做 OKLab 插值 */
  palette: Palette
}

/** 「灾后灰蓝」——卷首，风雨未至或刚过。 */
const STORM: Palette = {
  paper: '#e6e0ce',
  paperDeep: '#c5bea7',
  wash: '#53666a',
  ink: '#1b2628',
  inkSoft: '#46565a',
  line: '#778387',
}

/** 桑基：桑叶绿开始占据画面。 */
const MULBERRY: Palette = {
  paper: '#e2dfca',
  paperDeep: '#bebf9f',
  wash: '#53634b',
  ink: '#1a251c',
  inkSoft: '#3e4d39',
  line: '#7b8566',
}

/** 卷尾：桑基翠绿 + 暖绢，作为落款处的收束。 */
const COLOPHON: Palette = {
  paper: '#ddd4b8',
  paperDeep: '#b7ad8d',
  wash: '#5f704e',
  ink: '#20271a',
  inkSoft: '#48503a',
  line: '#8a896e',
}

export const chapters: readonly Chapter[] = [
  { id: 'painting', ordinal: '壹', span: 268, tone: 0, palette: STORM },
  { id: 'data', ordinal: '贰', span: 108, tone: 0.58, palette: MULBERRY },
  { id: 'ecology', ordinal: '叁', span: 116, tone: 0.78, palette: MULBERRY },
  { id: 'colophon', ordinal: '肆', span: 76, tone: 1, palette: COLOPHON },
]

/** 每章中心在整卷中的归一化位置（0 → 1），供版式定位与测试使用。 */
export function chapterCenters(list: readonly Chapter[] = chapters): number[] {
  const total = list.reduce((sum, chapter) => sum + chapter.span, 0) || 1
  const centers: number[] = []
  let cursor = 0
  for (const chapter of list) {
    centers.push((cursor + chapter.span / 2) / total)
    cursor += chapter.span
  }
  return centers
}

/** 每章在整卷中的归一化结束位置（0 → 1），用来定位章界。 */
export function chapterBoundaries(list: readonly Chapter[] = chapters): number[] {
  const total = list.reduce((sum, chapter) => sum + chapter.span, 0) || 1
  const boundaries: number[] = []
  let cursor = 0
  for (const chapter of list) {
    cursor += chapter.span
    boundaries.push(cursor / total)
  }
  return boundaries
}

export interface Theme {
  palette: Palette
  /** 0 = 灾后灰蓝，1 = 桑基翠绿 */
  tone: number
}

/**
 * 根据「当前视口中心在整卷中的位置」求主题色。
 *
 * focus ∈ [0, 1]，0 是卷首、1 是卷尾。过渡带以章界为中心，宽度取相邻两章中
 * 较窄的一章；长卷章不会把换色拉长，各章交界处的色彩节奏保持一致。
 */
export function themeAt(focus: number, list: readonly Chapter[] = chapters): Theme {
  const first = list[0]
  if (!first) throw new Error('长卷至少需要一章')
  const last = list[list.length - 1] ?? first

  const boundaries = chapterBoundaries(list)
  const total = list.reduce((sum, chapter) => sum + chapter.span, 0) || 1
  const position = clamp(focus)

  if (list.length === 1) return { palette: first.palette, tone: first.tone }

  for (let i = 1; i < list.length; i += 1) {
    const boundary = boundaries[i - 1]
    const chapter = list[i]
    const previous = list[i - 1]
    if (boundary === undefined || chapter === undefined || previous === undefined) break

    const transitionWidth = Math.min(previous.span, chapter.span) / total
    const transitionStart = boundary - transitionWidth / 2
    const transitionEnd = boundary + transitionWidth / 2

    if (position < transitionStart) return { palette: previous.palette, tone: previous.tone }
    if (position > transitionEnd) continue

    const t = smoothstep(inverseLerp(transitionStart, transitionEnd, position))
    return {
      palette: mixPalette(previous.palette, chapter.palette, t),
      tone: lerp(previous.tone, chapter.tone, t),
    }
  }

  return { palette: last.palette, tone: last.tone }
}

