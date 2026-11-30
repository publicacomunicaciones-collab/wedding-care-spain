type Consent = 'granted' | 'denied';
const key = 'wc-analytics-consent-v1';
export const measurementId = import.meta.env.VITE_GA4_MEASUREMENT_ID || '';
export const analyticsAvailable = /^G-[A-Z0-9]+$/.test(measurementId);
type GAWindow = Window & { dataLayer?: unknown[]; gtag?: (...args: unknown[]) => void };
let active = false;
export function getConsent(): Consent | null {
  if (typeof window === 'undefined') return null;
  try { const v = localStorage.getItem(key); return v === 'granted' || v === 'denied' ? v : null; } catch { return null; }
}
export function setConsent(value: Consent) {
  try { localStorage.setItem(key, value); } catch { /* consent only for this session */ }
  if (value === 'granted' && analyticsAvailable) {
    if (active) return;
    const w = window as GAWindow;
    w.dataLayer = w.dataLayer || [];
    w.gtag = function () { w.dataLayer!.push(arguments); };
    w.gtag('js', new Date());
    w.gtag('config', measurementId, { send_page_view: false, allow_google_signals: false, allow_ad_personalization_signals: false });
    const script = document.createElement('script');
    script.async = true;
    script.src = 'https://www.googletagmanager.com/gtag/js?id=' + encodeURIComponent(measurementId);
    document.head.appendChild(script);
    active = true;
  } else if (active) {
    (window as GAWindow).gtag?.('consent','update',{analytics_storage:'denied',ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied'});
    active = false;
    for (const cookie of document.cookie.split(';')) {
      const name = cookie.split('=')[0].trim();
      if (name === '_ga' || name.startsWith('_ga_')) {
        for (const domain of ['', ';domain=' + location.hostname, ';domain=.wedding-care.com']) document.cookie = name+'=;Max-Age=0;path=/'+domain;
      }
    }
    location.reload();
  }
}
export function trackEvent(name: string, params: Record<string,string> = {}) {
  if (active) (window as GAWindow).gtag?.('event',name,params);
}
