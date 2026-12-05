import { createAnalyticsConsent, mountAnalyticsConsent, analyticsPreferenceKey } from './analytics-consent.js';
import { createPokerEvents } from './analytics-events.js';

const measurementId = 'G-Q35S246DX1';
const mockEnabled = import.meta.env.VITE_MIXTABLE_GA4_MOCK === '1'
  && ['127.0.0.1', 'localhost'].includes(location.hostname);
const pageTitles = new Map([
  ['/', 'MIXTABLE'],
  ['/ja/', 'MIXTABLE 日本語'],
  ['/poker/', 'MIXTABLE Poker'],
]);
const pageTitle = pageTitles.get(location.pathname);
const enabled = Boolean(pageTitle) && (mockEnabled || location.origin === 'https://mixtable.io');
const disableKey = `ga-disable-${measurementId}`;
const key = enabled ? analyticsPreferenceKey : 'mixtable-analytics-draft-preference';
const consent = createAnalyticsConsent(() => window.localStorage, key);
const page = {
  page_location: 'https://mixtable.io' + location.pathname,
  page_title: pageTitle,
  page_referrer: '',
  ignore_referrer: true,
};
let script;
let ready = false;
let initialized = false;
let configurationQueued = false;
let pageViewSent = false;

function command(...params) {
  // gtag expects each entry to be an arguments object.
  function enqueue() { window.dataLayer.push(arguments); }
  enqueue(...params);
}

function send(name, params) {
  if (ready && consent.hasConsent() && !window[disableKey]) {
    command('event', name, { ...params, ...page, send_to: measurementId });
  }
}

export const pokerAnalytics = createPokerEvents({
  mode: 'six_seat',
  hasConsent: () => enabled && ready && !window[disableKey] && consent.hasConsent(),
  send,
});

function clearAnalyticsCookies() {
  for (const entry of document.cookie.split(';')) {
    const name = entry.trim().split('=')[0];
    if (!/^_ga(?:_[A-Z0-9]+)?$/i.test(name)) continue;
    for (const path of ['/', '/ja', '/ja/', '/poker', '/poker/']) {
      document.cookie = `${name}=; Max-Age=0; Path=${path}`;
      if (location.hostname === 'mixtable.io') {
        document.cookie = `${name}=; Max-Age=0; Path=${path}; Domain=mixtable.io`;
      }
    }
  }
}

function queueConfiguration() {
  if (configurationQueued) return;
  configurationQueued = true;
  window.dataLayer = window.dataLayer || [];
  command('consent', 'default', {
    analytics_storage: 'granted',
    ad_storage: 'denied',
    ad_user_data: 'denied',
    ad_personalization: 'denied',
  });
  const config = {
    ...page,
    send_page_view: false,
    allow_google_signals: false,
    allow_ad_personalization_signals: false,
    cookie_domain: 'none',
    cookie_path: '/',
  };
  // Suppress tag-level automatic page views and set safe URL defaults before gtag starts.
  command('set', config);
  command('js', new Date());
  command('config', measurementId, config);
}

function sync() {
  if (!enabled || !consent.hasConsent()) {
    window[disableKey] = true;
    pokerAnalytics.reset();
    if (enabled) clearAnalyticsCookies();
    return;
  }
  window[disableKey] = false;
  if (ready) {
    if (!pageViewSent) {
      pageViewSent = true;
      send('page_view', {});
    }
    return;
  }
  if (script) return;

  queueConfiguration();
  const tag = document.createElement('script');
  tag.async = true;
  tag.referrerPolicy = 'no-referrer';
  tag.src = mockEnabled
    ? `/__mixtable_ga4_mock.js?id=${measurementId}`
    : `https://www.googletagmanager.com/gtag/js?id=${measurementId}`;
  tag.addEventListener('load', () => {
    if (script !== tag) return;
    ready = true;
    sync();
  });
  tag.addEventListener('error', () => {
    if (script === tag) { tag.remove(); script = undefined; }
  });
  script = tag;
  document.head.append(tag);
}

export function setupAnalytics(panel) {
  if (!panel || initialized) return;
  initialized = true;
  window[disableKey] = true;
  mountAnalyticsConsent(panel, () => window.localStorage, { consent, enabled, key, onChange: sync });
  window.addEventListener('pageshow', sync);
  window.addEventListener('storage', event => {
    if (event.key === key || event.key === null) sync();
  });
  sync();
}
