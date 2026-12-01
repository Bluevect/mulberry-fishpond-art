import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'

import FullscreenToggle from '../components/handscroll/FullscreenToggle.vue'

let fullscreenElement: Element | null = null
let orientationLock: ReturnType<typeof vi.fn>
let orientationUnlock: ReturnType<typeof vi.fn>
let exitFullscreen: ReturnType<typeof vi.fn>

function mockFullscreenRequest(): ReturnType<typeof vi.fn> {
  const requestFullscreen = vi.fn(async () => {
    fullscreenElement = document.documentElement
    document.dispatchEvent(new Event('fullscreenchange'))
  })
  Object.defineProperty(document.documentElement, 'requestFullscreen', {
    configurable: true,
    value: requestFullscreen,
  })
  return requestFullscreen
}

function mockMobileViewport(): void {
  Object.defineProperty(window, 'innerWidth', { configurable: true, value: 390 })
  Object.defineProperty(window, 'innerHeight', { configurable: true, value: 844 })
}

describe('FullscreenToggle', () => {
  beforeEach(() => {
    window.localStorage.clear()
    Object.defineProperty(window, 'innerWidth', { configurable: true, value: 1024 })
    Object.defineProperty(window, 'innerHeight', { configurable: true, value: 768 })
    fullscreenElement = null
    orientationLock = vi.fn().mockResolvedValue(undefined)
    orientationUnlock = vi.fn()
    exitFullscreen = vi.fn(async () => {
      fullscreenElement = null
      document.dispatchEvent(new Event('fullscreenchange'))
    })

    Object.defineProperty(document, 'fullscreenElement', {
      configurable: true,
      get: () => fullscreenElement,
    })
    Object.defineProperty(document, 'exitFullscreen', {
      configurable: true,
      value: exitFullscreen,
    })
    Object.defineProperty(window.screen, 'orientation', {
      configurable: true,
      value: {
        lock: orientationLock,
        unlock: orientationUnlock,
      },
    })
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.restoreAllMocks()
    delete document.documentElement.dataset.fullscreenPrompt
  })

  it('进入全屏并锁定横屏，再次点击退出', async () => {
    const requestFullscreen = mockFullscreenRequest()
    const wrapper = mount(FullscreenToggle)
    const button = wrapper.get('.fullscreen-control__button')

    await button.trigger('click')
    await flushPromises()

    expect(requestFullscreen).toHaveBeenCalledTimes(1)
    expect(orientationLock).toHaveBeenCalledWith('landscape')
    expect(button.attributes('aria-pressed')).toBe('true')

    await button.trigger('click')
    await flushPromises()

    expect(exitFullscreen).toHaveBeenCalledTimes(1)
    expect(orientationUnlock).toHaveBeenCalledTimes(1)
    expect(button.attributes('aria-pressed')).toBe('false')

    wrapper.unmount()
  })

  it('浏览器不支持全屏时提示手动横置', async () => {
    Object.defineProperty(document.documentElement, 'requestFullscreen', {
      configurable: true,
      value: undefined,
    })
    Object.defineProperty(document.documentElement, 'webkitRequestFullscreen', {
      configurable: true,
      value: undefined,
    })

    const wrapper = mount(FullscreenToggle)
    await wrapper.get('.fullscreen-control__button').trigger('click')
    await flushPromises()

    expect(wrapper.get('[role="status"]').text()).toContain('请旋转手机')

    wrapper.unmount()
  })

  it('横屏锁定失败时保留全屏并给出提示', async () => {
    mockFullscreenRequest()
    orientationLock.mockRejectedValueOnce(new Error('unsupported'))

    const wrapper = mount(FullscreenToggle)
    const button = wrapper.get('.fullscreen-control__button')
    await button.trigger('click')
    await flushPromises()

    expect(button.attributes('aria-pressed')).toBe('true')
    expect(wrapper.get('[role="status"]').text()).toContain('请横置手机')

    wrapper.unmount()
  })

  it('手机每次进入都先询问', async () => {
    vi.useFakeTimers()
    mockMobileViewport()
    const wrapper = mount(FullscreenToggle, { props: { promptDelay: 10 } })

    await vi.advanceTimersByTimeAsync(20)
    await flushPromises()

    expect(wrapper.get('[role="dialog"]').text()).toContain('是否进入横屏全屏浏览')
    expect(document.documentElement.dataset.fullscreenPrompt).toBe('open')

    await wrapper.get('.fullscreen-prompt__button--quiet').trigger('click')

    expect(wrapper.find('[role="dialog"]').exists()).toBe(false)
    expect(document.documentElement.dataset.fullscreenPrompt).toBeUndefined()

    wrapper.unmount()

    const nextVisit = mount(FullscreenToggle, { props: { promptDelay: 10 } })
    await vi.advanceTimersByTimeAsync(20)
    await flushPromises()
    expect(nextVisit.find('[role="dialog"]').exists()).toBe(true)

    nextVisit.unmount()
  })

  it('手机选择进入全屏后调用全屏与横屏锁定', async () => {
    vi.useFakeTimers()
    mockMobileViewport()
    const requestFullscreen = mockFullscreenRequest()
    const wrapper = mount(FullscreenToggle, { props: { promptDelay: 10 } })

    await vi.advanceTimersByTimeAsync(20)
    await flushPromises()
    await wrapper.get('.fullscreen-prompt__button--primary').trigger('click')
    await flushPromises()

    expect(requestFullscreen).toHaveBeenCalledTimes(1)
    expect(orientationLock).toHaveBeenCalledWith('landscape')
    expect(wrapper.find('[role="dialog"]').exists()).toBe(false)

    wrapper.unmount()
  })
})
