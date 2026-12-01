import { describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'

import CanvasScrollPainting from '../components/handscroll/CanvasScrollPainting.vue'

describe('CanvasScrollPainting', () => {
  it('没有 canvas 上下文也能渲染四个点位', () => {
    const spy = vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null)
    const wrapper = mount(CanvasScrollPainting)

    expect(wrapper.find('canvas.painting__canvas').exists()).toBe(true)
    expect(wrapper.findAll('.painting__hotspot')).toHaveLength(4)

    wrapper.unmount()
    spy.mockRestore()
  })

  it('点击点位会派发对应的图注', async () => {
    const spy = vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null)
    const wrapper = mount(CanvasScrollPainting)

    await wrapper.findAll('.painting__hotspot')[1]?.trigger('click')

    const emitted = wrapper.emitted('open-note')
    expect(emitted).toHaveLength(1)
    expect(emitted?.[0]?.[0]).toMatchObject({
      id: 'typhoon',
      title: '风雨一起来时，经验也会失效',
    })

    wrapper.unmount()
    spy.mockRestore()
  })
})
