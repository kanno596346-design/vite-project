export const analyticsPreferenceKey = 'mixtable-analytics-preference-v3';


export function createAnalyticsConsent(getStorage, key = analyticsPreferenceKey) {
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

export function mountAnalyticsConsent(panel, getStorage, { consent = createAnalyticsConsent(getStorage), enabled = false, key = analyticsPreferenceKey, onChange = () => {} } = {}) {
  const status = panel.querySelector('[data-consent-status]');
  const isJapanese = document.documentElement.lang === 'ja';
  const messages = isJapanese ? {
    granted: enabled ? '任意のアクセス解析を許可しました。' : '許可を保存しました。現在、アクセス解析は停止中です。',
    denied: '任意のアクセス解析は停止しています。',
    unset: '選択するまで解析は停止しています。',
    error: '設定を保存できませんでした。解析は停止しています。',
  } : {
    granted: enabled ? 'Optional analytics allowed.' : 'Preference saved: allow. Optional analytics is currently off.',
    denied: 'Optional analytics is declined. No optional analytics is running.',
    unset: 'No preference selected. Optional analytics is off.',
    error: 'Preference could not be saved. Optional analytics stays off.',
  };
  function render() {
    const choice = consent.read();
    status.textContent = messages[choice];
  }
  for (const button of panel.querySelectorAll('[data-analytics-choice]')) {
    button.addEventListener('click', () => {
      const saved = consent.choose(button.dataset.analyticsChoice);
      onChange();
      if (saved) render();
      else status.textContent = messages.error;
    });
  }
  window.addEventListener('storage', event => {
    if (event.key === key || event.key === null) render();
  });
  window.addEventListener('pageshow', render);
  render();
}
