<script setup lang="ts">
const emit = defineEmits<{ goPage: [name: string]; goTop: [] }>()
</script>
<template>
  <m3e-action-list variant="segmented" class="action-list">
    <m3e-list-action @click="emit('goPage', 'history')">
      历史记录
      <m3e-icon slot="trailing" name="chevron_right"></m3e-icon>
    </m3e-list-action>
    <m3e-list-action @click="emit('goPage', 'theme')">
      主题
      <m3e-icon slot="trailing" name="chevron_right"></m3e-icon>
    </m3e-list-action>
  </m3e-action-list>
</template>
<style lang="scss" scoped></style>
