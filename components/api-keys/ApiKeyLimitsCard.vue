<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { useApiKeys } from '~/modules/api-keys/composables/useApiKeys'
import {
  API_KEY_ACTIVE_LIMIT_RANGE,
  type ApiKeyActiveLimits,
  type ApiKeyLimitsView,
} from '~/modules/api-keys/types'
import { formatDateShort } from '~/utils/date'
import { Button } from '~/components/ui/button'
import { Input } from '~/components/ui/input'
import { Label } from '~/components/ui/label'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '~/components/ui/card'

/** Lets a super admin see and change how many active API keys are allowed. */
const { fetchLimits, updateLimits } = useApiKeys()

const fields: Array<{ key: keyof ApiKeyActiveLimits, label: string, help: string }> = [
  { key: 'maxActivePerUser', label: 'Por usuario', help: 'Llaves activas de una persona, sumando todos sus proyectos.' },
  { key: 'maxActivePerUserProject', label: 'Por usuario en un proyecto', help: 'Llaves activas de una persona dentro del mismo proyecto.' },
  { key: 'maxActivePerProject', label: 'Por proyecto', help: 'Llaves activas de un proyecto, entre todos sus miembros.' },
]

const { min, max } = API_KEY_ACTIVE_LIMIT_RANGE
const form = reactive<Record<keyof ApiKeyActiveLimits, number | string>>({
  maxActivePerUser: '',
  maxActivePerUserProject: '',
  maxActivePerProject: '',
})
const view = ref<ApiKeyLimitsView | null>(null)
const loading = ref(true)
const saving = ref(false)
const loadError = ref<string | null>(null)
const saveError = ref<string | null>(null)
const saved = ref(false)

const isValidValue = (value: number | string) => {
  const parsed = Number(value)
  return value !== '' && Number.isInteger(parsed) && parsed >= min && parsed <= max
}
const invalidKeys = computed(() => fields.filter(field => !isValidValue(form[field.key])).map(field => field.key))
const isDirty = computed(() => Boolean(view.value) && fields.some(field => Number(form[field.key]) !== view.value![field.key]))
const canSave = computed(() => isDirty.value && invalidKeys.value.length === 0 && !saving.value)

const applyView = (next: ApiKeyLimitsView) => {
  view.value = next
  for (const field of fields) form[field.key] = next[field.key]
}

onMounted(async () => {
  try {
    applyView(await fetchLimits())
  } catch {
    loadError.value = 'No se pudieron cargar los límites.'
  } finally {
    loading.value = false
  }
})

const save = async () => {
  if (!canSave.value) return
  saving.value = true
  saveError.value = null
  saved.value = false
  try {
    applyView(await updateLimits({
      maxActivePerUser: Number(form.maxActivePerUser),
      maxActivePerUserProject: Number(form.maxActivePerUserProject),
      maxActivePerProject: Number(form.maxActivePerProject),
    }))
    saved.value = true
  } catch (error: any) {
    saveError.value = error?.message || 'No se pudieron guardar los límites.'
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <Card data-testid="api-key-limits">
    <CardHeader>
      <CardTitle>Límites de claves activas</CardTitle>
      <CardDescription>
        Cuántas claves API activas se permiten. Las revocadas y las expiradas no cuentan. Valores entre {{ min }} y {{ max }}.
      </CardDescription>
    </CardHeader>
    <CardContent>
      <p v-if="loading" class="text-sm text-muted-foreground">Cargando...</p>
      <p v-else-if="loadError" role="alert" class="text-sm text-destructive">{{ loadError }}</p>
      <form v-else class="space-y-4" @submit.prevent="save">
        <div class="grid gap-4 md:grid-cols-3">
          <div v-for="field in fields" :key="field.key" class="space-y-1">
            <Label :for="`limit-${field.key}`">{{ field.label }}</Label>
            <Input
              :id="`limit-${field.key}`"
              v-model="form[field.key]"
              type="number"
              inputmode="numeric"
              :min="min"
              :max="max"
              :aria-invalid="invalidKeys.includes(field.key)"
              :data-testid="`limit-${field.key}`"
            />
            <p class="text-xs text-muted-foreground">
              {{ field.help }} Por defecto: {{ view?.defaults[field.key] }}.
            </p>
            <p v-if="invalidKeys.includes(field.key)" class="text-xs text-destructive">
              Escribe un número entero entre {{ min }} y {{ max }}.
            </p>
          </div>
        </div>
        <div class="flex flex-wrap items-center gap-3">
          <Button type="submit" size="sm" :disabled="!canSave" data-testid="save-limits">
            {{ saving ? 'Guardando...' : 'Guardar límites' }}
          </Button>
          <span v-if="saved" role="status" class="text-sm text-muted-foreground">Límites guardados.</span>
          <span v-else-if="view?.updatedAt" class="text-xs text-muted-foreground">
            Último cambio: {{ formatDateShort(view.updatedAt) }}
          </span>
          <span v-else class="text-xs text-muted-foreground">Usando los valores por defecto.</span>
        </div>
        <p v-if="saveError" role="alert" class="text-sm text-destructive">{{ saveError }}</p>
      </form>
    </CardContent>
  </Card>
</template>
