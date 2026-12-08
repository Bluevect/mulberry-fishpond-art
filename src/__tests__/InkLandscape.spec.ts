import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import InkLandscape from '../components/handscroll/InkLandscape.vue'

describe('实景水墨长卷', () => {
  it('加载五张更新后的实景，并可切换原图对照', async () => {
    const wrapper = mount(InkLandscape)
    expect(wrapper.findAll('img').map((img) => img.attributes('src'))).toEqual([
      '/assets/mulberry-fishpond-5.png',
      '/assets/mulberry-fishpond-1.png',
      '/assets/mulberry-fishpond-4.png',
      '/assets/mulberry-fishpond-2.png',
      '/assets/mulberry-fishpond-3.jpg',
    ])
    await wrapper.get('button').trigger('click')
    expect(wrapper.classes()).toContain('ink-landscape--original')
    expect(wrapper.get('button').attributes('aria-pressed')).toBe('true')
    await wrapper.get('button').trigger('click')
    expect(wrapper.classes()).not.toContain('ink-landscape--original')
    wrapper.unmount()
  })

  it('单张图片加载失败时保留说明和其余画面', async () => {
    const wrapper = mount(InkLandscape)
    await wrapper.get('img').trigger('error')
    expect(wrapper.findAll('img')).toHaveLength(4)
    expect(wrapper.text()).toContain('图片暂不可用')
    wrapper.unmount()
  })
})
