const key = 'mixtable-analytics-preference-v1';

export function createAnalyticsConsent(getStorage) {
  let storageUnavailable = false;
  function read() {
    if (storageUnavailable) return 'denied';
    try {
      const value = getStorage().getItem(key);
      return value === 'granted' || value === 'denied' ? value : 'unset';
    } catch {
      return 'denied';
    }
  }
  return {
    read,
    hasConsent: () => read() === 'granted',
    choose(choice) {
      if (!['granted', 'denied'].includes(choice)) return false;
      try {
        getStorage().setItem(key, choice);
        storageUnavailable = false;
        return true;
      } catch {
        storageUnavailable = true;
        // Try to clear earlier consent even if storage can no longer accept writes.
        try { getStorage().removeItem(key); } catch { /* current page remains denied */ }
        return false;
      }
    },
  };
}

export function mountAnalyticsConsent(panel, getStorage) {
  const consent = createAnalyticsConsent(getStorage);
  const status = panel.querySelector('[data-consent-status]');
  function render() {
    const choice = consent.read();
    status.textContent = {
      granted: 'Preference saved: allow. Optional analytics is currently off.',
      denied: 'Optional analytics is declined. No optional analytics is running.',
      unset: 'No preference selected. Optional analytics is off.',
    }[choice];
  }
  for (const button of panel.querySelectorAll('[data-analytics-choice]')) {
    button.addEventListener('click', () => {
      const saved = consent.choose(button.dataset.analyticsChoice);
      if (saved) render();
      else status.textContent = 'Preference could not be saved. Optional analytics stays off.';
    });
  }
  render();
}
