export const USER_ROLES = ['user', 'admin'] as const
export type UserRole = (typeof USER_ROLES)[number]

export const USER_ROLE_LABELS: Record<UserRole, string> = {
  user: 'Пользователь',
  admin: 'Администратор',
}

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

export const EVENT_STATUSES = ['active', 'cancelled'] as const
export type EventStatus = (typeof EVENT_STATUSES)[number]

export const EVENT_STATUS_LABELS: Record<EventStatus, string> = {
  active: 'Активно',
  cancelled: 'Отменено',
}

export const PARTICIPANT_ROLES = ['responsible', 'participant'] as const
export type ParticipantRole = (typeof PARTICIPANT_ROLES)[number]

export const PARTICIPANT_STATUSES = ['pending', 'accepted', 'declined'] as const
export type ParticipantStatus = (typeof PARTICIPANT_STATUSES)[number]

export const NOTIFICATION_TYPES = [
  'invitation',
  'booking_created',
  'booking_cancelled',
  'event_cancelled',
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

export const APP_TIMEZONE = 'Asia/Irkutsk'

export const NAV_ITEMS = [
  { label: 'Аппаратура', to: '/equipment' },
  { label: 'Люди', to: '/people' },
  { label: 'Пространство', to: '/spaces' },
  { label: 'Профиль', to: '/profile' },
] as const

export const DEFAULT_PAGE_SIZE = 24
