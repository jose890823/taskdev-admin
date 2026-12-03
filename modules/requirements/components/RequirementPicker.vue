<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { Input } from '~/components/ui/input'
import { useRequirements } from '../composables/useRequirements'

const props = defineProps<{ projectId: string; modelValue: string[] }>()
const emit = defineEmits<{ 'update:modelValue': [ids: string[]] }>()

const { requirements, loading, fetchList } = useRequirements()
const search = ref('')

onMounted(() => fetchList(props.projectId))
watch(() => props.projectId, (id) => {
  emit('update:modelValue', [])
  fetchList(id)
})

/** Discarded requirements are not offered for new work. */
const options = computed(() => {
  const q = search.value.trim().toLowerCase()
  return requirements.value
    .filter(r => r.status !== 'discarded')
    .filter(r => !q || r.code.toLowerCase().includes(q) || r.title.toLowerCase().includes(q))
})

const toggle = (id: string, checked: boolean) => {
  const rest = props.modelValue.filter(v => v !== id)
  emit('update:modelValue', checked ? [...rest, id] : rest)
}
</script>

<template>
  <div class="space-y-2" data-test="requirement-picker">
    <div v-if="loading && !requirements.length" class="text-xs text-muted-foreground">Cargando requisitos...</div>
    <p v-else-if="!requirements.length" class="text-xs text-muted-foreground">Este proyecto no tiene requisitos</p>
    <template v-else>
      <Input v-model="search" placeholder="Buscar requisito..." class="h-8" data-test="picker-search" />
      <div class="max-h-40 overflow-y-auto rounded-md border divide-y">
        <label
          v-for="r in options"
          :key="r.id"
          class="flex items-center gap-2 px-3 py-1.5 text-sm cursor-pointer hover:bg-muted/50"
          data-test="picker-option"
        >
          <input
            type="checkbox"
            :checked="modelValue.includes(r.id)"
            @change="toggle(r.id, ($event.target as HTMLInputElement).checked)"
          />
          <span class="font-mono text-xs">{{ r.code }}</span>
          <span class="truncate">{{ r.title }}</span>
        </label>
      </div>
      <p v-if="modelValue.length" class="text-[11px] text-muted-foreground">{{ modelValue.length }} seleccionado(s)</p>
    </template>
  </div>
</template>
