import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';
import {
  LayoutDashboard,
  FilePlus2,
  FileText,
  MapPin,
  Users,
  BarChart3,
  LogOut,
  Menu,
  X,
  Bell,
  ShieldAlert,
  ClipboardList,
  Layers,
} from 'lucide-react';

interface AppLayoutProps {
  children: React.ReactNode;
}

export const AppLayout: React.FC<AppLayoutProps> = ({ children }) => {
  const { user, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const getNavItems = () => {
    if (!user) return [];
    if (user.role === 'admin') {
      return [
        { label: 'Overview', path: '/admin', icon: LayoutDashboard },
        { label: 'All Complaints', path: '/admin/complaints', icon: FileText },
        { label: 'User Management', path: '/admin/users', icon: Users },
        { label: 'Analytics & SLA', path: '/admin/analytics', icon: BarChart3 },
        { label: 'Map View', path: '/map', icon: MapPin },
      ];
    }
    if (user.role === 'staff') {
      return [
        { label: 'My Department Queue', path: '/staff', icon: ClipboardList },
        { label: 'All Complaints', path: '/staff/complaints', icon: FileText },
        { label: 'Map View', path: '/map', icon: MapPin },
      ];
    }
    // Citizen
    return [
      { label: 'Dashboard', path: '/dashboard', icon: LayoutDashboard },
      { label: 'Submit Complaint', path: '/submit', icon: FilePlus2 },
      { label: 'My Complaints', path: '/my-complaints', icon: FileText },
      { label: 'Live City Map', path: '/map', icon: MapPin },
    ];
  };

  const navItems = getNavItems();

  return (
    <div className="min-h-screen bg-[#060d1f] flex flex-col md:flex-row text-slate-100">
      {/* Mobile Top Header */}
      <header className="md:hidden flex items-center justify-between px-4 py-3 bg-[#0a1628] border-b border-navy-800 z-30">
        <div className="flex items-center space-x-2">
          <div className="w-8 h-8 rounded-lg bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center text-emerald-400 font-bold">
            CP
          </div>
          <span className="font-bold text-lg text-white tracking-wide">CivicPulse</span>
        </div>
        <button
          onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
          className="p-2 text-slate-400 hover:text-white focus:outline-none"
        >
          {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
        </button>
      </header>

      {/* Sidebar for Desktop & Mobile Overlay */}
      <aside
        className={`${
          mobileMenuOpen ? 'flex' : 'hidden'
        } md:flex flex-col w-full md:w-64 bg-[#0a1628] border-r border-navy-800 flex-shrink-0 z-20 transition-all`}
      >
        <div className="p-6 hidden md:flex items-center space-x-3 border-b border-navy-800/80">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-emerald-600 to-emerald-400 flex items-center justify-center shadow-lg shadow-emerald-500/20">
            <Layers className="w-5 h-5 text-white" />
          </div>
          <div>
            <div className="font-extrabold text-lg text-white tracking-tight flex items-center gap-1.5">
              CivicPulse
              <span className="text-[10px] uppercase font-bold tracking-wider px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
                PRO
              </span>
            </div>
            <p className="text-[11px] text-slate-400">Intelligent Civic Portal</p>
          </div>
        </div>

        {/* User Card */}
        <div className="p-4 mx-3 my-3 rounded-xl bg-navy-800/40 border border-navy-700/60 flex items-center space-x-3">
          <div className="w-10 h-10 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 flex items-center justify-center font-bold text-sm">
            {user?.full_name ? user.full_name.charAt(0).toUpperCase() : 'U'}
          </div>
          <div className="overflow-hidden flex-1">
            <p className="text-sm font-semibold text-white truncate">{user?.full_name}</p>
            <div className="flex items-center gap-1.5 flex-wrap mt-0.5">
              <span className="inline-block text-[11px] font-medium text-emerald-400 capitalize px-1.5 py-0.2 bg-emerald-500/10 rounded">
                {user?.role}
              </span>
              {user?.citizen_id && (
                <span className="text-[10px] font-mono font-bold text-slate-300 bg-navy-900 border border-navy-700 px-1.5 py-0.2 rounded" title="Unique Citizen ID">
                  {user.citizen_id}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Navigation items */}
        <nav className="flex-1 px-3 py-2 space-y-1 overflow-y-auto">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = location.pathname === item.path;
            return (
              <Link
                key={item.path}
                to={item.path}
                onClick={() => setMobileMenuOpen(false)}
                className={`flex items-center space-x-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all ${
                  active
                    ? 'bg-emerald-500 text-white shadow-md shadow-emerald-500/20 font-semibold'
                    : 'text-slate-400 hover:text-white hover:bg-navy-800/60'
                }`}
              >
                <Icon className={`w-4 h-4 ${active ? 'text-white' : 'text-slate-400'}`} />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        {/* Logout bottom */}
        <div className="p-4 border-t border-navy-800/80">
          <button
            onClick={handleLogout}
            className="w-full flex items-center space-x-3 px-3.5 py-2.5 rounded-xl text-sm font-medium text-red-400 hover:bg-red-500/10 transition-colors"
          >
            <LogOut className="w-4 h-4" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-h-0 overflow-y-auto">
        <header className="hidden md:flex items-center justify-between px-8 py-4 bg-[#0a1628]/60 backdrop-blur-md border-b border-navy-800/60 sticky top-0 z-10">
          <div className="flex items-center space-x-2">
            <span className="text-xs text-slate-400">CivicPulse Enterprise OS</span>
            <span className="text-slate-600">/</span>
            <span className="text-xs text-emerald-400 font-medium capitalize">{user?.role} Portal</span>
          </div>
          <div className="flex items-center space-x-4">
            <div className="flex items-center space-x-2 px-3 py-1.5 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-xs text-emerald-400">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
              <span>FastAPI Gateway Online</span>
            </div>
            <button className="p-2 text-slate-400 hover:text-white rounded-lg hover:bg-navy-800/60 transition-colors relative">
              <Bell className="w-4 h-4" />
              <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-emerald-500"></span>
            </button>
          </div>
        </header>

        <main className="p-4 sm:p-6 md:p-8 max-w-7xl w-full mx-auto flex-1">
          {children}
        </main>
      </div>
    </div>
  );
};

export default AppLayout;
