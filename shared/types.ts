import type {
  BookingStatus,
  NotificationType,
  ParticipantRole,
  ParticipantStatus,
  ResourceType,
  UserRole,
} from './constants'

export interface UserSummary {
  id: string
  name: string
  email?: string
  avatarUrl?: string | null
}

export interface ResourceDto {
  id: string
  type: ResourceType
  name: string
  description: string
  imageUrl: string | null
  location: string | null
  capacity: number | null
  isActive: boolean
  responsibles?: UserSummary[]
}

export interface AvailabilitySlot {
  hour: number
  label: string
  available: boolean
}

export interface AvailabilityDto {
  date: string
  resourceId: string
  slots: AvailabilitySlot[]
  bookedHours: number[]
}

export interface BookingDto {
  id: string
  eventId: string
  resourceId: string
  createdBy: string
  date: string
  startHour: number
  endHour: number
  status: BookingStatus
  comment: string | null
  createdAt: string
  updatedAt: string
}

export interface EventDto {
  id: string
  title: string
  organizerId: string
  comment: string | null
  createdAt: string
  updatedAt: string
}

export interface ParticipantDto {
  userId: string
  name: string
  email: string
  role: ParticipantRole
  status: ParticipantStatus
}

export interface NotificationDto {
  id: string
  type: NotificationType
  title: string
  body: string
  eventId: string | null
  bookingId: string | null
  readAt: string | null
  createdAt: string
}

export interface AuthUserDto extends UserSummary {
  role: UserRole
}

export interface ApiErrorPayload {
  code?: string
  message?: string
  details?: unknown
}
