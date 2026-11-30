import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { analyticsAvailable, getConsent, setConsent, trackEvent } from '../utils/analytics';
import { getLangFromPath } from '../utils/localePaths';

export default function AnalyticsConsent() {
  const { pathname } = useLocation();
  const en = getLangFromPath(pathname) === 'en';
  const [choice, setChoice] = useState<'granted'|'denied'|null>(null);
  const [ready,setReady] = useState(false);
  const [open,setOpen] = useState(false);
  useEffect(() => {
    if (!analyticsAvailable) return;
    const saved = getConsent();
    if (saved) setConsent(saved);
    setChoice(saved); setOpen(!saved); setReady(true);
  }, []);
  useEffect(() => {
    if (ready && choice === 'granted') trackEvent('page_view',{page_path:pathname,page_location:location.origin+pathname});
  }, [pathname,choice,ready]);
  useEffect(() => {
    if (choice !== 'granted') return;
    const click = (e: MouseEvent) => {
      const href = (e.target as Element | null)?.closest?.('a')?.getAttribute('href') || '';
      if (href.startsWith('https://wa.me/')) trackEvent('click_whatsapp');
      else if (href.startsWith('tel:')) trackEvent('click_phone');
      else if (href.startsWith('mailto:')) trackEvent('click_email');
    };
    document.addEventListener('click',click);
    return () => document.removeEventListener('click',click);
  }, [choice]);
  if (!ready) return null;
  function choose(v:'granted'|'denied') { setConsent(v); setChoice(v); setOpen(false); }
  return <div className="bg-stone-950 text-white text-center py-3 text-xs">
    <button className="underline" onClick={()=>setOpen(true)}>{en?'Cookie settings':'Configurar cookies'}</button>
    {open && <section aria-label={en?'Analytics cookies':'Cookies de analítica'} className="fixed bottom-4 left-4 right-4 md:left-auto md:max-w-md z-[100] bg-white text-stone-900 shadow-xl rounded-xl border border-stone-200 p-5 text-left">
      <h2 className="font-semibold text-lg">{en?'Your cookie preferences':'Tus preferencias de cookies'}</h2>
      <p className="my-3 text-sm">{en?'With your permission, Google Analytics measures visits and interactions to help improve our website. Analytics cookies are optional. You can change your choice at any time.':'Con tu permiso, Google Analytics mide visitas e interacciones para mejorar nuestra web. Las cookies de analítica son opcionales. Puedes cambiar tu elección en cualquier momento.'}</p>
      <div className="flex flex-wrap gap-2"><button className="border border-stone-800 rounded px-4 py-2 text-sm" onClick={()=>choose('denied')}>{en?'Reject analytics':'Rechazar analítica'}</button><button className="border border-stone-800 rounded px-4 py-2 text-sm" onClick={()=>choose('granted')}>{en?'Accept analytics':'Aceptar analítica'}</button></div>
    </section>}
  </div>;
}
