import React, { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { CheckCircle2, XCircle, MinusCircle, RotateCcw, Home } from 'lucide-react';

const ResultPage = () => {
    const navigate = useNavigate();
    const result = useMemo(() => {
        const raw = localStorage.getItem('exam_result');
        return raw ? JSON.parse(raw) : null;
    }, []);

    const handleFinish = () => {
        localStorage.removeItem('exam_result');
        localStorage.removeItem('student_session');
        navigate('/');
    };

    const handleReturnDashboard = () => {
        localStorage.removeItem('exam_result');
        navigate('/student/dashboard');
    };

    if (!result) {
        navigate('/student/dashboard');
        return null;
    }

    // ── Result Hidden ────────────────────────────────────────────────────────────
    if (!result.show_results) {
        return (
            <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
                <div className="bg-white rounded-3xl shadow-xl border border-gray-100 p-10 max-w-md w-full text-center">
                    <div className="h-20 w-20 bg-[#008080]/10 rounded-full flex items-center justify-center mx-auto mb-6">
                        <CheckCircle2 size={40} className="text-[#008080]" />
                    </div>
                    <h1 className="text-2xl font-black text-gray-900 mb-3">Exam Submitted!</h1>
                    <p className="text-gray-500 font-medium leading-relaxed">{result.message}</p>
                    <button
                        onClick={handleFinish}
                        className="mt-8 w-full py-3.5 bg-[#008080] hover:bg-[#006666] text-white rounded-2xl font-bold transition-colors shadow-lg shadow-[#008080]/20"
                    >
                        Exit Session
                    </button>
                </div>
            </div>
        );
    }

    // ── Result Visible ───────────────────────────────────────────────────────────
    const percentage = result.percentage || 0;
    const gradeColor = percentage >= 70 ? 'text-green-600'
        : percentage >= 50 ? 'text-yellow-600'
            : 'text-red-600';
    const gradeBg = percentage >= 70 ? 'bg-green-500'
        : percentage >= 50 ? 'bg-yellow-500'
            : 'bg-red-500';

    // Group breakdown by subject
    const bySubject = {};
    (result.breakdown || []).forEach((item) => {
        if (!bySubject[item.subject_name]) bySubject[item.subject_name] = [];
        bySubject[item.subject_name].push(item);
    });

    return (
        <div className="min-h-screen bg-gray-50">
            {/* ── Score Banner ── */}
            <div className="bg-[#008080] text-white py-12 px-6 text-center relative overflow-hidden">
                <div className="absolute inset-0 opacity-10" style={{ backgroundImage: 'radial-gradient(circle, white 1px, transparent 1px)', backgroundSize: '18px 18px' }}></div>
                <h1 className="text-lg font-bold text-teal-100 tracking-widest uppercase relative z-10">Your Result</h1>
                <div className={`text-8xl font-black mt-4 mb-2 relative z-10 ${percentage >= 70 ? 'text-[#F1C40F]' : percentage >= 50 ? 'text-white' : 'text-red-300'}`}>
                    {percentage.toFixed(1)}<span className="text-3xl">%</span>
                </div>
                <p className="text-teal-100 font-semibold relative z-10">
                    {result.correct} correct out of {result.total} questions
                </p>

                {/* Progress Bar */}
                <div className="max-w-sm mx-auto mt-6 bg-white/20 rounded-full h-3 relative z-10">
                    <div
                        className={`h-3 rounded-full transition-all ${gradeBg}`}
                        style={{ width: `${percentage}%` }}
                    ></div>
                </div>
            </div>

            {/* ── Action Buttons ── */}
            <div className="max-w-3xl mx-auto px-4 py-6 flex gap-3">
                <button onClick={handleReturnDashboard} className="flex-1 py-3 bg-white border border-gray-200 hover:border-gray-300 rounded-xl font-bold text-gray-700 flex items-center justify-center gap-2 transition-colors">
                    <Home size={18} /> Dashboard
                </button>
                <button onClick={handleFinish} className="flex-1 py-3 bg-[#008080] hover:bg-[#006666] text-white rounded-xl font-bold flex items-center justify-center gap-2 transition-colors shadow-md shadow-[#008080]/20">
                    <RotateCcw size={18} /> Finish Session
                </button>
            </div>

            {/* ── Per-Subject Breakdown ── */}
            <div className="max-w-3xl mx-auto px-4 pb-12 space-y-6">
                {Object.entries(bySubject).map(([subjectName, items]) => {
                    const subCorrect = items.filter((i) => i.is_correct === 1).length;
                    const subPct = Math.round((subCorrect / items.length) * 100);

                    return (
                        <div key={subjectName} className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
                            {/* Subject header */}
                            <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between bg-gray-50/50">
                                <h3 className="font-black text-gray-900">{subjectName}</h3>
                                <span className={`text-sm font-bold px-3 py-1 rounded-lg ${subPct >= 70 ? 'bg-green-100 text-green-700' : subPct >= 50 ? 'bg-yellow-100 text-yellow-700' : 'bg-red-100 text-red-700'}`}>
                                    {subCorrect}/{items.length} — {subPct}%
                                </span>
                            </div>

                            {/* Per-question list */}
                            <div className="divide-y divide-gray-50">
                                {items.map((item, qi) => (
                                    <div key={item.question_id} className="p-5">
                                        <div className="flex gap-3 items-start mb-3">
                                            <div className="shrink-0 mt-0.5">
                                                {item.chosen_option === null
                                                    ? <MinusCircle size={20} className="text-gray-400" />
                                                    : item.is_correct === 1
                                                        ? <CheckCircle2 size={20} className="text-green-500" />
                                                        : <XCircle size={20} className="text-red-500" />
                                                }
                                            </div>
                                            <p className="text-gray-800 font-semibold text-sm leading-relaxed">
                                                <span className="text-gray-400 font-bold mr-1.5">{qi + 1}.</span>
                                                {item.question_text}
                                            </p>
                                        </div>

                                        {/* Answer chips */}
                                        <div className="ml-8 flex flex-wrap gap-2 text-xs font-bold">
                                            <span className={`px-2.5 py-1 rounded-lg border ${item.is_correct === 1 ? 'bg-green-50 text-green-700 border-green-200' : 'bg-red-50 text-red-700 border-red-200'}`}>
                                                Your answer: <span className="font-black">{item.chosen_option || '—'}</span>
                                            </span>
                                            {item.is_correct !== 1 && (
                                                <span className="px-2.5 py-1 rounded-lg border bg-green-50 text-green-700 border-green-200">
                                                    Correct: <span className="font-black">{item.correct_option}</span>
                                                </span>
                                            )}
                                        </div>

                                        {/* Explanation */}
                                        {item.explanation && (
                                            <p className="ml-8 mt-3 text-xs font-medium text-gray-500 bg-blue-50 border border-blue-100 p-3 rounded-xl leading-relaxed">
                                                💡 {item.explanation}
                                            </p>
                                        )}
                                    </div>
                                ))}
                            </div>
                        </div>
                    );
                })}
            </div>
        </div>
    );
};

export default ResultPage;
