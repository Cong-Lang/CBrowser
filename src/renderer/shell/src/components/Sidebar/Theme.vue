<script setup lang="ts">
import { configItems } from '@/shared/configs'
import { useConfig } from '@renderer/utils/stores/config'
import type { Config } from '@/shared/types/config'

defineEmits<{ goPage: [name: string]; goTop: [] }>()

type ThemeKey = keyof Config['theme']

const { config } = useConfig()
const themeItems = configItems.theme.items as Record<
  ThemeKey,
  { name: string; items: Record<string, string> }
>

const onSelectChange = (event: Event, key: ThemeKey): void => {
  const target = event.target as HTMLSelectElement | null
  if (!target) return
  const theme: Config['theme'] = { ...config.value.theme, [key]: target.value }
  config.value = { ...config.value, theme }
}
</script>
<template>
  <div id="theme">
    <m3e-action-list variant="segmented" class="action-list">
      <m3e-list-action v-for="(themeItem, key) in themeItems" :key="key">
        {{ themeItem.name }}
        <m3e-form-field slot="trailing" class="list-select" hide-subscript="always">
          <m3e-select :value="config.theme[key]" @change="onSelectChange($event, key)">
            <m3e-option v-for="(label, value) in themeItem.items" :key="value" :value="value">
              {{ label }}
            </m3e-option>
          </m3e-select>
        </m3e-form-field>
      </m3e-list-action>
    </m3e-action-list>
  </div>
</template>
<style lang="scss" scoped>
.action-list {
  .list-select {
    width: 125px;
    --md-sys-density-scale: -3;
  }
  .list-color-select {
    --m3e-button-container-color: #4285f4;
  }
  .list-color-select-input {
    width: 0;
    height: 0;
    border: 0;
    margin: 0;
    opacity: 0;
  }
}
</style>
