import { useSearchParams } from 'react-router-dom';
import { BookOpen, IndianRupee, KeyRound, Palette, UserCircle2 } from 'lucide-react';
import PageHeader, { Page } from '../components/common/PageHeader.jsx';
import ProfileTab from '../components/settings/ProfileTab.jsx';
import BrandingTab from '../components/settings/BrandingTab.jsx';
import FeeMasterTab from '../components/settings/FeeMasterTab.jsx';
import StandardsTab from '../components/settings/StandardsTab.jsx';
import PasswordTab from '../components/settings/PasswordTab.jsx';

const TABS = [
  { id: 'profile', label: 'Profile', icon: UserCircle2 },
  { id: 'branding', label: 'Logo & Name', icon: Palette },
  { id: 'standards', label: 'Standards', icon: BookOpen },
  { id: 'fees', label: 'Fee Master', icon: IndianRupee },
  { id: 'password', label: 'Reset Password', icon: KeyRound },
];

export default function Settings() {
  const [params, setParams] = useSearchParams();
  const requested = params.get('tab');
  const tab = TABS.some((t) => t.id === requested) ? requested : 'profile';

  const setTab = (id) => {
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        if (id === 'profile') next.delete('tab');
        else next.set('tab', id);
        return next;
      },
      { replace: true },
    );
  };

  return (
    <Page className="max-w-3xl">
      <PageHeader title="Settings" subtitle="Manage your account, standards, branding and fees." />

      <div role="tablist" className="mb-5 flex gap-1 overflow-x-auto overflow-y-hidden border-b border-line">
        {TABS.map(({ id, label, icon: Icon }) => {
          const active = tab === id;
          return (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setTab(id)}
              className={`-mb-px flex shrink-0 items-center gap-2 border-b-2 px-4 py-2.5 text-sm font-semibold transition-colors ${
                active ? 'border-gold text-navy' : 'border-transparent text-ink-muted hover:text-ink'
              }`}
            >
              <Icon className="h-4 w-4" /> {label}
            </button>
          );
        })}
      </div>

      {tab === 'profile' && <ProfileTab />}
      {tab === 'branding' && <BrandingTab />}
      {tab === 'standards' && <StandardsTab />}
      {tab === 'fees' && <FeeMasterTab />}
      {tab === 'password' && <PasswordTab />}
    </Page>
  );
}
