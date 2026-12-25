import { createAcademyApi, type StoredUser } from '@manacommunityapp/api-sdk';
import { AcademyGovernanceView, AcademyWorkspaceView, type AcademyWorkspaceTab } from '@manacommunityapp/ui-kit';
import { api } from './lib/api';

const academyApi = createAcademyApi(api);

export function EducationAcademyPage({
  tab,
  onNavigate,
  user,
  canAdmin,
}: {
  tab: AcademyWorkspaceTab;
  onNavigate(href: string): void;
  user: StoredUser;
  canAdmin: boolean;
}) {
  return (
    <AcademyWorkspaceView
      api={academyApi}
      activeTab={tab}
      onTabChange={(next) => {
        const href = next === 'catalog' ? '/academy' : `/academy/${next}`;
        onNavigate(href);
      }}
      userSummary={{
        fullName: user.fullName || user.name || '',
        flatNumber: user.flatNumber || user.flatNo || '',
        block: user.block || '',
      }}
      onOpenAdmin={canAdmin ? () => onNavigate('/academy/admin') : undefined}
    />
  );
}

export function EducationAcademyAdminPage() {
  return <AcademyGovernanceView api={academyApi} />;
}
