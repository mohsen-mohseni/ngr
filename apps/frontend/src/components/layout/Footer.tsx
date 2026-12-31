import { getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import type { Locale, PublicSettings } from '@/lib/api/types';

export async function Footer({ settings, locale }: { settings: PublicSettings | null; locale: Locale }) {
  const t = await getTranslations({ locale, namespace: 'footer' });
  const nav = await getTranslations({ locale, namespace: 'nav' });
  const brand = settings ? (locale === 'fa' ? settings.brand_name_fa : settings.brand_name_en) : t('brandFallback');
  const address = settings ? (locale === 'fa' ? settings.address_fa : settings.address_en) : null;
  const socials = [
    { url: settings?.telegram_url, label: 'Telegram' },
    { url: settings?.whatsapp_url, label: 'WhatsApp' },
    { url: settings?.instagram_url, label: 'Instagram' },
    { url: settings?.linkedin_url, label: 'LinkedIn' },
  ].filter((s): s is { url: string; label: string } => Boolean(s.url));

  return (
    <footer className="mt-20 bg-navy-950 text-slate-300">
      <div className="container-page grid gap-10 py-12 md:grid-cols-4">
        <div className="md:col-span-2">
          <p className="text-lg font-bold text-white">{brand}</p>
          <p className="mt-3 max-w-md text-sm leading-relaxed text-slate-400">{t('tagline')}</p>
          {socials.length > 0 && (
            <ul className="mt-4 flex flex-wrap gap-3 text-sm">
              {socials.map((s) => (
                <li key={s.label}>
                  <a href={s.url} target="_blank" rel="noopener noreferrer" className="hover:text-gold-300">
                    {s.label}
                  </a>
                </li>
              ))}
            </ul>
          )}
        </div>
        <div>
          <p className="text-sm font-semibold text-white">{t('explore')}</p>
          <ul className="mt-3 space-y-2 text-sm">
            <li><Link href="/services" className="hover:text-gold-300">{nav('services')}</Link></li>
            <li><Link href="/pricing" className="hover:text-gold-300">{nav('pricing')}</Link></li>
            <li><Link href="/positions" className="hover:text-gold-300">{nav('positions')}</Link></li>
            <li><Link href="/programs" className="hover:text-gold-300">{nav('programs')}</Link></li>
            <li><Link href="/articles" className="hover:text-gold-300">{nav('articles')}</Link></li>
            <li><Link href="/faq" className="hover:text-gold-300">{nav('faq')}</Link></li>
          </ul>
        </div>
        <div>
          <p className="text-sm font-semibold text-white">{t('contactUs')}</p>
          <ul className="mt-3 space-y-2 text-sm">
            {settings?.contact_email && (
              <li dir="ltr" className="text-start">
                <a href={`mailto:${settings.contact_email}`} className="hover:text-gold-300">
                  {settings.contact_email}
                </a>
              </li>
            )}
            {settings?.contact_phone && (
              <li>
                <a href={`tel:${settings.contact_phone}`} className="hover:text-gold-300" dir="ltr">
                  {settings.contact_phone}
                </a>
              </li>
            )}
            {address && <li className="text-slate-400">{address}</li>}
            <li><Link href="/contact" className="hover:text-gold-300">{nav('contact')}</Link></li>
            <li><Link href="/free-consultation" className="hover:text-gold-300">{nav('freeConsultation')}</Link></li>
          </ul>
        </div>
      </div>
      <div className="border-t border-white/10">
        <div className="container-page flex flex-wrap items-center justify-between gap-3 py-5 text-xs text-slate-400">
          <p>{t('copyright', { year: new Date().getFullYear(), brand })}</p>
          <ul className="flex flex-wrap gap-4">
            <li><Link href="/legal/terms" className="hover:text-gold-300">{t('terms')}</Link></li>
            <li><Link href="/legal/privacy" className="hover:text-gold-300">{t('privacy')}</Link></li>
            <li><Link href="/legal/refund-policy" className="hover:text-gold-300">{t('refund')}</Link></li>
          </ul>
        </div>
      </div>
    </footer>
  );
}
