/** Request for `POST /api/greenapi/create-event-group` (bearer + ownership). */
export interface CreateEventGroupRequest {
  readonly eventId: string
  readonly groupName?: string
  readonly guestIds?: ReadonlyArray<string>
}

/** Query for `GET /api/greenapi/event-group-status` (bearer + ownership). */
export interface EventGroupStatusRequest {
  readonly eventId: string
}
