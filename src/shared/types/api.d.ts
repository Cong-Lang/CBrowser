import type { TabsState } from './tabs'
import type { ExtensionsState } from './extensions'
import type { Menu } from './menu'
import type { DownloadState } from './download'
import type { WebviewSize } from './window'
import type { HistoryState } from './history'
import type { Config } from './config'

/**
 * `window.cb` 的契约
 * 订阅方法统一返回取消订阅函数
 */
export interface CbTabsApi {
  onState(listener: (state: TabsState) => void): () => void
  get(): Promise<TabsState>
  create(url?: string): void
  activate(tabId: string): void
  close(tabId: string): void
  reorder(orderedIds: string[]): void
  navigate(tabId: string, input: string): void
  reload(tabId: string): void
}

export interface CbExtensionsApi {
  onState(listener: (state: ExtensionsState) => void): () => void
  get(): Promise<ExtensionsState>
}

export interface CbContextMenuApi {
  /** 打开菜单,返回选中项的 id;取消时返回 null */
  open(items: Menu[], x: number, y: number): Promise<string | null>
}

export interface MenuShowPayload {
  requestId: string
  items: Menu[]
  x: number
  y: number
}

export interface CbDownloadApi {
  onState(listener: (state: DownloadState) => void): () => void
}

/** 仅上下文菜单窗口使用 */
export interface CbMenuHostApi {
  onShow(listener: (payload: MenuShowPayload) => void): () => void
  select(requestId: string, itemId: string): void
  dismiss(requestId: string): void
}

export interface CbWindowApi {
  updateSize(size: WebviewSize): void
}

export interface CbHistoryApi {
  getHistory(offset: number, count: number): Promise<HistoryState>
  onState(listener: (state: HistoryState) => void): () => void
}

export interface CbConfigApi {
  get(): Promise<Config>
  set(config: Config): void
  onState(listener: (config: Config) => void): () => void
}

export interface CbApi {
  tabs: CbTabsApi
  extensions: CbExtensionsApi
  contextMenu: CbContextMenuApi
  download: CbDownloadApi
  window: CbWindowApi
  history: CbHistoryApi
  menuHost: CbMenuHostApi
  config: CbConfigApi
}
