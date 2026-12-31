import type { Locale, Testimonial } from '@/lib/api/types';
import { localized } from '@/lib/format';

export function Stars({ rating, label }: { rating: number; label: string }) {
  return (
    <span className="flex gap-0.5 text-gold-500" role="img" aria-label={label}>
      {Array.from({ length: 5 }, (_, i) => (
        <svg key={i} viewBox="0 0 20 20" className="size-4" fill={i < rating ? 'currentColor' : 'none'} stroke="currentColor" aria-hidden>
          <path d="M10 1.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L10 14.8l-5.2 2.8 1-5.8L1.5 7.7l5.9-.9z" />
        </svg>
      ))}
    </span>
  );
}

export function TestimonialList({ items, locale }: { items: Testimonial[]; locale: Locale }) {
  return (
    <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
      {items.map((item) => {
        const service = localized(item, 'service_name', locale);
        return (
          <figure key={item.id} className="flex flex-col rounded-xl border border-slate-200 bg-white p-5" lang={item.locale}>
            <Stars rating={item.rating} label={`${item.rating}/5`} />
            <blockquote className="mt-3 flex-1 text-sm leading-relaxed text-slate-700">“{item.comment}”</blockquote>
            <figcaption className="mt-4 text-sm">
              <span className="font-semibold text-navy-900">{item.display_name}</span>
              {service && <span className="text-slate-500"> · {service}</span>}
            </figcaption>
          </figure>
        );
      })}
    </div>
  );
}
