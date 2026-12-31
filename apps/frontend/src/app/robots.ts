import type { MetadataRoute } from 'next';
import { SITE_URL } from '@/lib/seo';

export default function robots(): MetadataRoute.Robots {
  const privatePaths = ['dashboard', 'mentor', 'admin', 'login', 'register', 'forgot-password', 'reset-password', 'verify-email'];
  return {
    rules: [
      {
        userAgent: '*',
        allow: '/',
        disallow: ['/api/', ...privatePaths.flatMap((p) => [`/fa/${p}`, `/en/${p}`])],
      },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
