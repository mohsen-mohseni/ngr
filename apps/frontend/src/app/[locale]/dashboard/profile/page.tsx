'use client';

import { useQuery } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { EducationSection } from '@/components/dashboard/profile/EducationSection';
import { ProfileForm } from '@/components/dashboard/profile/ProfileForm';
import { TestScoreSection } from '@/components/dashboard/profile/TestScoreSection';
import { Badge, PageHeader } from '@/components/ui/display';
import { QueryState } from '@/components/ui/QueryState';
import { Tabs } from '@/components/ui/Tabs';
import { profileApi } from '@/lib/api/endpoints';

export default function ProfilePage() {
  const t = useTranslations('profile');
  const [tab, setTab] = useState('profile');
  const profile = useQuery({ queryKey: ['profile'], queryFn: profileApi.get });

  return (
    <div className="max-w-4xl">
      <PageHeader
        title={t('title')}
        description={t('description')}
        actions={
          profile.data && (
            <Badge tone={profile.data.is_complete ? 'success' : 'warning'}>
              {profile.data.is_complete ? t('complete') : t('incomplete')}
            </Badge>
          )
        }
      />
      {profile.data && !profile.data.is_complete && (
        <p className="-mt-3 mb-5 text-sm text-slate-600">{t('completeHint')}</p>
      )}
      <Tabs
        value={tab}
        onChange={setTab}
        tabs={[
          { id: 'profile', label: t('tabProfile') },
          { id: 'education', label: t('tabEducation') },
          { id: 'tests', label: t('tabTests') },
        ]}
      >
        {tab === 'profile' && <QueryState query={profile}>{(data) => <ProfileForm profile={data} />}</QueryState>}
        {tab === 'education' && <EducationSection />}
        {tab === 'tests' && <TestScoreSection />}
      </Tabs>
    </div>
  );
}
