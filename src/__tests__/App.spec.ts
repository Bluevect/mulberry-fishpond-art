import { describe, expect, it } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'

import App from '../App.vue'
import ScrollStoryView from '../views/ScrollStoryView.vue'

/**
 * 冒烟测试：根路由能挂上长卷舞台，连续画卷、数据图、循环模型和卷尾题跋都渲染出来。
 * 内容（图与文字）写在各自的页面组件里，所以这里从渲染结果反查，
 * 而不是去 datasource 里查（data/chapters.ts 只有骨架参数）。
 */
describe('App', () => {
  it('根路由渲染连续画卷、数据图、循环模型与竖排卷尾', async () => {
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [{ path: '/', name: 'handscroll', component: ScrollStoryView }],
    })
    await router.push('/')
    await router.isReady()

    const wrapper = mount(App, { global: { plugins: [router] } })
    await flushPromises()

    expect(wrapper.find('section.handscroll').exists()).toBe(true)

    // 画卷、数据录、生态转换与卷尾各占一段，舞台负责按 id 分发
    const pages = wrapper.findAll('section.chapter')
    expect(pages).toHaveLength(4)
    for (const id of ['painting', 'data', 'ecology', 'colophon']) {
      expect(wrapper.find(`[data-chapter="${id}"]`).exists()).toBe(true)
    }

    // 图片中间不再插入正文，只在卷尾保留一块竖排题跋
    const textBlocks = wrapper.findAll('.chapter-text')
    expect(textBlocks).toHaveLength(1)
    expect(textBlocks[0]?.classes()).toContain('chapter-text--vertical')
    expect(textBlocks[0]?.findAll('p').length).toBeGreaterThanOrEqual(2)
    expect(textBlocks[0]?.text().length).toBeGreaterThan(40)

    // 三张实景图合成一块画布，图上保留可点击点位
    expect(wrapper.findAll('.painting__canvas')).toHaveLength(1)
    expect(wrapper.findAll('.painting__hotspot')).toHaveLength(4)

    // 第二段默认呈现有来源的灾情记录，也可切换到研究示意图
    expect(wrapper.text()).toContain('13,054')
    expect(wrapper.text()).toContain('38,107')
    expect(wrapper.text()).toContain('411.8')
    expect(wrapper.text()).toContain('150')
    expect(wrapper.find('.climate-chart__canvas').exists()).toBe(false)
    await wrapper.get('.climate-chart__views button:nth-child(2)').trigger('click')
    await flushPromises()
    expect(wrapper.find('.climate-chart__canvas').exists()).toBe(true)
    expect(wrapper.text()).toContain('研究示意值')
    expect(wrapper.findAll('.climate-chart__filter')).toHaveLength(4)
    expect(wrapper.get('.climate-chart__filter--active').text()).toBe('三项合览')
    await wrapper.get('.climate-chart__filter:nth-child(2)').trigger('click')
    expect(wrapper.get('.climate-chart__filter:nth-child(2)').attributes('aria-pressed')).toBe(
      'true',
    )

    // 第三段是保留的桑基鱼塘循环 canvas 交互
    expect(wrapper.find('.cycle-canvas__art').exists()).toBe(true)
    expect(wrapper.findAll('.cycle-canvas__chip')).toHaveLength(4)
    expect(wrapper.text()).toContain('桑叶养蚕 · 蚕沙喂鱼 · 塘泥肥桑')

    // 首次进入的引导：左上角常驻一枚说明图标
    expect(wrapper.find('.onboarding__button').exists()).toBe(true)
    expect(wrapper.find('.fullscreen-control__button').exists()).toBe(true)

    await wrapper.get('.painting__hotspot').trigger('click')
    expect(wrapper.find('.field-note').exists()).toBe(true)
    expect(wrapper.text()).toContain('岛由水养，也由水围')

    wrapper.unmount()
  })
})
