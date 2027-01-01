export interface Config {
  theme: {
    scheme: 'auto' | 'light' | 'dark'
    variant:
      | 'vibrant'
      | 'expressive'
      | 'monochrome'
      | 'neutral'
      | 'tonal-spot'
      | 'fidelity'
      | 'content'
      | 'rainbow'
      | 'fruit-salad'
  }
}

/**
 * 配置快照
 */
export interface ConfigState {
  /** 单调递增的版本号,用于丢弃乱序到达的旧快照 */
  revision: number
  /** 按显示顺序排列的标签页 */
  config: Config
  /** 当前激活的标签页,没有标签页时为 null */
  activeTabId: string | null
}
