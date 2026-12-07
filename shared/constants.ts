export const APP_NAME = 'СБР'
export const APP_TAGLINE = 'Сервис бронирования ресурсов'
export const APP_DESCRIPTION =
  'Бронируйте пространства, технику и специалистов в одном сервисе: выбирайте время, приглашайте коллег и избегайте пересечений.'

export const USER_ROLES = ['user', 'admin'] as const
export type UserRole = (typeof USER_ROLES)[number]

export const RESOURCE_TYPES = ['space', 'equipment', 'person'] as const
export type ResourceType = (typeof RESOURCE_TYPES)[number]

export const RESOURCE_TYPE_LABELS: Record<ResourceType, string> = {
  space: 'Пространство',
  equipment: 'Аппаратура',
  person: 'Люди',
}

export const RESOURCE_TYPE_SINGULAR_LABELS: Record<ResourceType, string> = {
  space: 'Пространство',
  equipment: 'Аппаратура',
  person: 'Специалист',
}

export const BOOKING_STATUSES = ['confirmed', 'cancelled'] as const
export type BookingStatus = (typeof BOOKING_STATUSES)[number]

export const PARTICIPANT_ROLES = ['responsible', 'participant'] as const
export type ParticipantRole = (typeof PARTICIPANT_ROLES)[number]

export const PARTICIPANT_STATUSES = ['pending', 'accepted', 'declined'] as const
export type ParticipantStatus = (typeof PARTICIPANT_STATUSES)[number]

export const NOTIFICATION_TYPES = [
  'invitation',
  'booking_created',
  'booking_cancelled',
  'invitation_accepted',
  'invitation_declined',
] as const
export type NotificationType = (typeof NOTIFICATION_TYPES)[number]

/**
 * Рабочий день организации: слоты по одному часу с 08:00 до 20:00.
 * Конец диапазона не включается: последний слот — 19:00–20:00.
 */
export const SLOT_START_HOUR = 8
export const SLOT_END_HOUR = 20
export const SLOT_HOURS = Array.from(
  { length: SLOT_END_HOUR - SLOT_START_HOUR },
  (_, index) => SLOT_START_HOUR + index,
)
export const SLOT_COUNT = SLOT_HOURS.length

/**
 * Иркутск находится в азиатской части России, поэтому корректная
 * IANA-зона — Asia/Irkutsk (Europe/Irkutsk не существует).
 */
export const APP_TIMEZONE = 'Asia/Irkutsk'

export const NAV_ITEMS = [
  { label: 'Аппаратура', to: '/equipment' },
  { label: 'Люди', to: '/people' },
  { label: 'Пространство', to: '/' },
  { label: 'Профиль', to: '/profile' },
] as const

export const DEFAULT_PAGE_SIZE = 24
