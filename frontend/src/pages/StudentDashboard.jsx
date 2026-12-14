import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { LogOut, Clock, AlertCircle, ChevronRight } from 'lucide-react';
import toast from 'react-hot-toast';
import Loader from '../components/ui/Loader';
import api from '../lib/api';

const StudentDashboard = () => {
    const navigate = useNavigate();
    const [loading, setLoading] = useState(true);
    const [examData, setExamData] = useState({ active_exam_type: '', years: [] });

    const session = JSON.parse(localStorage.getItem('student_session') || 'null');
    const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);

    useEffect(() => {
        if (!session) { navigate('/'); return; }
        api.get('/exams/available').then((r) => {
            if (r.data.success) setExamData(r.data.data);
        }).catch((e) => {
            console.error(e);
            toast.error('Failed to load available exams');
        }).finally(() => setLoading(false));
    }, []);

    const handleSelectYear = (year) => {
        // Persist year selection; navigate to subject selection
        localStorage.setItem('selected_year', String(year));
        navigate('/student/subjects');
    };

    const handleLogout = () => {
        localStorage.removeItem('student_session');
        localStorage.removeItem('selected_year');
        navigate('/');
    };

    if (loading) return <Loader text="Loading Dashboard..." />;

    return (
        <div className="min-h-screen bg-gray-50 flex flex-col">
            {/* ── Header ── */}
            <nav className="bg-[#008080] text-white px-6 py-4 flex justify-between items-center shadow-lg">
                <div className="flex items-center gap-3">
                    <div className="h-10 w-10 bg-white/20 rounded-full flex items-center justify-center font-black text-lg uppercase">
                        {session?.full_name?.charAt(0)}
                    </div>
                    <div>
                        <p className="font-extrabold leading-tight">{session?.full_name}</p>
                        <p className="text-xs text-teal-200 font-medium tracking-widest uppercase">{session?.access_code}</p>
                    </div>
                </div>
                <button onClick={() => setShowLogoutConfirm(true)} className="flex items-center gap-1.5 text-teal-100 hover:text-white transition-colors text-sm font-semibold">
                    <LogOut size={16} /> Logout
                </button>
            </nav>

            <main className="flex-1 p-6 md:p-10 max-w-5xl mx-auto w-full grid md:grid-cols-3 gap-6">
                {/* ── Year Selection ── */}
                <div className="md:col-span-2">
                    <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
                        <div className="px-6 py-5 border-b border-gray-100 flex items-center justify-between">
                            <div>
                                <h2 className="text-xl font-black text-gray-900">{session?.examType} Examination</h2>
                                <p className="text-gray-500 text-sm mt-0.5">Select the year you wish to practise</p>
                            </div>
                            <span className="bg-[#008080]/10 text-[#008080] text-xs font-bold px-3 py-1 rounded-full">{session?.examType}</span>
                        </div>

                        <div className="p-6">
                            {examData.years.length === 0 ? (
                                <div className="flex items-start gap-4 p-5 bg-amber-50 border border-amber-100 rounded-xl text-amber-800">
                                    <AlertCircle size={22} className="shrink-0 mt-0.5" />
                                    <div>
                                        <p className="font-bold">No Exams Available</p>
                                        <p className="text-sm mt-1 opacity-80">No {session?.examType} exams have been uploaded yet. Please contact your administrator.</p>
                                    </div>
                                </div>
                            ) : (
                                <div className="grid sm:grid-cols-2 gap-3">
                                    {examData.years.map((year) => (
                                        <button
                                            key={year}
                                            onClick={() => handleSelectYear(year)}
                                            className="group flex items-center justify-between p-5 bg-gray-50 hover:bg-[#008080] border border-gray-200 hover:border-[#008080] rounded-xl transition-all duration-200"
                                        >
                                            <div className="text-left">
                                                <span className="block text-2xl font-black text-gray-800 group-hover:text-white">{year}</span>
                                                <span className="text-xs font-semibold text-gray-500 group-hover:text-teal-100 mt-0.5 block">Past Questions</span>
                                            </div>
                                            <ChevronRight size={20} className="text-gray-400 group-hover:text-white group-hover:translate-x-1 transition-transform" />
                                        </button>
                                    ))}
                                </div>
                            )}
                        </div>
                    </div>
                </div>

                {/* ── Info Panel ── */}
                <div className="space-y-4">
                    <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5">
                        <h3 className="font-bold text-gray-900 flex items-center gap-2 mb-4">
                            <Clock size={18} className="text-[#008080]" /> Session Info
                        </h3>
                        <dl className="space-y-3 text-sm">
                            <div className="flex justify-between items-center">
                                <dt className="text-gray-500 font-medium">Duration</dt>
                                <dd className="font-bold text-gray-800">{session?.duration} min</dd>
                            </div>
                            <div className="flex justify-between items-center border-t border-gray-50 pt-3">
                                <dt className="text-gray-500 font-medium">Attempts Left</dt>
                                <dd className={`font-extrabold px-2.5 py-0.5 rounded-lg text-xs ${session?.remainingAttempts > 0 ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'}`}>
                                    {session?.remainingAttempts} / {session?.allowedAttempts}
                                </dd>
                            </div>
                        </dl>
                    </div>

                    <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5">
                        <h3 className="font-bold text-gray-900 mb-3">Instructions</h3>
                        <ul className="space-y-2 text-sm text-gray-600">
                            {[
                                'Time cannot be paused once started.',
                                'All questions are auto-submitted on timeout.',
                                'Do not reload the page during your exam.',
                                'Select a year above to begin.',
                            ].map((tip, i) => (
                                <li key={i} className="flex gap-2.5 items-start">
                                    <span className="h-1.5 w-1.5 rounded-full bg-[#008080] mt-1.5 shrink-0"></span>
                                    {tip}
                                </li>
                            ))}
                        </ul>
                    </div>
                </div>
            </main>

            {/* Logout Confirmation Modal */}
            {showLogoutConfirm && (
                <div className="fixed inset-0 bg-gray-900/60 backdrop-blur-sm flex items-center justify-center z-50 p-4 animate-in fade-in duration-200">
                    <div className="bg-white rounded-3xl p-8 max-w-sm w-full shadow-2xl text-center">
                        <div className="h-16 w-16 bg-red-50 text-red-600 rounded-full flex items-center justify-center mx-auto mb-4">
                            <LogOut size={30} />
                        </div>
                        <h3 className="text-xl font-black text-gray-900 mb-2">Logout?</h3>
                        <p className="text-gray-500 font-medium mb-8">
                            Are you sure you want to end your session? You'll need your access code to log in again.
                        </p>
                        <div className="flex gap-3">
                            <button
                                onClick={() => setShowLogoutConfirm(false)}
                                className="flex-1 py-3 rounded-xl font-bold border border-gray-200 hover:bg-gray-50 transition-colors"
                            >
                                Cancel
                            </button>
                            <button
                                onClick={handleLogout}
                                className="flex-1 py-3 rounded-xl font-bold bg-red-500 hover:bg-red-600 text-white shadow-lg shadow-red-500/30 transition-all"
                            >
                                Yes, Logout
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default StudentDashboard;
