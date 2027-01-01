import { contextBridge, ipcRenderer } from 'electron'
import { electronAPI } from '@electron-toolkit/preload'
import 'electron-chrome-extensions/preload'
import 'electron-chrome-web-store/preload'
import { injectBrowserAction } from 'electron-chrome-extensions/browser-action'
import {
  ConfigChannel,
  DownloadChannel,
  ExtensionsChannel,
  HistoryChannel,
  MenuChannel,
  TabsChannel,
  WindowChannel
} from '../shared/ipc'
import type { TabsState } from '../shared/types/tabs'
import type { ExtensionsState } from '../shared/types/extensions'
import type { Menu, MenuResult } from '../shared/types/menu'
import type { CbApi, MenuShowPayload } from '../shared/types/api'
import type { DownloadState } from '../shared/types/download'
import type { WebviewSize } from '../shared/types/window'
import type { HistoryState } from '../shared/types/history'
import type { Config } from '../shared/types/config'

/** 订阅主进程推送,返回取消订阅函数 */
function subscribe<T>(channel: string, listener: (payload: T) => void): () => void {
  const handler = (_event: unknown, payload: T): void => listener(payload)
  ipcRenderer.on(channel, handler)
  return () => {
    ipcRenderer.removeListener(channel, handler)
  }
}

/**
 * 暴露给渲染进程的受限 API
 */
const api: CbApi = {
  tabs: {
    onState: (listener) => subscribe<TabsState>(TabsChannel.State, listener),
    get: () => ipcRenderer.invoke(TabsChannel.Get),
    create: (url?: string) => {
      ipcRenderer.send(TabsChannel.Create, url)
    },
    activate: (tabId: string) => {
      ipcRenderer.send(TabsChannel.Activate, tabId)
    },
    close: (tabId: string) => {
      ipcRenderer.send(TabsChannel.Close, tabId)
    },
    reorder: (orderedIds: string[]) => {
      ipcRenderer.send(TabsChannel.Reorder, orderedIds)
    },
    navigate: (tabId: string, input: string) => {
      ipcRenderer.send(TabsChannel.Navigate, tabId, input)
    },
    reload: (tabId: string) => {
      ipcRenderer.send(TabsChannel.Reload, tabId)
    }
  },
  extensions: {
    onState: (listener) => subscribe<ExtensionsState>(ExtensionsChannel.State, listener),
    get: () => ipcRenderer.invoke(ExtensionsChannel.Get)
  },
  contextMenu: {
    /** 打开上下文菜单并等待结果 */
    open(items: Menu[], x: number, y: number): Promise<string | null> {
      return new Promise((resolve) => {
        void ipcRenderer
          .invoke(MenuChannel.Open, { items, x, y })
          .then((requestId: string | null) => {
            if (!requestId) {
              resolve(null)
              return
            }
            const handler = (_event: unknown, result: MenuResult): void => {
              if (result.requestId !== requestId) return
              ipcRenderer.removeListener(MenuChannel.Result, handler)
              resolve(result.itemId)
            }
            ipcRenderer.on(MenuChannel.Result, handler)
          })
          .catch(() => resolve(null))
      })
    }
  },
  download: {
    onState: (listener) => subscribe<DownloadState>(DownloadChannel.Data, listener)
  },
  window: {
    updateSize: (size: WebviewSize) => {
      ipcRenderer.send(WindowChannel.UpdateSize, size)
    }
  },
  history: {
    getHistory: (offset: number, count: number): Promise<HistoryState> =>
      ipcRenderer.invoke(HistoryChannel.Get, offset, count),
    onState: (listener) => subscribe<HistoryState>(HistoryChannel.State, listener)
  },
  /** 仅菜单窗口使用 */
  menuHost: {
    onShow: (listener) => subscribe<MenuShowPayload>(MenuChannel.Show, listener),
    select: (requestId: string, itemId: string) => {
      ipcRenderer.send(MenuChannel.Select, requestId, itemId)
    },
    dismiss: (requestId: string) => {
      ipcRenderer.send(MenuChannel.Dismiss, requestId)
    }
  },
  config: {
    get: (): Promise<Config> => ipcRenderer.invoke(ConfigChannel.GetLocalConfig),
    set: (config: Config) => {
      ipcRenderer.send(ConfigChannel.SetLocalConfig, config)
    },
    onState: (listener) => subscribe<Config>(ConfigChannel.State, listener)
  }
}

injectBrowserAction()

if (process.contextIsolated) {
  try {
    contextBridge.exposeInMainWorld('electron', electronAPI)
    contextBridge.exposeInMainWorld('cb', api)
  } catch (error) {
    console.error(error)
  }
} else {
  // @ts-ignore (define in dts)
  window.electron = electronAPI
  // @ts-ignore (define in dts)
  window.cb = api
}
