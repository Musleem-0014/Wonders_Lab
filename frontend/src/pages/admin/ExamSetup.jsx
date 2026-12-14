import React, { useEffect, useState } from 'react';
import { PlusCircle, Link as LinkIcon, BookOpen, GraduationCap } from 'lucide-react';
import toast from 'react-hot-toast';
import Loader from '../../components/ui/Loader';
import api from '../../lib/api';

const ExamSetup = () => {
    const [exams, setExams] = useState([]);
    const [subjects, setSubjects] = useState([]);
    const [loading, setLoading] = useState(true);

    const [examForm, setExamForm] = useState({ exam_type: 'JAMB', year: new Date().getFullYear() });
    const [subForm, setSubForm] = useState({ name: '', code: '' });
    const [linkForm, setLinkForm] = useState({ exam_id: '', subject_id: '' });

    const fetchData = async () => {
        setLoading(true);
        try {
            const [er, sr] = await Promise.all([api.get('/exams'), api.get('/exams/subjects')]);
            if (er.data.success) setExams(er.data.data);
            if (sr.data.success) setSubjects(sr.data.data);
        } catch (e) { console.error(e); }
        setLoading(false);
    };

    useEffect(() => { fetchData(); }, []);

    const handleCreateExam = async (e) => {
        e.preventDefault();
        try {
            const r = await api.post('/exams', examForm);
            if (r.data.success) {
                setExams(prev => [...prev, { ...r.data.data, subject_count: 0 }]);
                toast.success(`${examForm.exam_type} ${examForm.year} created!`);
            }
        } catch (err) {
            toast.error(err.response?.data?.error || 'Failed to create exam');
        }
    };

    const handleCreateSubject = async (e) => {
        e.preventDefault();
        try {
            const r = await api.post('/exams/subjects', subForm);
            if (r.data.success) {
                setSubjects(prev => [...prev, r.data.data]);
                setSubForm({ name: '', code: '' });
                toast.success(`Subject "${r.data.data.name}" created!`);
            }
        } catch (err) {
            toast.error(err.response?.data?.error || 'Failed to create subject');
        }
    };

    const handleLinkSubject = async (e) => {
        e.preventDefault();
        if (!linkForm.exam_id || !linkForm.subject_id) return;
        try {
            await api.post(`/exams/${linkForm.exam_id}/subjects`, { subject_id: Number(linkForm.subject_id) });
            fetchData();
            toast.success('Subject linked successfully!');
        } catch (err) {
            toast.error(err.response?.data?.error || 'Failed to link subject');
        }
    };

    const EXAM_TYPES = ['JAMB', 'WAEC', 'NECO'];

    return (
        <div className="p-6 md:p-8 max-w-5xl">

            <div className="mb-6">
                <h2 className="text-2xl font-black text-gray-900">Exam Setup</h2>
                <p className="text-gray-500 text-sm mt-1">Create exam bundles, define subjects, and link them together.</p>
            </div>

            <div className="grid md:grid-cols-2 gap-6 mb-8">
                {/* Create Exam */}
                <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6">
                    <h3 className="font-bold text-gray-900 flex items-center gap-2 mb-4">
                        <GraduationCap size={18} className="text-[#008080]" /> Create Exam Bundle
                    </h3>
                    <form onSubmit={handleCreateExam} className="space-y-3">
                        <div>
                            <label className="block text-xs font-bold text-gray-500 mb-1.5 uppercase tracking-wide">Exam Type</label>
                            <select value={examForm.exam_type} onChange={e => setExamForm(p => ({ ...p, exam_type: e.target.value }))}
                                className="w-full p-3 bg-gray-50 border border-gray-200 rounded-xl text-sm font-semibold outline-none focus:ring-2 focus:ring-[#008080] cursor-pointer">
                                {EXAM_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
                            </select>
                        </div>
                        <div>
                            <label className="block text-xs font-bold text-gray-500 mb-1.5 uppercase tracking-wide">Year</label>
                            <input type="number" min="1990" max="2100" value={examForm.year}
                                onChange={e => setExamForm(p => ({ ...p, year: Number(e.target.value) }))}
                                className="w-full p-3 bg-gray-50 border border-gray-200 rounded-xl text-sm font-semibold outline-none focus:ring-2 focus:ring-[#008080]" />
                        </div>
                        <button type="submit"
                            className="w-full py-3 bg-[#008080] text-white rounded-xl font-bold text-sm hover:bg-[#006666] transition-colors flex items-center justify-center gap-2">
                            <PlusCircle size={16} /> Create Exam
                        </button>
                    </form>
                </div>

                {/* Create Subject */}
                <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6">
                    <h3 className="font-bold text-gray-900 flex items-center gap-2 mb-4">
                        <BookOpen size={18} className="text-[#008080]" /> Create Subject
                    </h3>
                    <form onSubmit={handleCreateSubject} className="space-y-3">
                        <div>
                            <label className="block text-xs font-bold text-gray-500 mb-1.5 uppercase tracking-wide">Subject Name</label>
                            <input type="text" placeholder="e.g. Biology" value={subForm.name}
                                onChange={e => setSubForm(p => ({ ...p, name: e.target.value }))}
                                className="w-full p-3 bg-gray-50 border border-gray-200 rounded-xl text-sm font-semibold outline-none focus:ring-2 focus:ring-[#008080]" />
                        </div>
                        <div>
                            <label className="block text-xs font-bold text-gray-500 mb-1.5 uppercase tracking-wide">Subject Code</label>
                            <input type="text" placeholder="e.g. BIO" value={subForm.code}
                                onChange={e => setSubForm(p => ({ ...p, code: e.target.value.toUpperCase() }))}
                                maxLength={8}
                                className="w-full p-3 bg-gray-50 border border-gray-200 rounded-xl text-sm font-mono font-bold uppercase outline-none focus:ring-2 focus:ring-[#008080]" />
                        </div>
                        <button type="submit" disabled={!subForm.name || !subForm.code}
                            className="w-full py-3 bg-[#008080] text-white rounded-xl font-bold text-sm hover:bg-[#006666] transition-colors disabled:opacity-50 flex items-center justify-center gap-2">
                            <PlusCircle size={16} /> Create Subject
                        </button>
                    </form>
                </div>
            </div>

            {/* Link Subject to Exam */}
            <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6 mb-8">
                <h3 className="font-bold text-gray-900 flex items-center gap-2 mb-4">
                    <LinkIcon size={18} className="text-[#008080]" /> Link Subject → Exam
                </h3>
                <form onSubmit={handleLinkSubject} className="flex flex-col sm:flex-row gap-3">
                    <select value={linkForm.exam_id} onChange={e => setLinkForm(p => ({ ...p, exam_id: e.target.value }))}
                        className="flex-1 p-3 bg-gray-50 border border-gray-200 rounded-xl text-sm font-semibold outline-none focus:ring-2 focus:ring-[#008080] cursor-pointer">
                        <option value="">Select exam...</option>
                        {exams.map(e => (
                            <option key={e.id} value={e.id}>{e.exam_type} {e.year}</option>
                        ))}
                    </select>

                    <select value={linkForm.subject_id} onChange={e => setLinkForm(p => ({ ...p, subject_id: e.target.value }))}
                        className="flex-1 p-3 bg-gray-50 border border-gray-200 rounded-xl text-sm font-semibold outline-none focus:ring-2 focus:ring-[#008080] cursor-pointer">
                        <option value="">Select subject...</option>
                        {subjects.map(s => (
                            <option key={s.id} value={s.id}>{s.name} ({s.code})</option>
                        ))}
                    </select>

                    <button type="submit" disabled={!linkForm.exam_id || !linkForm.subject_id}
                        className="px-5 py-3 bg-[#008080] text-white rounded-xl font-bold text-sm hover:bg-[#006666] transition-colors disabled:opacity-50 shrink-0">
                        Link
                    </button>
                </form>
            </div>

            {/* Exam/Subject Grid */}
            {loading ? (
                <Loader text="Loading Setup Ecosystem..." />
            ) : (
                <div className="grid md:grid-cols-2 gap-6">
                    {/* Exams List */}
                    <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
                        <div className="px-5 py-4 border-b border-gray-100 bg-gray-50/50">
                            <h4 className="font-black text-gray-800 text-sm">All Exam Bundles ({exams.length})</h4>
                        </div>
                        <div className="divide-y divide-gray-50 max-h-72 overflow-y-auto">
                            {exams.length === 0
                                ? <p className="p-5 text-gray-400 text-sm font-semibold text-center">No exams created yet</p>
                                : exams.map(e => (
                                    <div key={e.id} className="px-5 py-3 flex justify-between items-center">
                                        <div>
                                            <span className="font-bold text-gray-800">{e.exam_type} {e.year}</span>
                                        </div>
                                        <span className="text-xs font-bold text-[#008080] bg-[#008080]/10 px-2.5 py-1 rounded-lg">
                                            {e.subject_count} subject{e.subject_count !== 1 ? 's' : ''}
                                        </span>
                                    </div>
                                ))
                            }
                        </div>
                    </div>

                    {/* Subjects List */}
                    <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
                        <div className="px-5 py-4 border-b border-gray-100 bg-gray-50/50">
                            <h4 className="font-black text-gray-800 text-sm">All Subjects ({subjects.length})</h4>
                        </div>
                        <div className="divide-y divide-gray-50 max-h-72 overflow-y-auto">
                            {subjects.length === 0
                                ? <p className="p-5 text-gray-400 text-sm font-semibold text-center">No subjects created yet</p>
                                : subjects.map(s => (
                                    <div key={s.id} className="px-5 py-3 flex justify-between items-center">
                                        <span className="font-semibold text-gray-800">{s.name}</span>
                                        <code className="text-xs font-mono text-gray-500 bg-gray-100 px-2 py-0.5 rounded-lg">{s.code}</code>
                                    </div>
                                ))
                            }
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default ExamSetup;
