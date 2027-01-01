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
          vibrant: '充满活力',
          expressive: '富有表现力',
          monochrome: '单色',
          neutral: '中性',
          'tonal-spot': '色调点',
          fidelity: '富达',
          content: '内容',
          rainbow: '彩虹',
          'fruit-salad': '水果沙拉'
        },
        default: 'expressive'
      }
    }
  }
}
