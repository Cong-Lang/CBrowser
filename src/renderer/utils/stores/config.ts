import type { Config } from '@/shared/types/config'
import { computed, ref, type WritableComputedRef } from 'vue'

const defaultConfig: Config = {
  theme: {
    scheme: 'auto',
    variant: 'expressive'
  }
}

const config = ref<Config>(defaultConfig)

const applyConfig = (value: Config): void => {
  config.value = value
}

// 启动时读取一次,之后跟随主进程推送
void window.cb.config.get().then(applyConfig)
window.cb.config.onState(applyConfig)

export function useConfig(): { config: WritableComputedRef<Config> } {
  return {
    // 读取走本地副本,写入时同步落盘
    config: computed({
      get: () => config.value,
      set: (value: Config) => {
        config.value = value
        window.cb.config.set(value)
      }
    })
  }
}
