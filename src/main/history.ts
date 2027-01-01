import { HistoryChannel } from '../shared/ipc'
import type { History } from '../shared/types/history'
import { getStore, setStore } from './store'
import { getShellWebContents } from './window'

const HISTORY_CACHE_KEY = 'history'
const BROADCAST_COUNT = 200

let histories = new Map<string, History>()
let broadcastScheduled = false

/** 记录一次访问,同一地址只保留最新一条 */
export function setLink(url: string, title: string): void {
  histories.delete(url)
  histories.set(url, { time: Date.now(), title })
  scheduleBroadcast()
  saveHistory()
}

/** 页面标题更新后刷新对应记录 */
export function updateLinkData(url: string, title: string): void {
  const record = histories.get(url)
  if (record) {
    record.title = title
  } else {
    histories.set(url, { time: Date.now(), title })
  }
  scheduleBroadcast()
  saveHistory()
}

/** 按访问时间倒序分页读取 */
export function getHistory(offset = 0, count?: number): [string, History][] {
  const entries = Array.from(histories.entries()).reverse()
  return count === undefined ? entries : entries.slice(offset, offset + count)
}

function scheduleBroadcast(): void {
  if (broadcastScheduled) return
  broadcastScheduled = true
  setImmediate(() => {
    broadcastScheduled = false
    getShellWebContents()?.send(HistoryChannel.State, getHistory(0, BROADCAST_COUNT))
  })
}

function saveHistory(): void {
  setStore(HISTORY_CACHE_KEY, Array.from(histories.entries()))
}

export function readHistory(): void {
  const localHistory = getStore(HISTORY_CACHE_KEY)
  if (isHistoryArray(localHistory)) {
    histories = new Map(localHistory)
  }
}

function isHistoryArray(value: unknown): value is [string, History][] {
  if (!Array.isArray(value)) return false
  return value.every(
    (item) =>
      Array.isArray(item) &&
      item.length === 2 &&
      typeof item[0] === 'string' &&
      typeof item[1] === 'object' &&
      item[1] !== null
  )
}
