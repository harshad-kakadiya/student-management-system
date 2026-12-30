import { Link, useLocation } from 'react-router-dom';
import { Bell, Menu, PanelLeftClose, PanelLeftOpen } from 'lucide-react';
import { useNotifications } from '../../context/NotificationContext.jsx';

export function getPageTitle(pathname) {
  if (pathname === '/') return 'Dashboard';
  if (pathname === '/students') return 'Students';
  if (pathname.startsWith('/attendance')) return 'Attendance';
  if (pathname === '/notes') return 'Notes';
  if (pathname === '/former-students') return 'Former Students';
  if (pathname === '/students/new') return 'New Admission';
  if (/^\/students\/[^/]+\/edit$/.test(pathname)) return 'Edit Student';
  if (/^\/students\/[^/]+\/form$/.test(pathname)) return 'Admission Form';
  if (/^\/students\/[^/]+$/.test(pathname)) return 'Student Profile';
  if (pathname.startsWith('/notifications')) return 'Notifications';
  if (pathname.startsWith('/settings')) return 'Settings';
  return 'Student Admin';
}

export default function Topbar({ onMenu, collapsed = false, onToggleCollapse }) {
  const { pathname } = useLocation();
  const { count } = useNotifications();
  const title = getPageTitle(pathname);

  return (
    <header className="sticky top-0 z-30 flex h-[68px] shrink-0 items-center justify-between gap-3 border-b border-line/80 bg-white/80 px-4 backdrop-blur-md sm:px-6">
      <div className="flex items-center gap-3">
        <button type="button" className="icon-btn h-9 w-9 lg:hidden" onClick={onMenu} aria-label="Open menu">
          <Menu className="h-5 w-5" />
        </button>
        {onToggleCollapse && (
          <button
            type="button"
            className="icon-btn hidden h-9 w-9 lg:inline-flex"
            onClick={onToggleCollapse}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {collapsed ? <PanelLeftOpen className="h-[18px] w-[18px]" /> : <PanelLeftClose className="h-[18px] w-[18px]" />}
          </button>
        )}
        <div className="min-w-0">
          <p className="section-label hidden sm:block">Student Admin</p>
          <h2 className="truncate font-display text-lg font-semibold tracking-tight text-ink sm:text-xl">{title}</h2>
        </div>
      </div>
      <Link
        to="/notifications"
        className="icon-btn relative h-10 w-10 rounded-xl border border-line/70 bg-white shadow-soft"
        aria-label={`Notifications (${count})`}
      >
        <Bell className="h-[18px] w-[18px]" strokeWidth={1.75} />
        {count > 0 && <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-gold ring-2 ring-white" />}
      </Link>
    </header>
  );
}
