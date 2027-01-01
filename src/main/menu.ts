import { WebContentsView, type WebContents } from 'electron'
import { join } from 'node:path'
import type { Menu, MenuResult } from '../shared/types/menu'
import { MenuChannel } from '../shared/ipc'
import { forgetView, setOverlayView, updateLayout } from './window'

/**
 * 上下文菜单覆盖层
 * 只在菜单打开期间挂载,关闭后立即卸下
 * 每次请求带 requestId,结果只回传给发起者
 */

let menuView: WebContentsView | null = null
let ready: Promise<void> | null = null

/** 当前打开的菜单请求,没有菜单时为 null */
let pending: { requestId: string; requester: WebContents } | null = null

/** 请求序号,保证 requestId 唯一 */
let requestSeq = 0

export async function initMenu(): Promise<void> {
  if (menuView) return ready ?? Promise.resolve()

  const view = new WebContentsView({
    webPreferences: {
      preload: join(__dirname, '../preload/index.mjs'),
      sandbox: false,
      transparent: true
    }
  })
  menuView = view

  // 透明色必须写成 #00ffffff 这种带 alpha 的形式,否则解析出的颜色不对
  view.setBackgroundColor('#00ffffff')

  view.webContents.on('destroyed', () => {
    forgetView(view)
    if (menuView === view) {
      menuView = null
      ready = null
      pending = null
    }
  })

  ready = view.webContents.loadURL('cb-chrome://menu').then(() => undefined)
  await ready
}

/**
 * 打开上下文菜单
 * @param requester 发起请求的渲染进程,菜单结果只会回传给它
 * @returns 本次请求的 requestId
 */
export async function openMenu(
  requester: WebContents,
  items: Menu[],
  x: number,
  y: number
): Promise<string | null> {
  await initMenu()
  if (!menuView || menuView.webContents.isDestroyed()) return null

  // 上一个菜单还开着就先按取消处理,不让发起者一直等
  if (pending) {
    deliverResult(null)
  }

  const requestId = `menu-${++requestSeq}`
  pending = { requestId, requester }

  setOverlayView(menuView)
  updateLayout()
  menuView.setVisible(true)
  menuView.webContents.send(MenuChannel.Show, { requestId, items, x, y })
  // 菜单需要键盘焦点才能用方向键选择
  menuView.webContents.focus()

  return requestId
}

/** 关闭菜单并把结果回传给发起者 */
export function closeMenu(requestId: string, itemId: string | null): void {
  // requestId 不匹配说明是上一个菜单的迟到消息,直接忽略
  if (!pending || pending.requestId !== requestId) return
  deliverResult(itemId)
}

function deliverResult(itemId: string | null): void {
  const current = pending
  pending = null

  if (menuView && !menuView.webContents.isDestroyed()) {
    menuView.setVisible(false)
  }
  // 覆盖层用完即卸,内容视图重新成为唯一图层
  setOverlayView(null)

  if (!current) return
  const result: MenuResult = { requestId: current.requestId, itemId }
  if (!current.requester.isDestroyed()) {
    current.requester.send(MenuChannel.Result, result)
  }
}

/** 发起者消失时放弃菜单,避免覆盖层卡在屏幕上 */
export function abandonMenuFor(contents: WebContents): void {
  if (pending?.requester === contents) {
    deliverResult(null)
  }
}
