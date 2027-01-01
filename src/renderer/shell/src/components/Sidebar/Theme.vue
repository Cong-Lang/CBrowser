<script setup lang="ts">
import { configItems } from '@/shared/configs'
import { useConfig } from '@renderer/utils/stores/config'
import { computed } from 'vue'

defineEmits<{ goPage: [name: string]; goTop: [] }>()

const config = useConfig()
const themeConfig = computed({
  get: () => config.config.value.theme,
  set: (newTheme) => {
    config.config.value.theme = newTheme
  }
})
const themeConfigsItems = configItems.theme.items

const onConfigSelectChange = (event: Event, id: string): void => {
  const ele = event.target
  if (!ele || !('value' in ele)) return
  themeConfig.value[id] = ele.value
}
</script>
<template>
  <div id="theme">
    <m3e-action-list variant="segmented" class="action-list">
      <m3e-list-action v-for="(themeConfigs, id) in themeConfigsItems" :key="id">
        {{ themeConfigs.name }}
        <m3e-form-field slot="trailing" class="list-select" hide-subscript="always">
          <m3e-select
            :value="themeConfig[id]"
            @change="(event: Event) => onConfigSelectChange(event, id)"
          >
            <m3e-option
              v-for="(option, optionId) in themeConfigs.items"
              :key="optionId"
              :value="optionId"
              >{{ option }}</m3e-option
            >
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
