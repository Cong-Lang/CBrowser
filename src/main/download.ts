import { session, type DownloadItem as DownloadInstance } from 'electron'
import { getShellWebContents } from './window'
import { DownloadChannel } from '../shared/ipc'
import type { DownloadItem, DownloadState } from '../shared/types/download'

interface DownloadRecord {
  fileName: string
  progress: number
}

const records: DownloadRecord[] = []
let revision = 0
let scheduled = false

function toItems(): DownloadItem[] {
  return records.map(({ fileName, progress }) => ({ fileName, progress }))
}

export function getDownloadSnapshot(): DownloadState {
  return { revision, downloads: toItems() }
}

function publish(): void {
  if (scheduled) return
  scheduled = true
  setImmediate(() => {
    scheduled = false
    revision += 1
    getShellWebContents()?.send(DownloadChannel.Data, getDownloadSnapshot())
  })
}

function trackDownload(item: DownloadInstance): void {
  const record: DownloadRecord = { fileName: item.getFilename(), progress: 0 }
  records.push(record)
  publish()

  item.on('updated', (_event, state) => {
    if (state === 'progressing' && !item.isPaused()) {
      const totalBytes = item.getTotalBytes()
      if (totalBytes > 0) {
        record.progress = Math.min(100, Math.round((item.getReceivedBytes() / totalBytes) * 100))
      }
    }
    publish()
  })

  item.once('done', (_event, state) => {
    if (state === 'completed') {
      record.progress = 100
    } else {
      console.warn(`[download] 下载中断 ${record.fileName}: ${state}`)
    }
    publish()
  })
}

/** 全局只需注册一次,否则每个新标签页都会重复监听 */
export function initDownloads(): void {
  session.defaultSession.on('will-download', (_event, item) => {
    trackDownload(item)
  })
}
