import { PublicPageView } from '@/components/PublicPageView';
import { apiClient } from '@/lib/api/client';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const [profileRes, cvRes, projectsRes, linksRes] = await Promise.allSettled([
    apiClient.getProfile(),
    apiClient.listCvItems(),
    apiClient.listProjects(),
    apiClient.listPublicLinks(),
  ]);

  return (
    <PublicPageView
      profile={profileRes.status === 'fulfilled' ? profileRes.value : null}
      cvItems={cvRes.status === 'fulfilled' ? cvRes.value : []}
      projects={projectsRes.status === 'fulfilled' ? projectsRes.value : []}
      links={linksRes.status === 'fulfilled' ? linksRes.value : []}
    />
  );
}
