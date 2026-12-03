import type { Requirement, RequirementProgress } from '~/modules/requirements/types'

export const progress = (total: number, done: number): RequirementProgress => ({
  totalTasks: total,
  completedTasks: done,
  percent: total ? Math.floor((done / total) * 100) : null,
  hasTasks: total > 0,
  isFullyCompleted: total > 0 && done === total,
})

export const req = (over: Partial<Requirement>): Requirement => ({
  id: 'r1',
  projectId: 'p1',
  moduleId: null,
  code: 'RF-01',
  type: 'functional',
  title: 'Iniciar sesión',
  description: null,
  acceptanceCriteria: null,
  priority: 'medium',
  status: 'active',
  position: 0,
  createdById: 'u1',
  createdAt: '2026-12-03T10:00:00.000Z',
  updatedAt: '2026-12-03T10:00:00.000Z',
  progress: progress(0, 0),
  ...over,
})

export const uiStubs = {
  Button: { inheritAttrs: false, template: '<button v-bind="$attrs"><slot /></button>' },
  Input: {
    props: ['modelValue'],
    emits: ['update:modelValue'],
    template: '<input v-bind="$attrs" :value="modelValue" @input="$emit(\'update:modelValue\', $event.target.value)" />',
  },
  Textarea: {
    props: ['modelValue'],
    emits: ['update:modelValue'],
    template: '<textarea v-bind="$attrs" :value="modelValue" @input="$emit(\'update:modelValue\', $event.target.value)" />',
  },
  Label: { template: '<label><slot /></label>' },
  Badge: { template: '<span><slot /></span>' },
  Card: { template: '<section><slot /></section>' },
  CardContent: { template: '<div><slot /></div>' },
  Dialog: { props: ['open'], template: '<div v-if="open"><slot /></div>' },
  DialogContent: { template: '<div><slot /></div>' },
  DialogHeader: { template: '<div><slot /></div>' },
  DialogTitle: { template: '<h2><slot /></h2>' },
  DialogDescription: { template: '<p><slot /></p>' },
  DialogFooter: { template: '<div><slot /></div>' },
  NuxtLink: { props: ['to'], template: '<a :href="to" v-bind="$attrs"><slot /></a>' },
}
