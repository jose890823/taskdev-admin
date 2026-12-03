<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { Button } from '~/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '~/components/ui/card'
import { Input } from '~/components/ui/input'
import { Label } from '~/components/ui/label'
import { useAuth } from '~/modules/auth/composables/useAuth'
import { useDeviceLogin } from '~/modules/auth/composables/useDeviceLogin'

/**
 * Device login approval: a terminal (herdr TaskBoard panel) shows a code;
 * the signed-in user types it here, sees which device asks and decides.
 */
definePageMeta({
  layout: 'empty',
})

const route = useRoute()
const { isAuthenticated, user } = useAuth()
const { request, outcome, loading, error, normalizeCode, lookup, approve, deny } = useDeviceLogin()

// A repeated ?code= arrives as an array: use the first one.
const queryCode = [route.query.code].flat()[0]
const code = ref(normalizeCode(typeof queryCode === 'string' ? queryCode : ''))
const canLookup = computed(
  () => normalizeCode(code.value).replace('-', '').length === 8 && !loading.value,
)

const formatDate = (iso: string) =>
  new Intl.DateTimeFormat('es', { dateStyle: 'short', timeStyle: 'short' }).format(new Date(iso))

const handleLookup = async () => {
  code.value = normalizeCode(code.value)
  await lookup(code.value)
}

const handleApprove = () => approve(code.value)
const handleDeny = () => deny(code.value)

const startOver = () => {
  request.value = null
  outcome.value = null
  code.value = ''
}

onMounted(async () => {
  if (!isAuthenticated.value) {
    const target = code.value ? `/device?code=${encodeURIComponent(code.value)}` : '/device'
    await navigateTo(`/login?redirect=${encodeURIComponent(target)}`)
    return
  }
  if (canLookup.value) await handleLookup()
})
</script>

<template>
  <div class="min-h-screen flex items-center justify-center p-4">
    <Card class="w-full max-w-md">
      <CardHeader>
        <CardTitle>Conectar un dispositivo</CardTitle>
        <CardDescription>
          Escribe el codigo que aparece en la terminal para iniciar sesion
          <template v-if="user"> como <strong>{{ user.email }}</strong></template>.
        </CardDescription>
      </CardHeader>

      <CardContent class="space-y-4">
        <div
          v-if="error"
          class="bg-destructive/10 border border-destructive text-destructive px-4 py-3 rounded-lg text-sm"
          role="alert"
        >
          {{ error }}
        </div>

        <!-- Done -->
        <div v-if="outcome" class="space-y-4" data-test="device-outcome">
          <p v-if="outcome === 'approved'" class="text-sm">
            Acceso aprobado. Vuelve a la terminal: la sesion se abrira en unos segundos.
          </p>
          <p v-else class="text-sm">
            Acceso rechazado. El dispositivo no podra iniciar sesion con ese codigo.
          </p>
          <Button variant="outline" class="w-full" @click="startOver">Conectar otro dispositivo</Button>
        </div>

        <!-- Confirm the device -->
        <div v-else-if="request" class="space-y-4" data-test="device-request">
          <dl class="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
            <dt class="text-muted-foreground">Codigo</dt>
            <dd class="font-mono">{{ request.userCode }}</dd>
            <dt class="text-muted-foreground">Dispositivo</dt>
            <dd>{{ request.clientName || 'Sin nombre' }}</dd>
            <dt class="text-muted-foreground">Programa</dt>
            <dd class="break-all">{{ request.requestUserAgent || 'Desconocido' }}</dd>
            <dt class="text-muted-foreground">IP</dt>
            <dd class="font-mono">{{ request.requestIp || 'Desconocida' }}</dd>
            <dt class="text-muted-foreground">Pedido</dt>
            <dd>{{ formatDate(request.createdAt) }} (vence {{ formatDate(request.expiresAt) }})</dd>
          </dl>
          <p class="text-sm text-muted-foreground">
            Aprueba solo si tu iniciaste este pedido en tu terminal.
          </p>
          <div class="flex gap-2">
            <Button class="flex-1" :disabled="loading" @click="handleApprove">Aprobar</Button>
            <Button variant="outline" class="flex-1" :disabled="loading" @click="handleDeny">Rechazar</Button>
          </div>
        </div>

        <!-- Enter the code -->
        <form v-else class="space-y-4" @submit.prevent="handleLookup">
          <div class="space-y-2">
            <Label for="device-code">Codigo</Label>
            <Input
              id="device-code"
              v-model="code"
              placeholder="XXXX-XXXX"
              autocomplete="off"
              autocapitalize="characters"
              spellcheck="false"
              maxlength="9"
              class="font-mono text-lg tracking-widest uppercase"
            />
          </div>
          <Button type="submit" class="w-full" :disabled="!canLookup">
            {{ loading ? 'Buscando...' : 'Continuar' }}
          </Button>
        </form>
      </CardContent>
    </Card>
  </div>
</template>
