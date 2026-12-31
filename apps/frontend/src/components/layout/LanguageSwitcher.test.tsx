import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const push = vi.fn();
const updateMe = vi.fn();
const setUser = vi.fn();
const state = {
  locale: 'fa',
  pathname: '/positions',
  search: 'country=DE',
  user: null as null | { locale: string },
};

vi.mock('next-intl', () => ({
  useLocale: () => state.locale,
  useTranslations: () => (key: string) => key,
}));
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push }),
  useSearchParams: () => new URLSearchParams(state.search),
}));
vi.mock('@/i18n/navigation', () => ({
  usePathname: () => state.pathname,
}));
vi.mock('@/lib/auth', () => ({
  useAuth: () => ({ user: state.user, setUser }),
}));
vi.mock('@/lib/api/endpoints', () => ({
  authApi: { updateMe: (...args: unknown[]) => updateMe(...args) },
}));

const { LanguageSwitcher, switchedHref } = await import('./LanguageSwitcher');

describe('switchedHref', () => {
  it('swaps the locale prefix and keeps the query string', () => {
    expect(switchedHref('en', '/positions', 'country=DE&page=2', null)).toBe('/en/positions?country=DE&page=2');
    expect(switchedHref('fa', '/services/sop-review', '', null)).toBe('/fa/services/sop-review');
  });

  it('maps the home page to the bare locale root', () => {
    expect(switchedHref('en', '/', '', null)).toBe('/en');
  });

  it('follows the hreflang alternate when the page provides one (translated slugs)', () => {
    expect(switchedHref('en', '/articles/rahnamaye-sop', '', 'https://example.com/en/articles/sop-guide')).toBe(
      '/en/articles/sop-guide',
    );
    expect(switchedHref('fa', '/articles/sop-guide', '', '/fa/articles/rahnamaye-sop?ref=x')).toBe('/fa/articles/rahnamaye-sop?ref=x');
  });
});

describe('<LanguageSwitcher />', () => {
  beforeEach(() => {
    push.mockReset();
    updateMe.mockReset();
    setUser.mockReset();
    document.head.innerHTML = '';
    state.locale = 'fa';
    state.pathname = '/positions';
    state.search = 'country=DE';
    state.user = null;
  });

  it('offers the other language, labelled in that language', () => {
    render(<LanguageSwitcher />);
    const button = screen.getByRole('button', { name: 'switchLanguage' });
    expect(button).toHaveTextContent('English');
    expect(button).toHaveAttribute('lang', 'en');
  });

  it('navigates to the same page in the other locale', () => {
    render(<LanguageSwitcher />);
    fireEvent.click(screen.getByRole('button'));
    expect(push).toHaveBeenCalledWith('/en/positions?country=DE');
    expect(updateMe).not.toHaveBeenCalled();
  });

  it('uses the alternate link published by the page', () => {
    state.pathname = '/articles/rahnamaye-sop';
    state.search = '';
    document.head.innerHTML = '<link rel="alternate" hreflang="en" href="http://localhost:3000/en/articles/sop-guide">';
    render(<LanguageSwitcher />);
    fireEvent.click(screen.getByRole('button'));
    expect(push).toHaveBeenCalledWith('/en/articles/sop-guide');
  });

  it('saves the new language preference for a logged-in user', async () => {
    state.locale = 'en';
    state.user = { locale: 'en' };
    updateMe.mockResolvedValue({ locale: 'fa' });
    render(<LanguageSwitcher />);
    expect(screen.getByRole('button')).toHaveTextContent('فارسی');
    fireEvent.click(screen.getByRole('button'));
    expect(updateMe).toHaveBeenCalledWith({ locale: 'fa' });
    expect(push).toHaveBeenCalledWith('/fa/positions?country=DE');
    await vi.waitFor(() => expect(setUser).toHaveBeenCalledWith({ locale: 'fa' }));
  });
});
