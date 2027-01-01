import { WebContentsView, session, type BrowserWindow, type WebContents } from 'electron'
import { ElectronChromeExtensions } from 'electron-chrome-extensions'
import { buildChromeContextMenu } from 'electron-chrome-context-menu'
import type { Tab, TabsState } from '../shared/types/tabs'
import {
  forgetView,
  getMainWindow,
  getShellWebContents,
  hasMainWindow,
  setContentView
} from './window'
import { TabsChannel } from '../shared/ipc'
import { setLink, updateLinkData } from './history'

const DEFAULT_URL = 'https://www.bing.com'
const USER_AGENT_PATTERN = /Electron\/(\d+\.\d+\.\d+(?:-[a-zA-Z0-9.]+)?)\s?/g

interface TabRecord {
  id: string
  view: WebContentsView
  url: string
  title: string
  icon: string
  /** 渲染进程是否已崩溃 */
  crash: boolean
  /** 是否正在加载,取值来自 `webContents.isLoading()` */
  loading: boolean
  destroyed: boolean
}

/** id 递增计数器 */
let nextTabSeq = 1

/** 快照版本号,每次状态变更递增 */
let revision = 0

const tabs: TabRecord[] = []
let activeTabId: string | null = null
let extensions: ElectronChromeExtensions | null = null
let broadcastScheduled = false

export function initTabs(instance: ElectronChromeExtensions): void {
  extensions = instance
}

function findTab(tabId: string): TabRecord | undefined {
  return tabs.find((tab) => tab.id === tabId && !tab.destroyed)
}

function toSnapshot(): TabsState {
  return {
    revision,
    activeTabId,
    tabs: tabs
      .filter((tab) => !tab.destroyed)
      .map<Tab>((tab) => ({
        id: tab.id,
        url: tab.url,
        title: tab.title,
        icon: tab.icon,
        loading: tab.loading,
        crash: tab.crash
      }))
  }
}

/** 当前所有标签页 */
export function getTabs(): TabRecord[] {
  return tabs
}

/** 供 `tabs:get` 使用,不改变 revision */
export function getTabsSnapshot(): TabsState {
  return toSnapshot()
}

/** 由 webContents 反查标签页 id */
export function getTabIdByWebContents(contents: WebContents): string | null {
  const record = tabs.find((tab) => !tab.destroyed && tab.view.webContents === contents)
  return record ? record.id : null
}

/** 合并同一轮事件里的多次变更,只推送一次快照 */
export function publishTabs(): void {
  if (broadcastScheduled) return
  broadcastScheduled = true
  setImmediate(() => {
    broadcastScheduled = false
    revision += 1
    getShellWebContents()?.send(TabsChannel.State, toSnapshot())
  })
}

/** 把地址栏文本转成可导航的 URL */
export function resolveUserInput(input: string): string {
  const text = input.trim()
  if (!text) return DEFAULT_URL

  if (/^[a-z][a-z0-9+\-.]*:/i.test(text)) return text

  const looksLikeHost = /^[^\s/?#]+\.[^\s/?#]+/.test(text) || text.startsWith('localhost')
  if (looksLikeHost) return `https://${text}`

  return `https://www.bing.com/search?q=${encodeURIComponent(text)}`
}

function applyActive(tabId: string | null): void {
  activeTabId = tabId
  const record = tabId ? findTab(tabId) : undefined
  setContentView(record ? record.view : null)
  // 同步给扩展系统,否则 chrome.tabs.query({ active: true }) 会返回旧标签页
  if (record && extensions && !record.view.webContents.isDestroyed()) {
    extensions.selectTab(record.view.webContents)
  }
}

export function activateTab(tabId: string): void {
  const record = findTab(tabId)
  if (!record || record.id === activeTabId) return
  applyActive(record.id)
  publishTabs()
}

/** 按给定 id 顺序重排,未提到的标签页保持原相对顺序排在后面 */
export function reorderTabs(orderedIds: string[]): void {
  const rank = new Map(orderedIds.map((id, index) => [id, index]))
  const fallback = orderedIds.length
  const reordered = [...tabs].sort(
    (a, b) => (rank.get(a.id) ?? fallback) - (rank.get(b.id) ?? fallback)
  )

  if (reordered.every((record, index) => tabs[index] === record)) return

  tabs.splice(0, tabs.length, ...reordered)
  publishTabs()
}

export function navigateTab(tabId: string, input: string): void {
  const record = findTab(tabId)
  if (!record || record.view.webContents.isDestroyed()) return
  const url = resolveUserInput(input)
  record.url = url
  publishTabs()
  record.view.webContents.loadURL(url).catch((error) => {
    console.warn(`[tabs] 导航失败 ${url}:`, error)
  })
}

export function reloadTab(tabId: string): void {
  const record = findTab(tabId)
  if (!record || record.view.webContents.isDestroyed()) return
  record.view.webContents.reload()
}

export function closeTab(tabId: string): void {
  const record = findTab(tabId)
  if (!record) return
  // 状态清理统一放在 destroyed 回调里,保证任何关闭来源的结果一致
  if (record.view.webContents.isDestroyed()) {
    disposeTab(record)
  } else {
    record.view.webContents.close()
  }
}

function disposeTab(record: TabRecord): void {
  if (record.destroyed) return
  record.destroyed = true

  const index = tabs.indexOf(record)
  if (index !== -1) tabs.splice(index, 1)

  forgetView(record.view)
  if (extensions && !record.view.webContents.isDestroyed()) {
    extensions.removeTab(record.view.webContents)
  }

  if (activeTabId === record.id) {
    // 优先激活原位置的邻居
    const fallback = tabs[Math.min(index, tabs.length - 1)]
    applyActive(fallback ? fallback.id : null)
  }

  publishTabs()
}

export function createTab(url?: string, activate = true): TabRecord | null {
  if (!extensions || !hasMainWindow()) return null

  const mainWindow = getMainWindow()
  const browserSession = session.defaultSession
  const record: TabRecord = {
    id: `tab-${nextTabSeq++}`,
    view: new WebContentsView({ webPreferences: { session: browserSession } }),
    url: url ? resolveUserInput(url) : DEFAULT_URL,
    title: '',
    icon: '',
    loading: false,
    crash: false,
    destroyed: false
  }

  record.view.setBorderRadius(16)
  tabs.push(record)
  extensions.addTab(record.view.webContents, mainWindow)
  record.view.webContents.setUserAgent(
    browserSession.getUserAgent().replace(USER_AGENT_PATTERN, '').trim()
  )

  attachTabEvents(record, mainWindow)

  if (activate) {
    applyActive(record.id)
  }
  // 先让渲染进程看到标签页,再发起加载
  publishTabs()

  record.view.webContents.loadURL(record.url).catch((error) => {
    // 加载失败不影响标签页存在,真实地址由导航事件同步
    console.warn(`[tabs] 首次加载失败 ${record.url}:`, error)
  })

  return record
}

function attachTabEvents(record: TabRecord, mainWindow: BrowserWindow): void {
  const contents = record.view.webContents
  const alive = (): boolean => !record.destroyed && !contents.isDestroyed()

  contents.setWindowOpenHandler(({ url }) => {
    createTab(url)
    return { action: 'deny' }
  })

  contents.on('page-title-updated', (event, title) => {
    event.preventDefault()
    if (!alive() || record.title === title) return
    record.title = title
    updateLinkData(record.url, title)
    publishTabs()
  })

  contents.on('page-favicon-updated', (event, favicons) => {
    event.preventDefault()
    const icon = favicons[0]
    if (!alive() || !icon) return
    const nextIcon = `cb-icon:${encodeURIComponent(icon)}`
    if (record.icon === nextIcon) return
    record.icon = nextIcon
    publishTabs()
  })

  // 只关心主框架的地址变化
  const syncUrl = (url: string, isMainFrame: boolean): void => {
    if (!isMainFrame || !alive()) return
    record.icon = ''
    record.crash = false
    record.url = url
    publishTabs()
  }

  contents.on('did-start-navigation', (details) => {
    syncUrl(details.url, details.isMainFrame)
  })

  contents.on('did-navigate', (_event, url) => {
    setLink(url, record.title)
    syncUrl(url, true)
  })

  contents.on('did-navigate-in-page', (_event, url, isMainFrame) => {
    syncUrl(url, isMainFrame)
  })

  // 加载状态直接读 `webContents.isLoading()`,不自己累加计数
  const syncLoading = (): void => {
    if (!alive()) return
    record.crash = false
    record.loading = contents.isLoading()
    publishTabs()
  }

  contents.on('did-start-loading', syncLoading)
  contents.on('did-stop-loading', syncLoading)
  contents.on('did-finish-load', syncLoading)
  contents.on('did-fail-load', (_event, errorCode, errorDescription, _url, isMainFrame) => {
    syncLoading()
    // -3 是用户主动中断,不算错误
    if (isMainFrame && errorCode !== -3) {
      console.warn(`[tabs] 加载失败 ${errorCode}: ${errorDescription}`)
    }
  })

  contents.on('render-process-gone', () => {
    if (record.destroyed) return
    record.crash = true
    record.loading = false
    publishTabs()
  })

  contents.on('destroyed', () => {
    disposeTab(record)
  })

  contents.on('context-menu', (_event, params) => {
    if (!alive()) return
    const menu = buildChromeContextMenu({
      params,
      webContents: contents,
      openLink: (url) => {
        createTab(url)
      },
      labels: {
        undo: '撤销      ',
        redo: '重做      ',
        cut: '剪切      ',
        copy: '复制      ',
        delete: '删除      ',
        paste: '粘贴      ',
        selectAll: '全选      ',
        back: '返回      ',
        forward: '前进      ',
        reload: '刷新      ',
        inspect: '检查      ',
        addToDictionary: '添加至字典      ',
        exitFullScreen: '退出全屏模式      ',
        emoji: '表情符号与符号   ',
        openInNewTab: () => '在新标签页中打开链接      ',
        openInNewWindow: () => '在新窗口中打开链接      ',
        copyAddress: () => '复制链接地址      '
      }
    })
    menu.popup({ window: mainWindow })
  })
}

/** 窗口关闭时释放所有标签页 */
export function destroyAllTabs(): void {
  for (const record of [...tabs]) {
    if (!record.view.webContents.isDestroyed()) {
      record.view.webContents.close()
    }
    disposeTab(record)
  }
}
