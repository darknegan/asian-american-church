/** Planning Center Church Center URLs for Gospel Community Church */
export const CHURCH_CENTER_GIVING_URL =
  'https://gospelcommchurch.churchcenter.com/giving?open-in-church-center-modal=true' as const;

export const CHURCH_CENTER_LOGIN_URL =
  'https://gospelcommchurch.churchcenter.com/login' as const;

/**
 * Public Church Center URL for the “Request an Event” form.
 * Set this when Drake shares the live form URL (optional `?open-in-church-center-modal=true` for modal testing).
 * When empty, the /events page hides the external “Request an Event” button (no broken link).
 */
export const CHURCH_CENTER_EVENT_REQUEST_URL = '' as const;

export function isChurchCenterEventRequestConfigured(): boolean {
  return CHURCH_CENTER_EVENT_REQUEST_URL.length > 0;
}