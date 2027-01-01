export const configItems = {
  theme: {
    items: {
      scheme: {
        name: '配色方案',
        type: 'selector',
        items: { auto: '自动', light: '浅色', dark: '深色' },
        default: 'auto'
      },
      variant: {
        name: '颜色变体',
        type: 'selector',
        items: {
          vibrant: '色调点',
          expressive: '充满活力',
          monochrome: '富达',
          neutral: '富有表现力',
          'tonal-spot': '单色',
          fidelity: '中性',
          rainbow: '彩虹',
          'fruit-salad': '水果沙拉'
        },
        default: 'expressive'
      }
    }
  }
}
