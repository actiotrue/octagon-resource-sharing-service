import type {
  BookingStatus,
  EventStatus,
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

export type ResourceStatusFilter = 'active' | 'inactive' | 'all'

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
  status: EventStatus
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

export interface BookingCreatedDto {
  booking: BookingDto
  event: Pick<EventDto, 'id' | 'title'>
  resource: Pick<ResourceDto, 'id' | 'name' | 'type'>
  hours: number[]
  calendarUrl: string
  googleCalendarUrl: string
}

export interface InvitationBookingDto {
  id: string
  resourceId: string
  resourceName: string
  resourceType: ResourceType
  date: string
  startHour: number
  endHour: number
}

export interface InvitationDto {
  eventId: string
  title: string
  organizerName: string
  role: ParticipantRole
  status: ParticipantStatus
  createdAt: string
  bookings: InvitationBookingDto[]
}

export interface BookingCancelledDto {
  bookingId: string
  status: 'cancelled'
}

export interface EventCancelledDto {
  eventId: string
  status: 'cancelled'
}

export type MyEventRole = 'organizer' | 'responsible' | 'participant'

export interface MyEventBookingDto {
  id: string
  resourceId: string
  resourceName: string
  resourceType: ResourceType
  resourceLocation: string | null
  date: string
  startHour: number
  endHour: number
  status: BookingStatus
  comment: string | null
  canRemove: boolean
  calendarUrl: string
  googleCalendarUrl: string
}

export interface MyEventDto {
  id: string
  title: string
  organizerId: string
  organizerName: string
  comment: string | null
  status: EventStatus
  role: MyEventRole
  canManage: boolean
  canCancel: boolean
  bookings: MyEventBookingDto[]
  createdAt: string
}

export interface MyEventsResponse {
  active: MyEventDto[]
  cancelled: MyEventDto[]
}

export interface NotificationsResponse {
  items: NotificationDto[]
  unreadCount: number
}

export interface ApiErrorPayload {
  code?: string
  message?: string
  details?: unknown
  conflictingHours?: number[]
}
