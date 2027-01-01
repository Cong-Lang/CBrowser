import { Config } from '@/shared/types/config'
import { computed, ComputedRef, ref } from 'vue'

export const config = ref<Config>({
  theme: {
    scheme: 'auto',
    variant: 'expressive'
  }
})

let started = false

export function useConfig(): {
  config: ComputedRef<Config>
  updateConfig: () => Promise<void>
} {
  return {
    config: computed({
      get: () => {
        if (!started) {
          window.cb.config.get().then((newConfig) => {
            config.value = newConfig
          })
          started = true
        }
        return config.value
      },
      set: (val) => {
        config.value = val
        window.cb.config.set(config.value)
      }
    }),
    updateConfig: async () => {
      const newConfig = await window.cb.config.get()
      config.value = newConfig
    }
  }
}
