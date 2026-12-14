import React, { useState } from 'react';
import { NavLink, useNavigate, Outlet } from 'react-router-dom';
import {
    LayoutDashboard, Users, BookOpen, Upload, GraduationCap,
    LogOut, Menu, X, Settings, BarChart2
} from 'lucide-react';

const NAV = [
    { to: '/admin/dashboard', label: 'Overview', icon: LayoutDashboard },
    { to: '/admin/students', label: 'Students', icon: Users },
    { to: '/admin/exams', label: 'Exam Setup', icon: GraduationCap },
    { to: '/admin/questions', label: 'Questions', icon: BookOpen },
    { to: '/admin/upload', label: 'Bulk Upload', icon: Upload },
    { to: '/admin/analytics', label: 'Analytics', icon: BarChart2 },
];

const AdminLayout = () => {
    const navigate = useNavigate();
    const [sidebarOpen, setSidebarOpen] = useState(false);
    const admin = JSON.parse(localStorage.getItem('admin_user') || '{}');

    const handleLogout = () => {
        if (!window.confirm('Are you sure you want to logout?')) return;
        localStorage.removeItem('admin_token');
        localStorage.removeItem('admin_user');
        navigate('/admin/login');
    };

    const NavItem = ({ to, label, icon: Icon }) => (
        <NavLink
            to={to}
            end={to === '/admin/dashboard'}
            onClick={() => setSidebarOpen(false)}
            className={({ isActive }) => `flex items-center gap-3 px-4 py-2.5 rounded-xl font-semibold text-sm transition-all
        ${isActive
                    ? 'bg-[#008080] text-white shadow-md shadow-[#008080]/30'
                    : 'text-gray-500 hover:text-gray-800 hover:bg-gray-100'
                }`}
        >
            <Icon size={18} className="shrink-0" />
            {label}
        </NavLink>
    );

    const SidebarContent = () => (
        <div className="flex flex-col h-full">
            {/* Brand */}
            <div className="px-5 py-6 border-b border-gray-100">
                <h1 className="text-xl font-black text-gray-900">
                    CBT<span className="text-[#008080]">Pro</span>
                    <span className="ml-2 text-xs font-bold bg-[#F1C40F]/20 text-[#B7950B] px-2 py-0.5 rounded-full">Admin</span>
                </h1>
                <p className="text-xs font-semibold text-gray-400 mt-1 truncate">{admin.username || 'Administrator'}</p>
            </div>

            {/* Nav */}
            <nav className="flex-1 p-4 space-y-1 overflow-y-auto">
                {NAV.map((item) => <NavItem key={item.to} {...item} />)}
            </nav>

            {/* Logout */}
            <div className="p-4 border-t border-gray-100">
                <button
                    onClick={handleLogout}
                    className="flex items-center gap-3 w-full px-4 py-2.5 rounded-xl text-sm font-semibold text-gray-500 hover:text-red-500 hover:bg-red-50 transition-all"
                >
                    <LogOut size={18} /> Logout
                </button>
            </div>
        </div>
    );

    return (
        <div className="min-h-screen flex bg-gray-50">
            {/* Desktop Sidebar */}
            <aside className="hidden md:flex w-56 shrink-0 bg-white border-r border-gray-200 flex-col">
                <SidebarContent />
            </aside>

            {/* Mobile Sidebar Overlay */}
            {sidebarOpen && (
                <div className="md:hidden fixed inset-0 z-40 flex">
                    <div className="w-56 bg-white shadow-xl border-r border-gray-200">
                        <SidebarContent />
                    </div>
                    <div className="flex-1 bg-black/40" onClick={() => setSidebarOpen(false)} />
                </div>
            )}

            {/* Main Content */}
            <div className="flex-1 flex flex-col min-w-0">
                {/* Mobile Top Bar */}
                <div className="md:hidden bg-white border-b border-gray-200 px-4 py-3 flex items-center gap-3 shadow-sm">
                    <button onClick={() => setSidebarOpen(true)} className="p-2 rounded-lg hover:bg-gray-100">
                        <Menu size={20} />
                    </button>
                    <h1 className="font-black text-[#008080]">CBTPro Admin</h1>
                </div>

                {/* Page Content */}
                <main className="flex-1 overflow-y-auto">
                    <Outlet />
                </main>
            </div>
        </div>
    );
};

export default AdminLayout;
