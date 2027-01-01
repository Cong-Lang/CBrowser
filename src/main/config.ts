import { Config } from '../shared/types/config'
import { getStore, hasStore, setStore } from './store'

const defaultConfig: Config = {
  theme: {
    scheme: 'auto',
    variant: 'expressive'
  }
}

export function getLocalConfig(): Config {
  if (!hasStore('config')) {
    return defaultConfig
  } else {
    const config = getStore('config') as Config
    return config
  }
}

export function setLocalConfig(config: Config): void {
  setStore('config', config)
}
