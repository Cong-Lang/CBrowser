<script setup lang="ts">
import { computed, defineAsyncComponent, markRaw, ref, useTemplateRef } from 'vue'

const pages = {
  home: {
    name: 'home',
    title: '首页',
    component: markRaw(defineAsyncComponent(() => import('./Sidebar/Home.vue')))
  },
  history: {
    name: 'history',
    title: '历史记录',
    component: markRaw(defineAsyncComponent(() => import('./Sidebar/History.vue')))
  },
  theme: {
    name: 'theme',
    title: '主题',
    component: markRaw(defineAsyncComponent(() => import('./Sidebar/Theme.vue')))
  }
}

type Page = (typeof pages)[keyof typeof pages]

const currentPage = ref<Page>(pages.home)
const pageStack = ref<Page[]>([])
const canGoBack = computed(() => pageStack.value.length > 0)
const scrollContentRef = useTemplateRef('scrollContent')

const goPage = (name: string): void => {
  const next = pages[name as keyof typeof pages]
  if (!next) return
  pageStack.value.push(currentPage.value)
  currentPage.value = next
}

const backPage = (): void => {
  const previous = pageStack.value.pop()
  if (previous) currentPage.value = previous
}

const scrollToTop = (): void => {
  scrollContentRef.value?.scrollTo({ behavior: 'smooth', top: 0 })
}
</script>
<template>
  <div id="sidebar" ref="scrollContent">
    <m3e-app-bar class="app-bar" for="sidebar">
      <m3e-icon-button slot="leading" aria-label="Back" @click="backPage">
        <m3e-icon name="arrow_back"></m3e-icon>
        <m3e-drawer-toggle v-if="!canGoBack" for="nav-drawer"></m3e-drawer-toggle>
      </m3e-icon-button>
      <span slot="title">{{ currentPage.title }}</span>
    </m3e-app-bar>
    <div class="content">
      <Transition name="list" mode="out-in">
        <component
          :is="currentPage.component"
          :key="currentPage.name"
          class="component"
          @go-page="goPage"
          @go-top="scrollToTop"
        ></component>
      </Transition>
    </div>
  </div>
</template>
<style lang="scss" scoped>
#sidebar {
  width: 300px;
  box-sizing: border-box;
  overflow-y: auto;
  overflow-x: hidden;
  height: 100%;
  .app-bar {
    position: sticky;
    top: 0;
    z-index: 100;
  }
  .content {
    padding: 12px;
    box-sizing: border-box;
    width: 100%;
    .component {
      transform-origin: center;
    }
  }
}

.list-enter-active,
.list-leave-active {
  transition: all 0.25s cubic-bezier(0.2, 0, 0, 1);
}
.list-enter-from {
  opacity: 0;
  transform: scale(1.1);
}
.list-leave-to {
  opacity: 0;
  transform: scale(0.9);
}
</style>
