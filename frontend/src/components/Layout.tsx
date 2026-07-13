import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

const SIDEBAR_EXPANDED = 256;
const SIDEBAR_COLLAPSED = 72;

const navItems = [
  { path: '/dashboard', label: 'Dashboard', icon: '◉' },
  { path: '/new-test', label: 'New Test', icon: '✦' },
  { path: '/task-queue', label: 'Task Queue', icon: '⏳' },
  { path: '/history', label: 'History', icon: '☰' },
  { path: '/analytics', label: 'Analytics', icon: '◈' },
];

export const Layout = ({ children }: { children: React.ReactNode }) => {
  const { user, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [collapsed, setCollapsed] = useState(() => {
    return localStorage.getItem('sidebar-collapsed') === 'true';
  });

  useEffect(() => {
    localStorage.setItem('sidebar-collapsed', String(collapsed));
  }, [collapsed]);

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const sidebarWidth = collapsed ? SIDEBAR_COLLAPSED : SIDEBAR_EXPANDED;

  return (
    <div className="min-h-screen bg-slate-50">
      <aside
        style={{ width: sidebarWidth }}
        className="fixed inset-y-0 left-0 z-40 flex flex-col h-screen bg-gradient-to-b from-navy-900 via-navy-900 to-navy-800 text-white shadow-2xl border-r border-white/5 transition-[width] duration-300 ease-in-out"
      >
        <div
          className={`shrink-0 border-b border-white/10 ${
            collapsed ? 'px-3 py-4' : 'px-5 py-5'
          }`}
        >
          <div className={`flex items-center ${collapsed ? 'justify-center' : 'gap-3'}`}>
            <div className="w-10 h-10 shrink-0 rounded-xl bg-primary-500 flex items-center justify-center font-bold text-sm shadow-lg shadow-primary-900/40">
              CDS
            </div>
            {!collapsed && (
              <div className="min-w-0 overflow-hidden">
                <h1 className="text-sm font-bold leading-tight truncate">CDS OTA Practice</h1>
                <p className="text-[11px] text-gray-400">GS & English</p>
              </div>
            )}
          </div>
        </div>

        <button
          onClick={() => setCollapsed((prev) => !prev)}
          title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          className={`absolute top-[4.5rem] -right-3 z-50 flex h-6 w-6 items-center justify-center rounded-full border border-white/20 bg-navy-800 text-xs text-gray-300 shadow-lg transition-all hover:bg-primary-600 hover:text-white hover:border-primary-500 ${
            collapsed ? 'rotate-180' : ''
          }`}
        >
          ‹
        </button>

        <nav className="flex-1 overflow-y-auto overflow-x-hidden p-3 space-y-1">
          {navItems.map((item) => {
            const active = location.pathname === item.path;
            return (
              <Link
                key={item.path}
                to={item.path}
                title={collapsed ? item.label : undefined}
                className={`group flex items-center rounded-xl text-sm font-medium transition-all ${
                  collapsed ? 'justify-center px-0 py-3' : 'gap-3 px-4 py-3'
                } ${
                  active
                    ? 'bg-primary-600 text-white shadow-lg shadow-primary-900/30'
                    : 'text-gray-300 hover:bg-white/10 hover:text-white'
                }`}
              >
                <span className="text-base shrink-0 opacity-90">{item.icon}</span>
                {!collapsed && <span className="truncate">{item.label}</span>}
              </Link>
            );
          })}
        </nav>

        <div className={`shrink-0 border-t border-white/10 ${collapsed ? 'p-3' : 'p-4'}`}>
          <div
            className={`flex items-center mb-3 ${
              collapsed ? 'justify-center' : 'gap-3 px-1'
            }`}
          >
            <div
              className="w-9 h-9 shrink-0 rounded-full bg-primary-500/30 flex items-center justify-center text-xs font-bold ring-2 ring-white/10"
              title={collapsed ? user?.name : undefined}
            >
              {user?.name?.charAt(0).toUpperCase()}
            </div>
            {!collapsed && (
              <div className="min-w-0 flex-1">
                <div className="text-sm font-medium truncate">{user?.name}</div>
                <div className="text-[11px] text-gray-400 truncate">{user?.email}</div>
              </div>
            )}
          </div>
          <button
            onClick={handleLogout}
            title={collapsed ? 'Sign Out' : undefined}
            className={`flex items-center text-sm text-gray-400 hover:text-white transition-colors rounded-lg hover:bg-white/5 ${
              collapsed ? 'w-full justify-center py-2' : 'w-full px-2 py-2 gap-2'
            }`}
          >
            <span className="text-base">⎋</span>
            {!collapsed && <span>Sign Out</span>}
          </button>
        </div>
      </aside>

      <main
        style={{ marginLeft: sidebarWidth }}
        className="min-h-screen transition-[margin-left] duration-300 ease-in-out"
      >
        <div className="h-screen overflow-y-auto">
          <div className="p-6 md:p-8 max-w-7xl mx-auto">{children}</div>
        </div>
      </main>
    </div>
  );
};
