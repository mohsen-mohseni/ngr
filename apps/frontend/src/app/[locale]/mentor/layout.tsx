import type { ReactNode } from 'react';
import { AreaLayout, privateMetadata } from '@/components/layout/areaLayout';

export const metadata = privateMetadata;

export default function Layout({ children, params }: { children: ReactNode; params: Promise<{ locale: string }> }) {
  return (
    <AreaLayout area="mentor" params={params}>
      {children}
    </AreaLayout>
  );
}
