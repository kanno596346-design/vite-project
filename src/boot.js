import { mountAnalyticsConsent } from './analytics-consent.js';

// Keep the original two-seat practice screen available for regression and comparison.
if (new URLSearchParams(location.search).has('heads-up')) await import('./main.js');
else await import('./tableMain.js');
mountAnalyticsConsent(document.getElementById('analyticsPreferences'), () => window.localStorage);
