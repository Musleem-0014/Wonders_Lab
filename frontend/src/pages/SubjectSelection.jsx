import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CheckCircle2, Circle, Lock, ArrowLeft, ArrowRight } from 'lucide-react';
import toast from 'react-hot-toast';
import Loader from '../components/ui/Loader';
import api from '../lib/api';

const SubjectSelection = () => {
    const navigate = useNavigate();
    const session = JSON.parse(localStorage.getItem('student_session') || 'null');
    const year = localStorage.getItem('selected_year');

    const [subjects, setSubjects] = useState([]);
    const [selected, setSelected] = useState([]);   // array of subject IDs
    const [loading, setLoading] = useState(true);
    const [starting, setStarting] = useState(false);
    const [error, setError] = useState('');

    // Determine rules based on exam type
    const examType = session?.examType || 'JAMB';
    const totalNeeded = examType === 'JAMB' ? 4 : 9;
    const optionalNeeded = examType === 'JAMB' ? 2 : 7;

    useEffect(() => {
        if (!session || !year) { navigate('/student/dashboard'); return; }

        api.get('/exam/subjects', { params: { exam_type: examType, year } })
            .then((r) => {
                if (r.data.success) {
                    const data = r.data.data;
                    setSubjects(data);
                    // Pre-select all compulsory subjects
                    setSelected(data.filter((s) => s.compulsory).map((s) => s.id));
                }
            })
            .catch((e) => {
                setError(e.response?.data?.error || 'Failed to load subjects');
                toast.error(e.response?.data?.error || 'Failed to load subjects');
            })
            .finally(() => setLoading(false));
    }, []);

    const toggleSubject = (subject) => {
        if (subject.compulsory) return; // Cannot deselect compulsory
        setSelected((prev) => {
            if (prev.includes(subject.id)) {
                return prev.filter((id) => id !== subject.id);
            }
            // Count optional currently selected
            const optionalSelected = prev.filter((id) => {
                const s = subjects.find((s) => s.id === id);
                return s && !s.compulsory;
            }).length;
            if (optionalSelected >= optionalNeeded) return prev; // Cap reached
            return [...prev, subject.id];
        });
    };

    const optionalSelected = selected.filter((id) => {
        const s = subjects.find((s) => s.id === id);
        return s && !s.compulsory;
    }).length;

    const isReady = selected.length === totalNeeded;

    const handleStart = () => {
        if (!isReady) return;
        const pendingRequest = {
            student_id: session.studentId,
            year: Number(year),
            subject_ids: selected,
        };
        localStorage.setItem('pending_exam_request', JSON.stringify(pendingRequest));
        navigate('/student/exam');
    };

    if (loading) return <Loader text="Loading Subjects..." />;

    return (
        <div className="min-h-screen bg-gray-50 flex flex-col">
            {/* Header */}
            <div className="bg-white border-b border-gray-200 px-6 py-4 flex items-center justify-between shadow-sm">
                <button onClick={() => navigate('/student/dashboard')} className="flex items-center gap-1.5 text-gray-500 hover:text-gray-800 font-semibold transition-colors">
                    <ArrowLeft size={18} /> Back
                </button>
                <h1 className="font-black text-gray-900">Select Subjects</h1>
                <div className="text-sm font-bold text-[#008080]">{examType} — {year}</div>
            </div>

            <main className="flex-1 p-6 max-w-2xl mx-auto w-full">
                {/* Progress banner */}
                <div className="bg-[#008080] text-white rounded-2xl p-5 mb-6 flex justify-between items-center shadow-lg shadow-teal-500/20">
                    <div>
                        <p className="font-black text-lg">{examType} Subject Selection</p>
                        <p className="text-teal-100 text-sm mt-0.5 font-medium">
                            Pick {optionalNeeded} optional subject{optionalNeeded > 1 ? 's' : ''} · English & Mathematics are compulsory
                        </p>
                    </div>
                    <div className="text-right">
                        <span className="text-4xl font-black tabular-nums">{selected.length}</span>
                        <span className="text-teal-200 text-lg font-bold">/{totalNeeded}</span>
                    </div>
                </div>

                {error && (
                    <div className="bg-red-50 text-red-600 border border-red-100 p-4 rounded-xl text-sm font-semibold mb-4">{error}</div>
                )}

                {/* Subject Grid */}
                <div className="grid gap-3 mb-8">
                    {subjects.map((subject) => {
                        const isSelected = selected.includes(subject.id);
                        const isMaxed = !isSelected && !subject.compulsory && optionalSelected >= optionalNeeded;

                        return (
                            <button
                                key={subject.id}
                                onClick={() => toggleSubject(subject)}
                                disabled={subject.compulsory || isMaxed}
                                className={`flex items-center justify-between p-4 rounded-xl border-2 transition-all duration-150
                  ${isSelected && subject.compulsory ? 'bg-[#008080]/8 border-[#008080] cursor-not-allowed opacity-90' : ''}
                  ${isSelected && !subject.compulsory ? 'bg-[#008080]/8 border-[#008080]' : ''}
                  ${!isSelected && !isMaxed && !subject.compulsory ? 'bg-white border-gray-200 hover:border-[#008080]/40 hover:bg-gray-50' : ''}
                  ${isMaxed ? 'bg-gray-50 border-gray-100 opacity-40 cursor-not-allowed' : ''}
                `}
                            >
                                <div className="flex items-center gap-3">
                                    {isSelected
                                        ? <CheckCircle2 size={22} className="text-[#008080] shrink-0" />
                                        : <Circle size={22} className="text-gray-300 shrink-0" />
                                    }
                                    <div className="text-left">
                                        <p className={`font-bold ${isSelected ? 'text-[#008080]' : 'text-gray-800'}`}>{subject.name}</p>
                                        <p className="text-xs text-gray-400 mt-0.5 font-semibold tracking-widest">{subject.code}</p>
                                    </div>
                                </div>
                                {subject.compulsory && (
                                    <span className="flex items-center gap-1 px-2.5 py-1 bg-[#F1C40F]/20 text-[#B7950B] rounded-lg text-xs font-bold">
                                        <Lock size={11} /> Compulsory
                                    </span>
                                )}
                            </button>
                        );
                    })}
                </div>

                {/* CTA */}
                <button
                    onClick={handleStart}
                    disabled={!isReady}
                    className={`w-full py-4 rounded-2xl font-black text-lg flex items-center justify-center gap-2 transition-all duration-200
            ${isReady ? 'bg-[#008080] hover:bg-[#006666] text-white shadow-xl shadow-[#008080]/25 hover:shadow-[#008080]/40' : 'bg-gray-100 text-gray-400 cursor-not-allowed'}`}
                >
                    <><ArrowRight size={20} /> Continue to Exam</>
                </button>

                {!isReady && (
                    <p className="text-center text-sm text-gray-400 font-semibold mt-3">
                        Select {totalNeeded - selected.length} more subject{totalNeeded - selected.length !== 1 ? 's' : ''} to continue
                    </p>
                )}
            </main>
        </div>
    );
};

export default SubjectSelection;
