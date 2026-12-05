import { setupAnalytics } from './ga4.js';

setupAnalytics(document.getElementById('analyticsPreferences'));

// Keep the original two-seat practice screen available for regression and comparison.
if (document.getElementById('app')) {
  if (new URLSearchParams(location.search).has('heads-up')) await import('./main.js');
  else await import('./tableMain.js');
}
