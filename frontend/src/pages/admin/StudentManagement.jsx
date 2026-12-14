import React, { useEffect, useState } from 'react';
import { UserPlus, Trash2, RefreshCw, Copy, Search, Check } from 'lucide-react';
import toast from 'react-hot-toast';
import Loader from '../../components/ui/Loader';
import api from '../../lib/api';

const StudentManagement = () => {
    const [students, setStudents] = useState([]);
    const [loading, setLoading] = useState(true);
    const [search, setSearch] = useState('');
    const [form, setForm] = useState({ full_name: '', email: '', phone: '' });
    const [creating, setCreating] = useState(false);
    const [copiedId, setCopiedId] = useState(null);

    const fetchStudents = () => {
        setLoading(true);
        api.get('/students').then(r => {
            if (r.data.success) setStudents(r.data.data);
        }).catch(console.error).finally(() => setLoading(false));
    };

    useEffect(() => { fetchStudents(); }, []);

    const handleCreate = async (e) => {
        e.preventDefault();
        if (!form.full_name.trim()) return;
        setCreating(true);
        try {
            const r = await api.post('/students', form);
            if (r.data.success) {
                setStudents(prev => [r.data.data, ...prev]);
                setForm({ full_name: '', email: '', phone: '' });
                toast.success(`Student created! Code: ${r.data.data.access_code}`);
            }
        } catch (err) {
            toast.error(err.response?.data?.error || 'Failed to create student');
        } finally {
            setCreating(false);
        }
    };

    const handleDelete = async (id, name) => {
        if (!window.confirm(`Delete student "${name}"? This cannot be undone.`)) return;
        try {
            await api.delete(`/students/${id}`);
            setStudents(prev => prev.filter(s => s.id !== id));
            toast.success('Student deleted');
        } catch (err) {
            toast.error(err.response?.data?.error || 'Failed to delete');
        }
    };

    const handleResetAttempts = async (id, name) => {
        if (!window.confirm(`Reset all attempts for "${name}"?`)) return;
        try {
            await api.post(`/students/${id}/reset-attempts`);
            fetchStudents();
            toast.success(`Attempts reset for ${name}`);
        } catch (err) {
            toast.error(err.response?.data?.error || 'Failed to reset');
        }
    };

    const copyCode = (code, id) => {
        navigator.clipboard.writeText(code).then(() => {
            setCopiedId(id);
            setTimeout(() => setCopiedId(null), 2000);
        });
    };

    const filtered = students.filter(s =>
        s.full_name.toLowerCase().includes(search.toLowerCase()) ||
        s.access_code.toLowerCase().includes(search.toLowerCase())
    );

    return (
        <div className="p-6 md:p-8">

            <div className="mb-6">
                <h2 className="text-2xl font-black text-gray-900">Student Management</h2>
                <p className="text-gray-500 text-sm mt-1">{students.length} registered student{students.length !== 1 ? 's' : ''}</p>
            </div>

            {/* Create Form */}
            <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6 mb-6">
                <h3 className="font-bold text-gray-900 mb-4 flex items-center gap-2">
                    <UserPlus size={18} className="text-[#008080]" /> Add New Student
                </h3>
                <form onSubmit={handleCreate} className="flex flex-col sm:flex-row gap-3">
                    <input
                        type="text"
                        placeholder="Full Name *"
                        value={form.full_name}
                        onChange={e => setForm(p => ({ ...p, full_name: e.target.value }))}
                        className="flex-1 px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm font-semibold outline-none focus:ring-2 focus:ring-[#008080] focus:border-transparent"
                    />
                    <input
                        type="email"
                        placeholder="Email (optional)"
                        value={form.email}
                        onChange={e => setForm(p => ({ ...p, email: e.target.value }))}
                        className="flex-1 px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm font-semibold outline-none focus:ring-2 focus:ring-[#008080] focus:border-transparent"
                    />
                    <input
                        type="tel"
                        placeholder="Phone (optional)"
                        value={form.phone}
                        onChange={e => setForm(p => ({ ...p, phone: e.target.value }))}
                        className="flex-1 px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm font-semibold outline-none focus:ring-2 focus:ring-[#008080] focus:border-transparent"
                    />
                    <button type="submit" disabled={creating || !form.full_name.trim()}
                        className="px-6 py-2.5 bg-[#008080] hover:bg-[#006666] text-white rounded-xl font-bold text-sm transition-colors disabled:opacity-50 disabled:cursor-not-allowed shrink-0 flex items-center justify-center min-w-[100px]">
                        {creating ? <div className="h-4 w-4 border-2 border-white/30 border-t-white rounded-full animate-spin" /> : 'Create'}
                    </button>
                </form>
            </div>

            {/* Search */}
            <div className="relative mb-4">
                <Search size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" />
                <input
                    type="text"
                    placeholder="Search by name or access code..."
                    value={search}
                    onChange={e => setSearch(e.target.value)}
                    className="w-full pl-10 pr-4 py-3 bg-white border border-gray-200 rounded-xl text-sm font-semibold outline-none focus:ring-2 focus:ring-[#008080]"
                />
            </div>

            {/* Table */}
            <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
                {loading ? (
                    <Loader text="Loading students..." />
                ) : filtered.length === 0 ? (
                    <div className="flex items-center justify-center h-32 text-gray-400 font-semibold">
                        {search ? 'No students match your search.' : 'No students yet. Add your first student above.'}
                    </div>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full text-sm">
                            <thead>
                                <tr className="bg-gray-50 border-b border-gray-100">
                                    <th className="text-left px-5 py-3 font-black text-gray-500 text-xs uppercase tracking-widest">Name</th>
                                    <th className="text-left px-5 py-3 font-black text-gray-500 text-xs uppercase tracking-widest">Access Code</th>
                                    <th className="text-left px-5 py-3 font-black text-gray-500 text-xs uppercase tracking-widest hidden md:table-cell">Attempts</th>
                                    <th className="text-left px-5 py-3 font-black text-gray-500 text-xs uppercase tracking-widest hidden md:table-cell">Status</th>
                                    <th className="px-5 py-3"></th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-50">
                                {filtered.map(s => (
                                    <tr key={s.id} className="hover:bg-gray-50/50 transition-colors">
                                        <td className="px-5 py-4 font-semibold text-gray-800">{s.full_name}</td>
                                        <td className="px-5 py-4">
                                            <div className="flex items-center gap-2">
                                                <code className="font-mono text-[#008080] font-bold bg-[#008080]/8 px-2.5 py-1 rounded-lg text-xs tracking-widest">
                                                    {s.access_code}
                                                </code>
                                                <button onClick={() => copyCode(s.access_code, s.id)}
                                                    className="text-gray-400 hover:text-[#008080] transition-colors">
                                                    {copiedId === s.id ? <Check size={14} className="text-green-500" /> : <Copy size={14} />}
                                                </button>
                                            </div>
                                        </td>
                                        <td className="px-5 py-4 hidden md:table-cell text-gray-500 font-semibold">{s.attempt_count ?? 0}</td>
                                        <td className="px-5 py-4 hidden md:table-cell">
                                            <span className={`text-xs font-bold px-2.5 py-1 rounded-lg ${s.is_active ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-500'}`}>
                                                {s.is_active ? 'Active' : 'Disabled'}
                                            </span>
                                        </td>
                                        <td className="px-5 py-4">
                                            <div className="flex items-center gap-2 justify-end">
                                                <button onClick={() => handleResetAttempts(s.id, s.full_name)}
                                                    title="Reset Attempts"
                                                    className="p-2 text-amber-500 hover:bg-amber-50 rounded-lg transition-colors">
                                                    <RefreshCw size={15} />
                                                </button>
                                                <button onClick={() => handleDelete(s.id, s.full_name)}
                                                    title="Delete Student"
                                                    className="p-2 text-red-400 hover:bg-red-50 rounded-lg transition-colors">
                                                    <Trash2 size={15} />
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>
        </div>
    );
};

export default StudentManagement;
