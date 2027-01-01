import { webContents } from 'electron'
import type { Config } from '../shared/types/config'
import { ConfigChannel } from '../shared/ipc'
import { getStore, hasStore, setStore } from './store'

const CONFIG_KEY = 'config'

const defaultConfig: Config = {
  theme: {
    scheme: 'auto',
    variant: 'expressive'
  }
}

export function getLocalConfig(): Config {
  if (!hasStore(CONFIG_KEY)) return defaultConfig
  return getStore(CONFIG_KEY) as Config
}

export function setLocalConfig(config: Config): void {
  setStore(CONFIG_KEY, config)
  // 推送给所有渲染进程,让菜单这类独立窗口也能跟随最新主题
  for (const contents of webContents.getAllWebContents()) {
    if (!contents.isDestroyed()) contents.send(ConfigChannel.State, config)
  }
}
