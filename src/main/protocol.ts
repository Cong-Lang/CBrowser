import { protocol, net } from 'electron'
import { join, normalize, extname } from 'node:path'
import { existsSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { is } from '@electron-toolkit/utils'

export const CB_SCHEME = 'cb-chrome'
export const ICON_SCHEME = 'cb-icon'

export const privilegedSchemes = [
  {
    scheme: CB_SCHEME,
    privileges: {
      standard: true,
      secure: true,
      supportFetchAPI: true,
      corsEnabled: true,
      bypassCSP: true
    }
  },
  {
    scheme: ICON_SCHEME,
    privileges: {
      standard: false,
      secure: true,
      supportFetchAPI: true,
      corsEnabled: true,
      bypassCSP: true
    }
  }
]

/**
 * 开发模式下先按页面目录取资源,404 时回退到 renderer 根目录
 *
 * Vite 开发服务器以 src/renderer 为根,模块 URL 有两种形态:
 * - 页面自己的模块:/menu/src/App.vue
 * - 跨页面共享的模块:如 /utils/stores/config.ts
 * 只拼页面目录会让共享模块变成 /menu/utils/... 而 404
 */
async function fetchWithFallback(pageScoped: string, rootScoped: string): Promise<Response> {
  const response = await fetch(pageScoped)
  if (response.status !== 404) return response
  return fetch(rootScoped)
}

/** 去掉子路径开头重复的页面名,得到相对页面目录的路径 */
function stripPagePrefix(subPath: string, pageName: string): string {
  return subPath.startsWith(`/${pageName}/`) ? subPath.slice(pageName.length + 1) : subPath
}

export function registerCbProtocol(): void {
  protocol.handle(CB_SCHEME, (request: Request): Promise<Response> => {
    const url = new URL(request.url)
    const pageName = url.hostname
    const subPath = url.pathname

    if (is.dev && process.env['ELECTRON_RENDERER_URL']) {
      const devBase = process.env['ELECTRON_RENDERER_URL']

      // Vite 开发服务器的内部路径
      if (
        subPath.startsWith('/@fs/') ||
        subPath.startsWith('/@id/') ||
        subPath.startsWith('/@vite/') ||
        subPath.startsWith('/node_modules/')
      ) {
        return fetch(`${devBase}${subPath}${url.search}`)
      }

      // HTML 页面本体
      if (subPath === '/' || !extname(subPath)) {
        return fetch(`${devBase}/${pageName}/index.html`)
      }

      const cleanSubPath = stripPagePrefix(subPath, pageName)
      return fetchWithFallback(
        `${devBase}/${pageName}${cleanSubPath}${url.search}`,
        `${devBase}${cleanSubPath}${url.search}`
      )
    }

    // 生产环境同样先按页面目录找,再回退到 renderer 根目录
    // 打包后的 index.html 引用 ../assets/xxx.js,解析后是 /assets/xxx.js
    // 只拼页面目录会让菜单页的脚本和样式全部 404
    if (subPath === '/' || !extname(subPath)) {
      return serveFile(join(__dirname, '../renderer', pageName, 'index.html'))
    }

    const rendererRoot = join(__dirname, '../renderer')
    const cleanSubPath = stripPagePrefix(subPath, pageName)
    const candidates = [
      join(rendererRoot, pageName, normalize(cleanSubPath)),
      join(rendererRoot, normalize(cleanSubPath))
    ]
    const resolved = candidates.find((candidate) => existsSync(candidate)) ?? candidates[0]

    return serveFile(resolved)
  })

  protocol.handle(ICON_SCHEME, (request: Request): Promise<Response> => {
    const url = new URL(request.url)
    const iconUrl = decodeURIComponent(url.href.slice(url.protocol.length))
    return net.fetch(iconUrl)
  })
}

function serveFile(absolutePath: string): Promise<Response> {
  return net.fetch(pathToFileURL(absolutePath).toString())
}
