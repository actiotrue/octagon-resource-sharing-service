<script setup lang="ts">
import type { AvailabilityDto, BookingCreatedDto, ResourceDto } from '~~/shared/types'

const props = defineProps<{
  resource: ResourceDto
  date: string
}>()

const activeTab = ref<'photo' | 'info'>('photo')
const selectedHours = ref<number[]>([])
const bookingOpen = ref(false)
const successOpen = ref(false)
const lastBooking = ref<BookingCreatedDto | null>(null)
const conflictOpen = ref(false)
const conflictMessage = ref('')
const conflictHours = ref<number[]>([])
const { show } = useNotice()
const { user } = useAuth()

const {
  data: availability,
  status,
  refresh: refreshAvailability,
} = await useAsyncData(
  `resource-availability-${props.resource.id}`,
  () =>
    $fetch<AvailabilityDto>(`/api/resources/${props.resource.id}/availability`, {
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

  return `${from}.00 - ${to}.00`
})

function handleBooking() {
  if (selectedHours.value.length === 0) {
    show('Выберите хотя бы один свободный час в сетке слотов.')
    return
  }

  if (!user.value) {
    show('Войдите, чтобы забронировать ресурс.')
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

function openDetails() {
  activeTab.value = 'info'
}
</script>

<template>
  <article class="resource-card">
    <div class="resource-card__media">
      <ResourceMedia
        v-if="activeTab === 'photo'"
        :type="resource.type"
        :name="resource.name"
        :image-url="resource.imageUrl"
      />

      <div v-else class="resource-card__info">
        <h2 class="resource-card__info-title">{{ resource.name }}</h2>
        <p class="resource-card__info-text">{{ resource.description }}</p>
        <div class="resource-card__info-meta">
          <UiTag v-if="resource.location" variant="white">{{ resource.location }}</UiTag>
          <UiTag v-if="resource.capacity" variant="white">До {{ resource.capacity }} человек</UiTag>
        </div>
        <p v-if="resource.responsibles?.length" class="resource-card__info-responsibles">
          <span>Ответственные:</span>
          {{ resource.responsibles.map((person) => person.name).join(', ') }}
        </p>
      </div>

      <div class="resource-card__tabs" aria-label="Содержимое карточки">
        <button
          type="button"
          class="resource-card__tab"
          :class="{ 'resource-card__tab--active': activeTab === 'photo' }"
          :aria-pressed="activeTab === 'photo'"
          @click="activeTab = 'photo'"
        >
          Фото
        </button>
        <button
          type="button"
          class="resource-card__tab"
          :class="{ 'resource-card__tab--active': activeTab === 'info' }"
          :aria-pressed="activeTab === 'info'"
          @click="activeTab = 'info'"
        >
          Информация
        </button>
      </div>

      <div v-if="activeTab === 'photo'" class="resource-card__caption">
        <h2 class="resource-card__name">{{ resource.name }}</h2>
        <span v-if="resource.location" class="resource-card__location">{{ resource.location }}</span>
      </div>
    </div>

    <div class="resource-card__body">
      <div class="resource-card__summary">
        <span v-if="isError">Не удалось загрузить доступность</span>
        <span v-else-if="isLoading">Проверяем доступность…</span>
        <span v-else>{{ availableCount }} из {{ slots.length }} слотов свободно</span>

        <span v-if="selectedLabel" class="resource-card__selection">Выбрано: {{ selectedLabel }}</span>
        <span v-else-if="!isLoading && !isError" class="resource-card__hint">
          Непрерывный интервал
        </span>

        <button
          v-if="isError"
          type="button"
          class="resource-card__retry"
          @click="refreshAvailability()"
        >
          Повторить
        </button>
      </div>

      <div class="resource-card__booking">
        <SlotGrid v-model="selectedHours" :slots="slots" :loading="isLoading" />

        <div class="resource-card__actions">
          <UiButton size="sm" block @click="handleBooking">Забронировать</UiButton>
          <UiButton size="sm" variant="secondary" block @click="openDetails">Подробнее</UiButton>
        </div>
      </div>
    </div>

    <BookingModal
      v-model:open="bookingOpen"
      :resource="resource"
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
.resource-card {
  overflow: hidden;
  border-radius: var(--radius-md);
  background: var(--color-surface);
  box-shadow: var(--shadow-card);
}

.resource-card__media {
  position: relative;
  height: clamp(200px, 20vw, 252px);
  overflow: hidden;
}

.resource-card__media :deep(.resource-media) {
  height: 100%;
}

.resource-card__tabs {
  position: absolute;
  top: 14px;
  left: 14px;
  display: flex;
  gap: 6px;
}

.resource-card__tab {
  min-height: 32px;
  padding: 5px 13px;
  border: 0;
  border-radius: var(--radius-sm);
  background: rgba(255, 255, 255, 0.72);
  color: var(--color-ink);
  font-size: 0.72rem;
  font-weight: 600;
  backdrop-filter: blur(4px);
  transition:
    background-color 160ms var(--ease-out),
    color 160ms var(--ease-out);
}

.resource-card__tab:hover {
  background: var(--color-white);
}

.resource-card__tab--active {
  background: var(--color-white);
  color: var(--color-primary-dark);
}

.resource-card__caption {
  position: absolute;
  bottom: 14px;
  left: 14px;
  display: flex;
  max-width: calc(100% - 28px);
  flex-direction: column;
  gap: 2px;
  padding: 7px 12px;
  border-radius: var(--radius-sm);
  background: var(--color-white);
}

.resource-card__name {
  overflow: hidden;
  font-size: clamp(0.95rem, 1.25vw, 1.12rem);
  font-weight: 600;
  line-height: 1.2;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.resource-card__location {
  color: var(--color-muted);
  font-size: 0.72rem;
  line-height: 1.2;
}

.resource-card__info {
  display: flex;
  height: 100%;
  flex-direction: column;
  justify-content: center;
  gap: 10px;
  padding: 58px 28px 24px;
  background:
    radial-gradient(circle at 88% 18%, rgba(255, 255, 255, 0.5), transparent 34%),
    linear-gradient(135deg, var(--color-sage-100), var(--color-sage-50));
}

.resource-card__info-title {
  font-size: clamp(1.05rem, 1.5vw, 1.35rem);
}

.resource-card__info-text {
  max-width: 760px;
  color: #314744;
  font-size: 0.88rem;
  line-height: 1.45;
}

.resource-card__info-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 2px;
}

.resource-card__info-responsibles {
  color: #314744;
  font-size: 0.78rem;
  line-height: 1.35;
}

.resource-card__info-responsibles span {
  font-weight: 700;
}

.resource-card__body {
  padding: 14px;
}

.resource-card__summary {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 4px 16px;
  min-height: 22px;
  margin-bottom: 8px;
  color: var(--color-muted);
  font-size: 0.74rem;
}

.resource-card__selection {
  color: var(--color-primary);
  font-weight: 600;
}

.resource-card__hint {
  color: var(--color-subtle);
}

.resource-card__retry {
  border: 0;
  background: transparent;
  color: var(--color-primary);
  font-size: inherit;
  font-weight: 600;
}

.resource-card__retry:hover {
  text-decoration: underline;
  text-underline-offset: 3px;
}

.resource-card__booking {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 166px;
  gap: 8px;
  align-items: stretch;
}

.resource-card__actions {
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  gap: 8px;
}

.resource-card__actions :deep(.ui-button) {
  min-height: 36px;
  flex: 1;
}

@media (max-width: 900px) {
  .resource-card__booking {
    grid-template-columns: minmax(0, 1fr) 148px;
  }
}

@media (max-width: 700px) {
  .resource-card__media {
    height: 210px;
  }

  .resource-card__booking {
    grid-template-columns: minmax(0, 1fr);
  }

  .resource-card__actions {
    flex-direction: row;
  }

  .resource-card__actions :deep(.ui-button) {
    flex: 1;
  }
}

@media (max-width: 480px) {
  .resource-card__media {
    height: 190px;
  }

  .resource-card__info {
    padding: 54px 18px 18px;
  }

  .resource-card__body {
    padding: 12px;
  }
}
</style>
