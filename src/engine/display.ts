// iPadOS can request desktop sites and identify itself as a Mac.
export const isIPad = typeof navigator !== 'undefined' &&
  (/iPad/.test(navigator.userAgent) ||
    (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 0));
