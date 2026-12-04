/**
 * Detects Facebook / Messenger mobile in-app browsers via User-Agent tokens (`FBAN`, `FBAV`).
 * Google OAuth popups and redirects are unreliable or blocked inside these webviews.
 */
export function isMessengerInAppBrowser(
  userAgent: string = typeof navigator !== 'undefined' ? navigator.userAgent : ''
): boolean {
  return /FBAN|FBAV/i.test(userAgent);
}
