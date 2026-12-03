<script setup lang="ts">
import { computed } from 'vue'
import type { RequirementProgress } from '../types'
import { progressLabel } from '../composables/useRequirements'

const props = withDefaults(defineProps<{ progress: RequirementProgress; compact?: boolean }>(), {
  compact: false,
})

const width = computed(() => `${props.progress.percent ?? 0}%`)
</script>

<template>
  <div class="flex items-center gap-2" data-test="requirement-progress">
    <div
      class="h-1.5 rounded-full bg-muted overflow-hidden"
      :class="compact ? 'w-16' : 'w-28'"
      role="progressbar"
      :aria-valuenow="progress.percent ?? undefined"
      aria-valuemin="0"
      aria-valuemax="100"
    >
      <div
        v-if="progress.hasTasks"
        class="h-full rounded-full"
        :class="progress.isFullyCompleted ? 'bg-emerald-500' : 'bg-primary'"
        :style="{ width }"
      />
    </div>
    <span class="text-xs tabular-nums" :class="progress.hasTasks ? 'text-foreground' : 'text-muted-foreground italic'">
      {{ progressLabel(progress) }}
    </span>
  </div>
</template>
