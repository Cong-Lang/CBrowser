<script setup lang="ts">
import type { HistoryState } from '@/shared/types/history'
import { onBeforeUnmount, onMounted, ref, useTemplateRef } from 'vue'

const PAGE_SIZE = 200

const emit = defineEmits<{ goTop: [] }>()

const histories = ref<HistoryState>([])
const offset = ref(0)
const hasMore = ref(true)
/** 视口是否停在列表顶部 */
const atTop = ref(true)
const showNewTip = ref(false)

const topSentinelRef = useTemplateRef('topSentinel')
const bottomSentinelRef = useTemplateRef('bottomSentinel')

let topObserver: IntersectionObserver | null = null
let bottomObserver: IntersectionObserver | null = null

const reload = async (): Promise<void> => {
  const page = await window.cb.history.getHistory(0, PAGE_SIZE)
  histories.value = page
  offset.value = page.length
  hasMore.value = page.length === PAGE_SIZE
  showNewTip.value = false
}

const loadMore = async (): Promise<void> => {
  if (!hasMore.value) return
  const page = await window.cb.history.getHistory(offset.value, PAGE_SIZE)
  if (!page.length) {
    hasMore.value = false
    return
  }
  histories.value = [...histories.value, ...page]
  offset.value += page.length
}

const jumpToLatest = async (): Promise<void> => {
  await reload()
  emit('goTop')
}

const openUrl = (url: string): void => {
  window.cb.tabs.create(url)
}

// 有新记录时若不在顶部只提示,在顶部则直接刷新
const stopListening = window.cb.history.onState(() => {
  if (atTop.value) {
    void reload()
  } else {
    showNewTip.value = true
  }
})

onMounted(async () => {
  await reload()

  if (topSentinelRef.value) {
    topObserver = new IntersectionObserver(([entry]) => {
      if (!entry) return
      atTop.value = entry.isIntersecting
      if (entry.isIntersecting && showNewTip.value) void reload()
    })
    topObserver.observe(topSentinelRef.value)
  }

  if (bottomSentinelRef.value) {
    bottomObserver = new IntersectionObserver(([entry]) => {
      if (entry?.isIntersecting) void loadMore()
    })
    bottomObserver.observe(bottomSentinelRef.value)
  }
})

onBeforeUnmount(() => {
  stopListening()
  topObserver?.disconnect()
  bottomObserver?.disconnect()
})
</script>
<template>
  <div id="history">
    <div ref="topSentinel" class="sentinel"></div>
    <Transition name="top-tip">
      <div v-if="showNewTip" class="top-tip">
        <m3e-button variant="filled" class="top-tip-button" @click="jumpToLatest">
          <m3e-icon slot="icon" name="arrow_upward"></m3e-icon>
          新记录
        </m3e-button>
      </div>
    </Transition>
    <m3e-action-list variant="segmented" class="action-list">
      <m3e-list-action
        v-for="[url, history] in histories"
        :key="url"
        class="action"
        @click="openUrl(url)"
      >
        <span class="action-text">{{ history.title }}</span>
        <span slot="supporting-text" class="action-text">{{ url }}</span>
      </m3e-list-action>
    </m3e-action-list>
    <div ref="bottomSentinel" class="sentinel"></div>
  </div>
</template>
<style lang="scss" scoped>
#history {
  height: 100%;
  width: 100%;
  .top-tip {
    position: absolute;
    top: 80px;
    left: 0;
    z-index: 10;
    width: 100%;
    display: flex;
    justify-content: center;
    align-items: center;
  }
  .sentinel {
    height: 0;
    width: 100%;
  }
  .action-list {
    .action {
      width: 100%;
      .action-text {
        display: -webkit-box;
        word-break: break-all;
        -webkit-line-clamp: 2;
        -webkit-box-orient: vertical;
        overflow: hidden;
        text-overflow: ellipsis;
      }
    }
  }
}

.top-tip-enter-active,
.top-tip-leave-active {
  transition: all 0.35s cubic-bezier(0.42, 1.67, 0.21, 0.9);
}
.top-tip-enter-from {
  opacity: 0;
  transform: translateY(-80px);
}
.top-tip-leave-to {
  opacity: 0;
  transform: translateY(-80px);
}
</style>
