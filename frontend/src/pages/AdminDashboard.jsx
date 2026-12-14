import React, { useEffect, useState } from 'react';
import { Save, Users, BookOpen, GraduationCap } from 'lucide-react';
import api from '../lib/api';

const AdminDashboard = () => {
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [message, setMessage] = useState({ text: '', type: '' });
    const [stats, setStats] = useState({ total_questions: 0, total_exams: 0, total_subjects: 0 });
    const [settings, setSettings] = useState({
        active_exam_type: 'JAMB',
        exam_duration_min: 120,
        show_results: 0,
        max_attempts: 1
    });

    useEffect(() => {
        Promise.all([
            api.get('/admin/settings'),
            api.get('/questions/stats'),
        ]).then(([settingsRes, statsRes]) => {
            if (settingsRes.data.success) setSettings(settingsRes.data.data);
            if (statsRes.data.success) setStats(statsRes.data.data);
        }).catch(console.error).finally(() => setLoading(false));
    }, []);

    const handleSave = async (e) => {
        e.preventDefault();
        setSaving(true);
        setMessage({ text: '', type: '' });
        try {
            const r = await api.put('/admin/settings', settings);
            if (r.data.success) {
                setSettings(r.data.data);
                setMessage({ text: 'Settings saved successfully!', type: 'success' });
                setTimeout(() => setMessage({ text: '', type: '' }), 3000);
            }
        } catch {
            setMessage({ text: 'Failed to save settings.', type: 'error' });
        } finally {
            setSaving(false);
        }
    };

    const handleChange = (e) => {
        const { name, value, type, checked } = e.target;
        setSettings((prev) => ({ ...prev, [name]: type === 'checkbox' ? (checked ? 1 : 0) : value }));
    };

    if (loading) return (
        <div className="flex items-center justify-center h-64">
            <div className="animate-spin h-8 w-8 rounded-full border-4 border-[#008080] border-t-transparent" />
        </div>
    );

    const statCards = [
        { label: 'Total Questions', value: stats.total_questions, icon: BookOpen, color: 'bg-blue-100 text-blue-700' },
        { label: 'Exam Bundles', value: stats.total_exams, icon: GraduationCap, color: 'bg-green-100 text-green-700' },
        { label: 'Subjects', value: stats.total_subjects, icon: Users, color: 'bg-purple-100 text-purple-700' },
    ];

    return (
        <div className="p-6 md:p-8 max-w-4xl mx-auto">
            <div className="mb-8">
                <h2 className="text-2xl font-black text-gray-900">Overview</h2>
                <p className="text-gray-500 text-sm mt-1">Global exam configuration and statistics</p>
            </div>

            {/* Stats Cards */}
            <div className="grid grid-cols-3 gap-4 mb-8">
                {statCards.map(({ label, value, icon: Icon, color }) => (
                    <div key={label} className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5">
                        <div className={`h-10 w-10 rounded-xl flex items-center justify-center ${color} mb-3`}>
                            <Icon size={20} />
                        </div>
                        <p className="text-2xl font-black text-gray-900">{value.toLocaleString()}</p>
                        <p className="text-xs font-semibold text-gray-500 mt-0.5">{label}</p>
                    </div>
                ))}
            </div>

            {/* Settings Form */}
            {message.text && (
                <div className={`p-4 rounded-xl mb-6 font-semibold text-sm border ${message.type === 'success' ? 'bg-green-50 text-green-700 border-green-200' : 'bg-red-50 text-red-600 border-red-200'}`}>
                    {message.text}
                </div>
            )}

            <div className="bg-white rounded-2xl border border-gray-100 shadow-sm">
                <div className="px-6 py-5 border-b border-gray-100">
                    <h3 className="font-black text-gray-900">System Settings</h3>
                    <p className="text-gray-500 text-sm mt-0.5">Changes here affect all active students.</p>
                </div>

                <form onSubmit={handleSave} className="p-6 space-y-6">
                    <div className="grid md:grid-cols-2 gap-6">
                        <div>
                            <label className="block text-sm font-bold text-gray-700 mb-2">Active Exam Type</label>
                            <select name="active_exam_type" value={settings.active_exam_type} onChange={handleChange}
                                className="w-full p-3 bg-gray-50 border border-gray-300 rounded-xl outline-none focus:ring-2 focus:ring-[#008080] cursor-pointer">
                                {['JAMB', 'WAEC', 'NECO'].map(t => <option key={t} value={t}>{t}</option>)}
                            </select>
                        </div>

                        <div>
                            <label className="block text-sm font-bold text-gray-700 mb-2">Exam Duration (minutes)</label>
                            <input type="number" name="exam_duration_min" min="1" value={settings.exam_duration_min} onChange={handleChange}
                                className="w-full p-3 bg-gray-50 border border-gray-300 rounded-xl outline-none focus:ring-2 focus:ring-[#008080]" />
                        </div>

                        <div>
                            <label className="block text-sm font-bold text-gray-700 mb-2">Max Attempts</label>
                            <input type="number" name="max_attempts" min="1" max="10" value={settings.max_attempts} onChange={handleChange}
                                className="w-full p-3 bg-gray-50 border border-gray-300 rounded-xl outline-none focus:ring-2 focus:ring-[#008080]" />
                        </div>

                        <div className="flex items-center">
                            <label className="flex items-center gap-3 cursor-pointer pt-6">
                                <div className="relative">
                                    <input type="checkbox" name="show_results" checked={settings.show_results === 1} onChange={handleChange} className="peer sr-only" />
                                    <div className="w-11 h-6 bg-gray-200 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-[#008080]"></div>
                                </div>
                                <div>
                                    <p className="font-bold text-gray-800 text-sm">Show Results Immediately</p>
                                    <p className="text-xs text-gray-400 mt-0.5">Students see scores after submission</p>
                                </div>
                            </label>
                        </div>
                    </div>

                    <div className="flex justify-end pt-4 border-t border-gray-100">
                        <button type="submit" disabled={saving}
                            className="flex items-center gap-2 px-6 py-3 bg-[#008080] hover:bg-[#006666] text-white rounded-xl font-bold transition-colors shadow-md shadow-[#008080]/20">
                            <Save size={18} />
                            {saving ? 'Saving...' : 'Save Settings'}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
};

export default AdminDashboard;
