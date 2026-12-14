import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { LogIn, ArrowRight } from 'lucide-react'; // Changed KeyRound to LogIn, kept ArrowRight for now based on diff
import toast from 'react-hot-toast';
import api from '../lib/api';

const StudentLogin = () => {
    const [accessCode, setAccessCode] = useState('');
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);
    const navigate = useNavigate();

    const handleLogin = async (e) => {
        e.preventDefault();
        if (!accessCode.trim()) {
            toast.error('Please enter your access code.');
            return setError('Please enter your access code.');
        }

        setError('');
        setLoading(true);

        try {
            const response = await api.post('/students/login', { access_code: accessCode });

            if (response.data.success) {
                const studentData = response.data.data;
                localStorage.setItem('student_session', JSON.stringify({
                    ...studentData,
                    login_time: new Date().toISOString()
                }));

                // Check if student has an active exam attempt already
                try {
                    const resumeRes = await api.post('/exam/start', {
                        student_id: studentData.studentId,
                        year: 0,
                        subject_ids: [-1] // Dummy invalid IDs enforce 'resume or throw' logic natively
                    });

                    if (resumeRes.data.success && resumeRes.data.data) {
                        localStorage.setItem('active_attempt', JSON.stringify(resumeRes.data.data));
                        // DO NOT CLEAR `student_answers` or `exam_end_time` so it restores accurately!
                        toast.success(`Welcome back, ${studentData.full_name}! Returning to ongoing exam.`);
                        navigate('/student/exam');
                        return;
                    }
                } catch (resumeErr) {
                    // No active attempt to restore (gracefully failed our dummy payload query)
                }

                toast.success(`Welcome back, ${studentData.full_name}!`);
                navigate('/student/dashboard');
            }
        } catch (err) {
            toast.error(err.response?.data?.error || 'Failed to login');
            setError(err.response?.data?.error || 'An unexpected error occurred. Please try again.');
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="min-h-screen flex items-center justify-center p-4 bg-gray-50">
            <div className="max-w-md w-full bg-white rounded-3xl shadow-xl overflow-hidden border border-gray-100">

                {/* Header */}
                <div className="bg-linear-to-r from-[#008080] to-[#006666] p-8 text-center text-white relative">
                    <h1 className="text-4xl font-black tracking-tight">CBT<span className="text-white">Pro</span></h1>
                    <p className="text-sm font-medium uppercase tracking-widest mt-1">Candidate Gateway</p>
                </div>

                <div className="p-8 md:p-10 flex flex-col items-center">
                    {error && (
                        <div className="w-full bg-red-50 text-red-600 p-4 rounded-xl text-sm mb-6 font-semibold border border-red-100 flex justify-center text-center">
                            {error}
                        </div>
                    )}

                    <form onSubmit={handleLogin} className="w-full space-y-6">
                        <div>
                            <label className="block text-sm font-bold text-gray-700 mb-2">Unique Access Code</label>
                            <div className="relative group">
                                <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none text-gray-400 group-focus-within:text-[#008080] transition-colors">
                                    <LogIn size={20} />
                                </div>
                                <input
                                    type="text"
                                    autoFocus
                                    className="w-full pl-12 pr-4 py-4 bg-gray-50 border-2 border-gray-200 rounded-2xl focus:bg-white focus:outline-none focus:border-[#008080] text-lg font-bold tracking-widest uppercase transition-all placeholder:font-medium placeholder:text-gray-300"
                                    placeholder="Ex. JAMB-2023-XYZ"
                                    value={accessCode}
                                    onChange={(e) => setAccessCode(e.target.value.toUpperCase())}
                                />
                            </div>
                        </div>

                        <button
                            type="submit"
                            disabled={loading || !accessCode}
                            className="w-full py-3.5 bg-[#008080] text-white rounded-xl font-bold flex items-center justify-center gap-2 hover:bg-[#006666] transition-all disabled:opacity-50 disabled:cursor-not-allowed shadow-md shadow-[#008080]/30"
                        >
                            {loading ? (
                                <><div className="h-5 w-5 border-2 border-white/30 border-t-white rounded-full animate-spin" /> Verifying...</>
                            ) : (
                                <><LogIn size={20} /> Access Portal</>
                            )}
                        </button>
                    </form>

                    <div className="mt-8 text-xs font-semibold text-gray-400">
                        Powered by CBTPro Offline Engine
                    </div>
                </div>
            </div>
        </div>
    );
};

export default StudentLogin;
