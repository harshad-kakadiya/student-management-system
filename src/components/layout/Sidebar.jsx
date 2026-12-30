import { NavLink } from 'react-router-dom';
import {
  Bell,
  CalendarCheck,
  GraduationCap,
  LayoutDashboard,
  LogOut,
  NotebookPen,
  Settings,
  UserMinus,
  Users,
  X,
} from 'lucide-react';
import { useNotifications } from '../../context/NotificationContext.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { initials } from '../../utils/helpers.js';

const NAV = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/students', label: 'Students', icon: Users },
  { to: '/attendance', label: 'Attendance', icon: CalendarCheck },
  { to: '/notes', label: 'Notes', icon: NotebookPen },
  { to: '/former-students', label: 'Former Students', icon: UserMinus },
  { to: '/notifications', label: 'Notifications', icon: Bell, badge: true },
  { to: '/settings', label: 'Settings', icon: Settings },
];

function NavItem({ item, count, onNavigate, collapsed }) {
  const Icon = item.icon;
  return (
    <NavLink
      to={item.to}
      end={item.end}
      onClick={onNavigate}
      title={collapsed ? item.label : undefined}
      className={({ isActive }) =>
        `group relative flex items-center rounded-xl py-2.5 text-sm font-medium transition duration-200 ${
          collapsed ? 'justify-center px-2' : 'gap-3 px-3'
        } ${
          isActive
            ? 'bg-white/[0.1] text-white shadow-inset'
            : 'text-slate-300/90 hover:bg-white/[0.05] hover:text-white'
        }`
      }
    >
      {({ isActive }) => (
        <>
          {isActive && (
            <span
              className={`absolute top-1/2 h-5 w-[3px] -translate-y-1/2 rounded-full bg-gold ${collapsed ? 'left-0' : 'left-0'}`}
            />
          )}
          <span className="relative shrink-0">
            <Icon
              className={`h-[18px] w-[18px] transition ${isActive ? 'text-gold' : 'text-slate-400 group-hover:text-slate-200'}`}
              strokeWidth={1.75}
            />
            {item.badge && count > 0 && collapsed && (
              <span className="absolute -right-1.5 -top-1.5 h-2 w-2 rounded-full bg-gold ring-2 ring-navy" />
            )}
          </span>
          {!collapsed && (
            <>
              <span className="flex-1 truncate tracking-wide">{item.label}</span>
              {item.badge && count > 0 && (
                <span className="min-w-[22px] rounded-md bg-gold/90 px-1.5 py-0.5 text-center text-[11px] font-bold leading-none text-navy">
                  {count > 99 ? '99+' : count}
                </span>
              )}
            </>
          )}
        </>
      )}
    </NavLink>
  );
}

export default function Sidebar({
  onNavigate,
  onClose,
  showClose = false,
  collapsed = false,
}) {
  const { count } = useNotifications();
  const { user, logout } = useAuth();

  return (
    <div
      className={`sidebar-lux relative flex h-full w-full flex-col overflow-hidden py-6 text-white ${
        collapsed ? 'px-2.5' : 'px-3.5'
      }`}
    >
      <div
        className="pointer-events-none absolute inset-0 opacity-40"
        style={{
          backgroundImage:
            'radial-gradient(circle at 20% 0%, rgba(196,163,90,0.16), transparent 42%), radial-gradient(circle at 90% 90%, rgba(255,255,255,0.04), transparent 35%)',
        }}
        aria-hidden
      />

      <div className={`relative mb-8 flex items-center ${collapsed ? 'justify-center' : 'justify-between px-2'}`}>
        <div className={`flex items-center ${collapsed ? 'justify-center' : 'gap-3'}`}>
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white/[0.08] text-gold shadow-inset ring-1 ring-white/10">
            <GraduationCap className="h-5 w-5" strokeWidth={1.75} />
          </span>
          {!collapsed && (
            <div className="min-w-0 leading-tight">
              <p className="font-display text-[1.05rem] font-semibold tracking-tight">Student Admin</p>
              <p className="mt-0.5 text-[10px] font-semibold uppercase tracking-[0.2em] text-gold/85">Management</p>
            </div>
          )}
        </div>
        {showClose && (
          <button type="button" onClick={onClose} className="rounded-lg p-1.5 text-slate-300 hover:bg-white/10" aria-label="Close menu">
            <X className="h-5 w-5" />
          </button>
        )}
      </div>

      {!collapsed && (
        <p className="relative mb-2.5 px-3 text-[10px] font-semibold uppercase tracking-[0.2em] text-slate-500">
          Menu
        </p>
      )}
      <nav className="relative flex flex-1 flex-col gap-1" aria-label="Main navigation">
        {NAV.map((item) => (
          <NavItem key={item.to} item={item} count={count} onNavigate={onNavigate} collapsed={collapsed} />
        ))}
      </nav>

      <div className="relative mt-6 border-t border-white/10 pt-5">
        <div className={`mb-3 flex items-center ${collapsed ? 'justify-center px-1' : 'gap-3 px-2'}`}>
          <span
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gold/15 text-xs font-bold text-gold ring-1 ring-gold/25"
            title={collapsed ? user?.name || 'Administrator' : undefined}
          >
            {initials(...(user?.name || user?.email || 'A').split(' ').slice(0, 2))}
          </span>
          {!collapsed && (
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold">{user?.name || 'Administrator'}</p>
              <p className="truncate text-xs text-slate-400">{user?.email || ''}</p>
            </div>
          )}
        </div>
        <button
          type="button"
          onClick={logout}
          title={collapsed ? 'Logout' : undefined}
          className={`flex w-full items-center rounded-xl py-2.5 text-sm font-medium text-slate-300 transition hover:bg-white/[0.05] hover:text-white ${
            collapsed ? 'justify-center px-2' : 'gap-3 px-3'
          }`}
        >
          <LogOut className="h-[18px] w-[18px] shrink-0 text-slate-400" strokeWidth={1.75} />
          {!collapsed && 'Logout'}
        </button>
      </div>
    </div>
  );
}
