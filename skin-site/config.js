// CorePulse Skins Site Configuration
// Edit these values before pushing to your GitHub Pages repo (e.g., CorePulse-Skins).
// SECURITY NOTE: Never put a real plaintext admin password inside client-side JS!
// Use worker.js (Cloudflare Worker) for true server-side secret-link + password moderation.

export const SITE_CONFIG = {
  siteTitle: 'CorePulse Skins',
  siteTagline: 'Create, customize, download & share .cpskin.json overlays for Windows, macOS & Linux.',
  mainAppRepo: 'https://github.com/Kartiik-Star/CorePulse',
  demoRepo: 'https://github.com/Kartiik-Star/CorePulse-Demo',
  demoSiteUrl: 'https://kartiik-star.github.io/CorePulse-Demo/',
  skinsRepo: 'https://github.com/Kartiik-Star/CorePulse-Skins',
  skinsSiteUrl: 'https://kartiik-star.github.io/CorePulse-Skins/',

  // Optional: URL of your deployed Cloudflare Worker (from worker.js) for live public submissions
  // and true server-side password-protected moderation. Leave empty for GitHub Issue + local queue mode.
  submissionApiUrl: '',

  // Secret URL hash fragment for the owner-only moderation view (NOT linked in public navigation).
  // Change this to your own random slug (e.g., '#review-9x4k2m-owner').
  // NOTE: On static hosting without worker.js, anyone who inspects the source can read this slug.
  adminHashRoute: '#review-gate',

  // Optional SHA-256 hex digest of your local demo password for the static preview admin gate.
  // Generate with:  node -e "console.log(require('crypto').createHash('sha256').update('YOUR_PASSWORD').digest('hex'))"
  // Leave blank to show a setup prompt on static hosting (recommended when using worker.js instead).
  adminPasswordSha256: '',
};
