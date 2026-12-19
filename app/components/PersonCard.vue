<script setup lang="ts">
import type { AvailabilityDto, BookingCreatedDto, ResourceDto } from '~~/shared/types'

const props = defineProps<{
  person: ResourceDto
  date: string
}>()

const expanded = ref(false)
const { show } = useNotice()
const { user } = useAuth()

const selectedHours = ref<number[]>([])
const bookingOpen = ref(false)
const successOpen = ref(false)
const lastBooking = ref<BookingCreatedDto | null>(null)
const conflictOpen = ref(false)
const conflictMessage = ref('')
const conflictHours = ref<number[]>([])

const {
  data: availability,
  status,
  refresh: refreshAvailability,
} = await useAsyncData(
  `person-availability-${props.person.id}`,
  () =>
    $fetch<AvailabilityDto>(`/api/resources/${props.person.id}/availability`, {
      query: { date: props.date },
    }),
  { watch: [() => props.date] },
)

watch(
  () => props.date,
  () => {
    selectedHours.value = []
  },
)

const specialty = computed(() => {
  const firstSentence = props.person.description.split(/[.!?]/)[0]?.trim() ?? ''
  const primaryRole = firstSentence.split(' и ')[0]?.trim() ?? ''

  if (primaryRole.length > 0 && primaryRole.length <= 24) {
    return primaryRole
  }

  return 'Специалист'
})

const slots = computed(() => availability.value?.slots ?? [])
const availableCount = computed(() => slots.value.filter((slot) => slot.available).length)
const isLoading = computed(() => status.value === 'pending' || status.value === 'idle')
const isError = computed(() => status.value === 'error')

const selectedLabel = computed(() => {
  const hours = [...selectedHours.value].sort((a, b) => a - b)

  if (hours.length === 0) {
    return ''
  }

  const from = String(hours[0]).padStart(2, '0')
  const to = String(hours.at(-1)! + 1).padStart(2, '0')

  return `${from}:00–${to}:00`
})

function handleBooking() {
  if (selectedHours.value.length === 0) {
    show('Выберите хотя бы один свободный час в сетке слотов.')
    return
  }

  if (!user.value) {
    show('Войдите, чтобы забронировать специалиста.')
    void navigateTo('/login')
    return
  }

  bookingOpen.value = true
}

function handleBookingCreated(payload: BookingCreatedDto) {
  lastBooking.value = payload
  successOpen.value = true
  selectedHours.value = []
  void refreshAvailability()
  void refreshNuxtData(myEventsKey(user.value?.id))
}

function handleBookingConflict(payload: { message: string; conflictingHours: number[] }) {
  conflictMessage.value = payload.message
  conflictHours.value = payload.conflictingHours
  conflictOpen.value = true
  selectedHours.value = []
  void refreshAvailability()
}
</script>

<template>
  <article class="person-card">
    <div class="person-card__top">
      <div class="person-card__media">
        <ResourceMedia type="person" :name="person.name" :image-url="person.imageUrl" />
        <UiTag class="person-card__tag" variant="white">{{ specialty }}</UiTag>
      </div>

      <div class="person-card__content">
        <h2 class="person-card__name">{{ person.name }}</h2>
        <p
          class="person-card__description"
          :class="{ 'person-card__description--expanded': expanded }"
        >
          {{ person.description }}
        </p>
      </div>
    </div>

    <div class="person-card__booking">
      <div class="person-card__summary">
        <span v-if="isError">Не удалось загрузить доступность</span>
        <span v-else-if="isLoading">Проверяем доступность…</span>
        <span v-else>{{ availableCount }} из {{ slots.length }} слотов свободно</span>

        <span v-if="selectedLabel" class="person-card__selection">
          Выбрано: {{ selectedLabel }}
        </span>
        <span v-else-if="!isLoading && !isError" class="person-card__hint">
          Непрерывный интервал
        </span>

        <button
          v-if="isError"
          type="button"
          class="person-card__retry"
          @click="refreshAvailability()"
        >
          Повторить
        </button>
      </div>

      <SlotGrid v-model="selectedHours" :slots="slots" :loading="isLoading" />

      <div class="person-card__actions">
        <UiButton size="sm" @click="handleBooking">Забронировать</UiButton>
        <UiButton size="sm" variant="secondary" @click="expanded = !expanded">
          {{ expanded ? 'Свернуть' : 'Подробнее' }}
        </UiButton>
      </div>
    </div>

    <BookingModal
      v-model:open="bookingOpen"
      :resource="person"
      :date="date"
      :hours="selectedHours"
      @created="handleBookingCreated"
      @conflict="handleBookingConflict"
    />

    <BookingSuccessDialog v-model:open="successOpen" :result="lastBooking" />

    <ErrorDialog
      v-model:open="conflictOpen"
      :message="conflictMessage"
      :conflicting-hours="conflictHours"
    />
  </article>
</template>

<style scoped>
.person-card {
  display: grid;
  gap: 14px;
  padding: 12px;
  border-radius: var(--radius-md);
  background: var(--color-surface-muted);
  transition:
    transform 200ms var(--ease-out),
    box-shadow 200ms var(--ease-out);
}

.person-card:hover {
  transform: translateY(-2px);
  box-shadow: 0 18px 40px rgba(0, 0, 0, 0.08);
}

.person-card__top {
  display: grid;
  grid-template-columns: 148px minmax(0, 1fr);
  gap: 18px;
}

.person-card__media {
  position: relative;
  height: 148px;
  overflow: hidden;
  border-radius: var(--radius-sm);
}

.person-card__media :deep(.resource-media) {
  height: 100%;
}

.person-card__tag {
  position: absolute;
  bottom: 8px;
  left: 8px;
  background: rgba(255, 255, 255, 0.92);
  font-size: 0.68rem;
}

.person-card__content {
  display: flex;
  min-width: 0;
  flex-direction: column;
  padding-block: 2px;
}

.person-card__name {
  margin-bottom: 6px;
  font-size: 1.16rem;
  font-weight: 600;
  letter-spacing: -0.01em;
}

.person-card__description {
  display: -webkit-box;
  overflow: hidden;
  color: var(--color-muted);
  font-size: 0.82rem;
  line-height: 1.4;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 3;
}

.person-card__description--expanded {
  display: block;
  overflow: visible;
  -webkit-line-clamp: unset;
}

.person-card__booking {
  display: grid;
  gap: 8px;
  padding-top: 12px;
  border-top: 1px solid var(--color-border);
}

.person-card__summary {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 4px 16px;
  min-height: 18px;
  color: var(--color-muted);
  font-size: 0.74rem;
}

.person-card__selection {
  color: var(--color-primary);
  font-weight: 600;
}

.person-card__hint {
  color: var(--color-subtle);
}

.person-card__retry {
  border: 0;
  background: transparent;
  color: var(--color-primary);
  font-size: inherit;
  font-weight: 600;
}

.person-card__retry:hover {
  text-decoration: underline;
  text-underline-offset: 3px;
}

.person-card__actions {
  display: flex;
  gap: 8px;
}

.person-card__actions :deep(.ui-button) {
  min-height: 36px;
  flex: 1;
}

@media (max-width: 1200px) {
  .person-card__top {
    grid-template-columns: 128px minmax(0, 1fr);
  }

  .person-card__media {
    height: 128px;
  }
}

@media (max-width: 640px) {
  .person-card__top {
    grid-template-columns: 104px minmax(0, 1fr);
    gap: 12px;
  }

  .person-card__media {
    height: 104px;
  }

  .person-card__name {
    font-size: 1.02rem;
  }
}

@media (max-width: 440px) {
  .person-card__top {
    grid-template-columns: 1fr;
  }

  .person-card__media {
    height: 200px;
  }
}
</style>
