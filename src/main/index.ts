import { app, BrowserWindow, ipcMain, protocol, session } from 'electron'
import { electronApp, optimizer } from '@electron-toolkit/utils'
import { installChromeWebStore } from 'electron-chrome-web-store'
import { ElectronChromeExtensions } from 'electron-chrome-extensions'
import type { MenuRequest } from '../shared/types/menu'
import type { Config } from '../shared/types/config'
import type { WebviewSize } from '../shared/types/window'
import {
  ConfigChannel,
  ExtensionsChannel,
  HistoryChannel,
  MenuChannel,
  TabsChannel,
  WindowChannel
} from '../shared/ipc'
import { privilegedSchemes, registerCbProtocol } from './protocol'
import { changeWebviewSize, createWindow, getMainWindow } from './window'
import {
  activateTab,
  closeTab,
  createTab,
  destroyAllTabs,
  getTabIdByWebContents,
  getTabs,
  getTabsSnapshot,
  initTabs,
  navigateTab,
  publishTabs,
  reloadTab,
  reorderTabs
} from './tabs'
import { abandonMenuFor, closeMenu, initMenu, openMenu } from './menu'
import { getExtensionsSnapshot, initExtensionsState } from './extensions'
import { getHistory, readHistory } from './history'
import { getLocalConfig, setLocalConfig } from './config'
import { initDownloads } from './download'

app.commandLine.appendSwitch('enable-gpu-rasterization')
protocol.registerSchemesAsPrivileged(privilegedSchemes)

app.whenReady().then(async () => {
  electronApp.setAppUserModelId('com.cb')

  app.on('browser-window-created', (_, window) => {
    optimizer.watchWindowShortcuts(window)
  })

  registerCbProtocol()

  const mainWindow = createWindow()

  // shell 渲染进程重载后本地状态会被清空,加载完成时重推一次
  mainWindow.webContents.on('did-finish-load', () => {
    publishTabs()
  })

  mainWindow.on('close', () => {
    destroyAllTabs()
  })

  const extensions = new ElectronChromeExtensions({
    license: 'GPL-3.0',
    session: session.defaultSession,
    // 让扩展的 chrome.tabs.create 走标签页系统
    createTab: async (details) => {
      const record = createTab(details.url ?? undefined, details.active !== false)
      if (!record) throw new Error('无法创建标签页')
      return [record.view.webContents, getMainWindow()]
    },
    selectTab: (tab) => {
      const id = getTabIdByWebContents(tab)
      if (id) activateTab(id)
    },
    removeTab: (tab) => {
      const id = getTabIdByWebContents(tab)
      if (id) closeTab(id)
    }
  })

  readHistory()
  initTabs(extensions)
  initDownloads()
  await installChromeWebStore({ session: session.defaultSession })
  initExtensionsState()
  await initMenu()
  createTab()
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit()
  }
})

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) {
    createWindow()
  }
})

app.on('web-contents-created', (_event, contents) => {
  contents.on('destroyed', () => {
    abandonMenuFor(contents)
  })
})

/** 只接受字符串参数的通道 */
function onString(channel: string, handler: (value: string) => void): void {
  ipcMain.on(channel, (_event, value: unknown) => {
    if (typeof value === 'string') handler(value)
  })
}

// 标签页

ipcMain.handle(TabsChannel.Get, () => getTabsSnapshot())

ipcMain.on(TabsChannel.Create, (_event, url: unknown) => {
  createTab(typeof url === 'string' ? url : undefined)
})

onString(TabsChannel.Activate, activateTab)
onString(TabsChannel.Reload, reloadTab)

ipcMain.on(TabsChannel.Close, (_event, tabId: unknown) => {
  if (typeof tabId !== 'string') return
  if (getTabs().length > 1) {
    closeTab(tabId)
  } else {
    getMainWindow().close()
  }
})

ipcMain.on(TabsChannel.Reorder, (_event, orderedIds: unknown) => {
  if (!Array.isArray(orderedIds) || !orderedIds.every((id) => typeof id === 'string')) return
  reorderTabs(orderedIds)
})

ipcMain.on(TabsChannel.Navigate, (_event, tabId: unknown, input: unknown) => {
  if (typeof tabId === 'string' && typeof input === 'string') {
    navigateTab(tabId, input)
  }
})

// 扩展

ipcMain.handle(ExtensionsChannel.Get, () => getExtensionsSnapshot())

// 上下文菜单

ipcMain.handle(MenuChannel.Open, async (event, payload: MenuRequest) => {
  if (!Array.isArray(payload?.items)) return null
  return openMenu(event.sender, payload.items, Number(payload.x) || 0, Number(payload.y) || 0)
})

ipcMain.on(MenuChannel.Select, (_event, requestId: unknown, itemId: unknown) => {
  if (typeof requestId === 'string' && typeof itemId === 'string') {
    closeMenu(requestId, itemId)
  }
})

onString(MenuChannel.Dismiss, (requestId) => closeMenu(requestId, null))

// 窗口

const isNullableNumber = (value: unknown): value is number | null =>
  value === null || typeof value === 'number'

ipcMain.on(WindowChannel.UpdateSize, (_event, size: unknown) => {
  if (!size || typeof size !== 'object') return

  const { x, y, width, height } = size as WebviewSize
  if (!isNullableNumber(x) || !isNullableNumber(y)) return
  if (typeof width !== 'number' || typeof height !== 'number') return
  changeWebviewSize({ x, y, width, height })
})

// 历史记录

ipcMain.handle(HistoryChannel.Get, (_event, offset: unknown, count: unknown) => {
  if (typeof offset !== 'number' || typeof count !== 'number') return []
  return getHistory(offset, count)
})

// 配置

ipcMain.handle(ConfigChannel.GetLocalConfig, () => getLocalConfig())

ipcMain.on(ConfigChannel.SetLocalConfig, (_event, config: unknown) => {
  if (!config || typeof config !== 'object') return
  setLocalConfig(config as Config)
})
