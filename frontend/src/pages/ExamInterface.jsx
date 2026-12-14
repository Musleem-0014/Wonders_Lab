import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { Clock, ChevronLeft, ChevronRight, Send, AlertTriangle, Maximize, ZoomIn, X } from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../lib/api';

import SubjectTabs from '../components/SubjectTabs';
import SubjectProgress from '../components/SubjectProgress';
import ExamSidebar from '../components/ExamSidebar';
import Calculator from '../components/ui/Calculator';
import MathRenderer from '../components/MathRenderer';

// Base URL for served static files (question images)
const SERVER_BASE = `http://${window.location.hostname}:5000`;

// ─── Helpers ──────────────────────────────────────────────────────────────────
const OPTION_LABELS = ['A', 'B', 'C', 'D'];
const OPTION_KEYS = ['option_a', 'option_b', 'option_c', 'option_d'];

function padTwo(n) { return String(n).padStart(2, '0'); }

function processAttemptQuestions(grouped) {
    const subjectMap = new Map();
    const flat = [];

    if (Array.isArray(grouped)) {
        // Rebuild structure where categories and groups are UNDER subjects
        for (const cat of grouped) {
            for (const grp of cat.groups) {
                grp.questions.forEach((q) => {
                    const subjectName = q.subject_name || 'General';
                    if (!subjectMap.has(subjectName)) {
                        subjectMap.set(subjectName, { name: subjectName, questions: [] });
                    }

                    const qMod = {
                        ...q,
                        category: cat.category || 'General Questions',
                        passage_text: grp.passage_text,
                        showPassage: !!grp.passage_text
                    };

                    subjectMap.get(subjectName).questions.push(qMod);
                    flat.push(qMod);
                });
            }
        }
    } else {
        // Fallback or old format support
        for (const subjectId of Object.keys(grouped)) {
            const { subject_name, questions: subjQuestions } = grouped[subjectId];
            const name = subject_name || 'General';
            if (!subjectMap.has(name)) {
                subjectMap.set(name, { name, questions: [] });
            }

            for (const q of subjQuestions) {
                const qMod = {
                    ...q,
                    subject_id: Number(subjectId),
                    category: q.category || q.category_name || 'General Questions',
                    showPassage: !!q.passage_text
                };
                subjectMap.get(name).questions.push(qMod);
                flat.push(qMod);
            }
        }
    }

    const subjects = Array.from(subjectMap.values());

    return { flat, subjects };
}

// ─── Component ────────────────────────────────────────────────────────────────
const ExamInterface = () => {
    const navigate = useNavigate();

    // Load session / attempt data
    const sessionRaw = localStorage.getItem('student_session');
    const studentSession = sessionRaw ? JSON.parse(sessionRaw) : null;
    const attemptRaw = localStorage.getItem('active_attempt');
    const initialAttempt = attemptRaw ? JSON.parse(attemptRaw) : null;

    const pendingRequestRaw = localStorage.getItem('pending_exam_request');
    const pendingRequest = pendingRequestRaw ? JSON.parse(pendingRequestRaw) : null;

    const [attempt, setAttempt] = useState(initialAttempt);
    const [examData, setExamData] = useState(() => initialAttempt ? processAttemptQuestions(initialAttempt.questions) : { flat: [], subjects: [] });
    const { flat: questions, subjects } = examData;

    const [answers, setAnswers] = useState(() => {
        const local = JSON.parse(localStorage.getItem('student_answers') || '{}');
        const server = initialAttempt?.saved_answers || {};
        return { ...server, ...local }; // Local overrides if same machine, otherwise server restores it
    });

    // Subject Management
    const [activeSubject, setActiveSubject] = useState(() => {
        if (!initialAttempt) return '';
        const saved = localStorage.getItem('exam_active_subject');
        return saved && examData.subjects.find(s => s.name === saved) ? saved : (examData.subjects[0]?.name || '');
    });

    const [subjectIndices, setSubjectIndices] = useState(() => {
        if (!initialAttempt) return {};
        const saved = JSON.parse(localStorage.getItem('exam_subject_indices') || '{}');
        const indices = { ...saved };
        examData.subjects.forEach(s => {
            if (typeof indices[s.name] !== 'number') indices[s.name] = 0;
        });
        return indices;
    });

    const [pendingSubject, setPendingSubject] = useState(null);
    const [showSwitchWarning, setShowSwitchWarning] = useState(false);

    const handleSubjectSwitch = useCallback((newSubject) => {
        if (newSubject === activeSubject) return;

        const currentData = subjects.find(s => s.name === activeSubject);
        if (!currentData) {
            setActiveSubject(newSubject);
            return;
        }

        const total = currentData.questions.length;
        const answered = currentData.questions.filter(q => answers[q.id]).length;

        if (answered < total) {
            setPendingSubject(newSubject);
            setShowSwitchWarning(true);
        } else {
            setActiveSubject(newSubject);
        }
    }, [activeSubject, subjects, answers]);

    const confirmSubjectSwitch = useCallback(() => {
        setActiveSubject(pendingSubject);
        setPendingSubject(null);
        setShowSwitchWarning(false);
    }, [pendingSubject]);

    // Anti-Cheat States
    const [hasStarted, setHasStarted] = useState(false);
    const [cheatWarning, setCheatWarning] = useState('');
    const cheatTimeout = useRef(null);

    const [timeLeft, setTimeLeft] = useState(() => {
        const savedEndTime = localStorage.getItem('exam_end_time');
        if (savedEndTime) {
            const remaining = Math.floor((new Date(savedEndTime) - new Date()) / 1000);
            return remaining > 0 ? remaining : 0;
        }
        const dur = (initialAttempt?.duration_minutes || 60) * 60;
        return dur;
    });

    const [submitting, setSubmitting] = useState(false);
    const [showConfirm, setShowConfirm] = useState(false);
    const [isCreatingAttempt, setIsCreatingAttempt] = useState(false);
    const [imgZoomed, setImgZoomed] = useState(false); // Question image lightbox
    const timerRef = useRef(null);

    // Redirect if no active attempt
    useEffect(() => {
        if ((!attempt && !pendingRequest) || !studentSession) { navigate('/student/dashboard'); }
    }, []);

    const initializeExamData = (newAttempt) => {
        const processed = processAttemptQuestions(newAttempt.questions);
        setAttempt(newAttempt);
        setExamData(processed);

        // Rehydrate answers from server if present (for resume on new devices)
        if (newAttempt.saved_answers) {
            setAnswers(prev => ({ ...prev, ...newAttempt.saved_answers }));
        }

        const savedSubject = localStorage.getItem('exam_active_subject');
        const firstSubject = (savedSubject && processed.subjects.find(s => s.name === savedSubject))
            ? savedSubject
            : (processed.subjects[0]?.name || '');
        setActiveSubject(firstSubject);

        const savedIndices = JSON.parse(localStorage.getItem('exam_subject_indices') || '{}');
        const indices = { ...savedIndices };
        processed.subjects.forEach(s => {
            if (typeof indices[s.name] !== 'number') indices[s.name] = 0;
        });
        setSubjectIndices(indices);
    };

    // ── Pre-flight: Calculate End Time on Start ─────────────────────────────────
    const initializeTimer = (durationMins) => {
        let endTime = localStorage.getItem('exam_end_time');
        const dur = (durationMins || attempt?.duration_minutes || 60) * 60;

        if (!endTime) {
            if (attempt?.started_at) {
                // Calculation for RESUMED attempt with NO local end_time (new machine/browser)
                const startTs = new Date(attempt.started_at).getTime();
                endTime = new Date(startTs + dur * 1000).toISOString();
            } else {
                // Brand new attempt
                endTime = new Date(Date.now() + dur * 1000).toISOString();
            }
            localStorage.setItem('exam_end_time', endTime);
            const remaining = Math.floor((new Date(endTime) - new Date()) / 1000);
            setTimeLeft(remaining > 0 ? remaining : 0);
        } else {
            const remaining = Math.floor((new Date(endTime) - new Date()) / 1000);
            setTimeLeft(remaining > 0 ? remaining : 0);
        }
    };

    // ── Handle Auto Submit ──────────────────────────────────────────────────────
    const handleAutoSubmit = useCallback(async (reason) => {
        if (submitting) return;
        setSubmitting(true);
        clearInterval(timerRef.current);

        const answerPayload = questions.map((q) => ({
            questionId: q.id,
            chosenOption: answers[q.id] || null,
        }));

        try {
            const response = await api.post('/violations/auto-submit', {
                student_id: studentSession.studentId,
                attempt_id: attempt.attempt_id,
                answers: answerPayload,
                reason,
            });

            if (response.data.success || response.data.data.already_submitted) {
                const resData = response.data.data.already_submitted
                    ? JSON.parse(localStorage.getItem('exam_result') || '{}') // Fallback
                    : response.data.data;

                if (!response.data.data.already_submitted) {
                    localStorage.setItem('exam_result', JSON.stringify(resData));
                }

                // Clean up
                localStorage.removeItem('active_attempt');
                localStorage.removeItem('student_answers');
                localStorage.removeItem('exam_end_time');
                localStorage.removeItem('selected_year');
                navigate('/student/result');
                if (document.fullscreenElement) {
                    document.exitFullscreen().catch(() => { });
                }
            }
        } catch (err) {
            toast.error('Fatal Error auto-submitting. Please call an invigilator.');
        }
    }, [answers, attempt, questions, studentSession, submitting, navigate]);

    // ── Log Violation Wrapper ────────────────────────────────────────────────────
    const registerViolation = async (eventType, info) => {
        if (!hasStarted) return; // Don't track until they actually click "Start"

        // Show immediate visual warning
        setCheatWarning(info);
        if (cheatTimeout.current) clearTimeout(cheatTimeout.current);
        cheatTimeout.current = setTimeout(() => setCheatWarning(''), 5000);

        try {
            const response = await api.post('/violations/log', {
                student_id: studentSession.studentId,
                attempt_id: attempt.attempt_id,
                event_type: eventType,
                description: info
            });

            if (response.data.success) {
                const { should_auto_submit, violation_count, threshold } = response.data.data;

                if (should_auto_submit) {
                    handleAutoSubmit(`Exceeded allowed ${eventType.replace('_', ' ')}s`);
                } else if (threshold) {
                    toast.error(`WARNING: Violation ${violation_count}/${threshold}. Exam will auto-submit on limit.`, { duration: 6000 });
                }
            }
        } catch (err) {
            console.error('Failed to log violation', err);
        }
    };

    // ── Normal Submit ────────────────────────────────────────────────────────────
    const handleSubmit = useCallback(async (isTimeout = false) => {
        if (submitting) return;
        setSubmitting(true);
        clearInterval(timerRef.current);

        const answerPayload = questions.map((q) => ({
            questionId: q.id,
            chosenOption: answers[q.id] || null,
        }));

        try {
            const response = await api.post('/exam/submit', {
                attempt_id: attempt.attempt_id,
                answers: answerPayload,
            });

            if (response.data.success) {
                localStorage.setItem('exam_result', JSON.stringify(response.data.data));
                localStorage.removeItem('active_attempt');
                localStorage.removeItem('student_answers');
                localStorage.removeItem('exam_end_time');
                localStorage.removeItem('selected_year');

                if (document.fullscreenElement) {
                    document.exitFullscreen().catch(() => { });
                }
                navigate('/student/result');
            }
        } catch (err) {
            toast.error(err.response?.data?.error || 'Submission failed. Please try again.');
            setSubmitting(false);
        }
    }, [answers, attempt, questions, submitting, navigate]);

    // ── Start Engine & Anti-Cheating Listeners ─────────────────────────────────
    useEffect(() => {
        if (!hasStarted) return;

        if (timeLeft <= 0) { handleSubmit(true); return; }

        timerRef.current = setInterval(() => {
            setTimeLeft((prev) => {
                if (prev <= 1) {
                    clearInterval(timerRef.current);
                    handleSubmit(true);
                    return 0;
                }
                return prev - 1;
            });
        }, 1000);

        // Anti-Cheat: Tab Switch (Visibility)
        const handleVisibilityChange = () => {
            if (document.hidden) {
                console.warn("Anti-Cheat: Tab switch detected.");
                registerViolation('tab_switch', 'User switched tabs or minimized the browser');
            }
        };

        // Anti-Cheat: Window Blur (Focus lost to another window)
        const handleWindowBlur = () => {
            // Delay slightly to prevent false triggers if they click an internal alert
            setTimeout(() => {
                if (!document.hasFocus()) {
                    console.warn("Anti-Cheat: Window lost focus.");
                    registerViolation('tab_switch', 'Window lost focus (clicked outside browser)');
                }
            }, 100);
        };

        // Anti-Cheat: Fullscreen Exit
        const handleFullscreenChange = () => {
            if (!document.fullscreenElement) {
                console.warn("Anti-Cheat: Exited fullscreen.");
                registerViolation('fullscreen_exit', 'User exited fullscreen mode');
            }
        };

        document.addEventListener('visibilitychange', handleVisibilityChange);
        window.addEventListener('blur', handleWindowBlur);
        document.addEventListener('fullscreenchange', handleFullscreenChange);

        return () => {
            clearInterval(timerRef.current);
            document.removeEventListener('visibilitychange', handleVisibilityChange);
            window.removeEventListener('blur', handleWindowBlur);
            document.removeEventListener('fullscreenchange', handleFullscreenChange);
        };
    }, [hasStarted]); // Re-bind on start

    // Persist answers and state
    useEffect(() => {
        if (hasStarted) {
            localStorage.setItem('student_answers', JSON.stringify(answers));
            localStorage.setItem('exam_active_subject', activeSubject);
            localStorage.setItem('exam_subject_indices', JSON.stringify(subjectIndices));
        }
    }, [answers, activeSubject, subjectIndices, hasStarted]);

    // ── Enter Fullscreen Flow ─────────────────────────────────────────────────────
    const handleStartExamFlow = async () => {
        try {
            if (!document.fullscreenElement) {
                await document.documentElement.requestFullscreen();
            }

            if (!attempt && pendingRequest) {
                setIsCreatingAttempt(true);
                try {
                    const response = await api.post('/exam/start', pendingRequest);
                    if (response.data.success) {
                        const newAttempt = response.data.data;
                        localStorage.setItem('active_attempt', JSON.stringify(newAttempt));
                        localStorage.setItem('student_answers', JSON.stringify({}));
                        localStorage.removeItem('pending_exam_request');

                        initializeExamData(newAttempt);
                        initializeTimer(newAttempt.duration_minutes);
                        setHasStarted(true);
                    }
                } catch (err) {
                    toast.error(err.response?.data?.error || 'Failed to start exam. Server error.');
                } finally {
                    setIsCreatingAttempt(false);
                }
            } else {
                if (attempt) initializeTimer(attempt.duration_minutes);
                setHasStarted(true);
            }
        } catch (err) {
            toast.error("You must allow fullscreen to begin the exam.");
            console.error(err);
        }
    };

    // ── Answer Selection ──────────────────────────────────────────────────────────
    const selectAnswer = async (questionId, option) => {
        setAnswers((prev) => ({ ...prev, [questionId]: option }));

        // 🔥 Persist to DB immediately for TRUE resume
        if (attempt?.attempt_id) {
            try {
                await api.post('/exam/save-answer', {
                    attempt_id: attempt.attempt_id,
                    question_id: questionId,
                    chosen_option: option
                });
            } catch (err) {
                console.error("Failed to sync answer to server", err);
                // We don't toast here to avoid annoying the user on every click if network is spotty
                // LocalStorage still has it as backup
            }
        }
    };

    // ── Derived State ─────────────────────────────────────────────────────────────
    const currentSubjectData = subjects.find(s => s.name === activeSubject);
    const currentQIndex = subjectIndices[activeSubject] || 0;
    const question = currentSubjectData?.questions?.[currentQIndex];

    const answeredCount = Object.keys(answers).length;
    const mins = Math.floor(timeLeft / 60);
    const secs = timeLeft % 60;
    const isCritical = timeLeft > 0 && timeLeft < 60; // < 1m
    const isLow = timeLeft >= 60 && timeLeft < 300; // < 5m

    const handleNext = useCallback(() => {
        if (!currentSubjectData) return;
        setImgZoomed(false); // Close lightbox when navigating
        const isLastQInSubject = currentQIndex === currentSubjectData.questions.length - 1;
        if (!isLastQInSubject) {
            setSubjectIndices(prev => ({ ...prev, [activeSubject]: currentQIndex + 1 }));
        } else {
            const currentSubjIdx = subjects.findIndex(s => s.name === activeSubject);
            if (currentSubjIdx < subjects.length - 1) {
                const nextSubj = subjects[currentSubjIdx + 1].name;
                handleSubjectSwitch(nextSubj);
            } else {
                setShowConfirm(true);
            }
        }
    }, [currentSubjectData, currentQIndex, activeSubject, subjects, handleSubjectSwitch]);

    const handlePrev = useCallback(() => {
        setImgZoomed(false); // Close lightbox when navigating
        if (currentQIndex > 0) {
            setSubjectIndices(prev => ({ ...prev, [activeSubject]: currentQIndex - 1 }));
        }
    }, [currentQIndex, activeSubject]);

    // Keyboard navigation
    const keyStringRef = useRef('');
    const keyTimeoutRef = useRef(null);

    useEffect(() => {
        if (!hasStarted || showConfirm || showSwitchWarning || cheatWarning) return;

        const handleKeyDown = (e) => {
            if (e.key === 'ArrowRight') {
                handleNext();
            } else if (e.key === 'ArrowLeft') {
                handlePrev();
            } else if (/^[0-9]$/.test(e.key)) {
                keyStringRef.current += e.key;
                if (keyTimeoutRef.current) clearTimeout(keyTimeoutRef.current);

                keyTimeoutRef.current = setTimeout(() => {
                    const targetNum = parseInt(keyStringRef.current, 10);
                    keyStringRef.current = '';

                    if (currentSubjectData && targetNum > 0 && targetNum <= currentSubjectData.questions.length) {
                        setSubjectIndices(prev => ({ ...prev, [activeSubject]: targetNum - 1 }));
                        toast.success(`Jumped to question ${targetNum}`, { id: 'jump-toast', duration: 1500 });
                    }
                }, 500);
            }
        };

        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [hasStarted, showConfirm, showSwitchWarning, cheatWarning, handleNext, handlePrev, currentSubjectData, activeSubject]);

    if (!attempt && !pendingRequest) return null;
    if (hasStarted && (!attempt || questions.length === 0)) return null;

    // ── PRE-FLIGHT UI ──
    const isResuming = attempt ? Object.keys(answers).length > 0 : false;

    if (!hasStarted) {
        return (
            <div className="min-h-screen bg-gray-900 flex items-center justify-center p-4">
                <div className="bg-white rounded-3xl p-10 max-w-lg w-full text-center shadow-2xl">
                    <div className="h-20 w-20 bg-blue-50 text-blue-600 rounded-full flex items-center justify-center mx-auto mb-6">
                        <Maximize size={40} />
                    </div>
                    {isResuming ? (
                        <>
                            <h1 className="text-2xl font-black text-gray-900 mb-3">Resume Exam?</h1>
                            <p className="text-gray-600 mb-6 font-medium leading-relaxed">
                                You have an active session in progress on <strong className="text-gray-900">{activeSubject}</strong>. <br />
                                Click below to resume exactly where you left off.
                            </p>
                            <button
                                onClick={handleStartExamFlow}
                                className="w-full py-4 bg-amber-500 hover:bg-amber-600 text-white rounded-2xl font-black text-lg transition-transform hover:scale-105 active:scale-95 shadow-xl shadow-amber-500/30"
                            >
                                Enter Fullscreen & Resume
                            </button>
                        </>
                    ) : (
                        <>
                            <h1 className="text-2xl font-black text-gray-900 mb-3">Ready to Begin?</h1>
                            <p className="text-gray-600 mb-6 font-medium leading-relaxed">
                                This exam is strictly monitored. To ensure fairness:<br />
                                <span className="font-bold text-red-600">Do not exit fullscreen.</span><br />
                                <span className="font-bold text-red-600">Do not switch tabs.</span><br />
                                <span className="font-bold text-red-600">Do not open other applications.</span><br /><br />
                                Violations are tracked and will result in automatic submission.
                            </p>
                            <button
                                onClick={handleStartExamFlow}
                                disabled={isCreatingAttempt}
                                className="w-full py-4 bg-[#008080] hover:bg-[#006666] text-white rounded-2xl font-black text-lg transition-transform hover:scale-105 active:scale-95 shadow-xl shadow-[#008080]/30 disabled:opacity-50 flex items-center justify-center gap-2"
                            >
                                {isCreatingAttempt ? <><div className="h-5 w-5 border-2 border-white/30 border-t-white rounded-full animate-spin" /> Starting...</> : 'I Understand, Enter Fullscreen & Start'}
                            </button>
                        </>
                    )}
                </div>
            </div>
        );
    }

    // ── EXAM UI ──
    return (
        <div
            className="min-h-screen bg-gray-50 flex flex-col select-none"
            onCopy={(e) => { e.preventDefault(); registerViolation('copy_attempt', 'Attempted to copy content'); }}
            onPaste={(e) => { e.preventDefault(); }}
            onContextMenu={(e) => { e.preventDefault(); }}
        >
            {/* ── Cheat Warning Banner ── */}
            {cheatWarning && (
                <div className="bg-red-600 text-white font-black py-2.5 px-4 text-center flex items-center justify-center gap-2 animate-pulse fixed top-0 w-full z-50">
                    <AlertTriangle size={18} /> {cheatWarning}
                </div>
            )}

            {/* ── Top Bar ── */}
            <header className={`bg-white px-4 md:px-6 py-2.5 flex items-center justify-between shadow-sm sticky z-30 ${cheatWarning ? 'top-10' : 'top-0'} transition-all`}>
                <div className="flex items-center gap-3">
                    <span className="font-black text-gray-900 text-sm md:text-base">
                        {attempt.exam_type} {attempt.year}
                    </span>
                    <span className="hidden md:block text-xs font-bold text-gray-400 bg-gray-100 px-2 py-0.5 rounded-md">
                        {answeredCount}/{questions.length} answered
                    </span>
                </div>

                {/* Timer */}
                <div className={`flex items-center gap-2 px-4 py-1.5 rounded-lg font-black text-lg tabular-nums transition-all border-2
          ${isCritical ? 'bg-red-50 border-red-200 text-red-600 animate-pulse' :
                        isLow ? 'bg-amber-50 border-amber-200 text-amber-600' :
                            'bg-gray-50 border-gray-200 text-gray-900'}`}
                >
                    <Clock size={18} />
                    {padTwo(mins)}:{padTwo(secs)}
                </div>

                <button
                    onClick={() => setShowConfirm(true)}
                    disabled={submitting}
                    className="flex items-center gap-1.5 px-4 py-2 bg-[#008080] hover:bg-[#006666] text-white rounded-lg font-bold text-sm transition-colors shadow-sm"
                >
                    <Send size={15} /> Submit
                </button>
            </header>

            {/* ── Multi-Subject Tabs & Progress ── */}
            <div className={`sticky ${cheatWarning ? 'top-[83px]' : 'top-[53px]'} z-20`}>
                <SubjectTabs
                    subjects={subjects}
                    activeSubject={activeSubject}
                    onSelectSubject={handleSubjectSwitch}
                    answers={answers}
                />
                <SubjectProgress
                    subjects={subjects}
                    answers={answers}
                />
            </div>

            <div className="flex flex-1 overflow-hidden relative">
                {/* ── Question Navigation Sidebar ── */}
                <ExamSidebar
                    subjectData={currentSubjectData}
                    currentQIndex={currentQIndex}
                    onSelectQuestion={(idx) => setSubjectIndices(prev => ({ ...prev, [activeSubject]: idx }))}
                    answers={answers}
                />

                {/* ── Main Question Area ── */}
                <main className="flex-1 overflow-y-auto p-4 md:p-8 relative">
                    {!question ? (
                        <div className="flex flex-col items-center justify-center h-full text-center">
                            <div className="w-20 h-20 bg-gray-50 rounded-full flex items-center justify-center mb-4">
                                <AlertTriangle size={32} className="text-gray-300" />
                            </div>
                            <h3 className="text-xl font-black text-gray-900 mb-2">No Questions Present</h3>
                            <p className="text-gray-500 font-medium max-w-sm">
                                There are no questions mapped to this subject. You can move to another subject or submit your exam.
                            </p>
                        </div>
                    ) : (
                        <div className="max-w-2xl mx-auto">
                            <div className="flex justify-between items-center mb-6">
                                <span className="text-xs font-black text-[#008080] uppercase tracking-widest bg-[#008080]/10 px-4 py-1.5 rounded-md">
                                    {question.category || question.subject_name}
                                </span>
                                <span className="text-sm font-bold text-gray-400 bg-white px-3 py-1 rounded-full shadow-sm border border-gray-100">
                                    Question {currentQIndex + 1} of {currentSubjectData.questions.length || 0}
                                </span>
                            </div>

                            {question.showPassage && (
                                <div className="bg-linear-to-r from-[#008080]/5 to-transparent rounded-2xl border-l-4 border-[#008080] p-5 md:p-6 mb-8 animate-in fade-in slide-in-from-top-4 duration-500">
                                    <h3 className="text-sm font-black text-[#008080] uppercase tracking-widest mb-3">Read the following passage carefully:</h3>
                                    <div className="text-gray-800 font-medium leading-relaxed whitespace-pre-wrap">
                                        {question.passage_text}
                                    </div>
                                </div>
                            )}

                            {/* ── Question Image Lightbox Overlay ── */}
                            {(() => {
                                const questionImageUrl = question.image_url
                                    ? (question.image_url.startsWith('http') ? question.image_url : `${SERVER_BASE}${question.image_url}`)
                                    : null;

                                return (
                                    <>
                                        {imgZoomed && questionImageUrl && (
                                            <div
                                                className="fixed inset-0 bg-black/80 backdrop-blur-sm z-200 flex items-center justify-center p-4"
                                                onClick={() => setImgZoomed(false)}
                                            >
                                                <div className="relative max-w-4xl max-h-[90vh] w-full" onClick={e => e.stopPropagation()}>
                                                    <img
                                                        src={questionImageUrl}
                                                        alt="Question diagram (full size)"
                                                        className="w-full h-full object-contain rounded-xl shadow-2xl"
                                                    />
                                                    <button
                                                        onClick={() => setImgZoomed(false)}
                                                        className="absolute -top-3 -right-3 h-9 w-9 bg-white rounded-full flex items-center justify-center shadow-lg hover:bg-gray-100 transition-colors"
                                                    >
                                                        <X size={18} className="text-gray-700" />
                                                    </button>
                                                </div>
                                            </div>
                                        )}

                                        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6 md:p-8 mb-6 relative">
                                            {/* Watermark overlay */}
                                            <div className="absolute inset-0 flex items-center justify-center opacity-[0.03] pointer-events-none overflow-hidden">
                                                <span className="text-4xl font-black rotate-[-30deg] uppercase">{studentSession.studentId} - {studentSession.access_code}</span>
                                            </div>

                                            {/* ── Question Text with Math Rendering ── */}
                                            <div className="text-gray-900 font-semibold text-lg leading-relaxed mb-6 relative z-10">
                                                <MathRenderer text={question.question_text} />
                                            </div>

                                            {/* ── Question Image (Diagram/Figure) ── */}
                                            {questionImageUrl && (
                                                <div className="mb-6 relative z-10">
                                                    <div className="relative inline-block w-full">
                                                        <div className="bg-gray-50 border border-gray-200 rounded-xl overflow-hidden">
                                                            <img
                                                                src={questionImageUrl}
                                                                alt="Question diagram"
                                                                className="w-full max-h-64 object-contain p-3 cursor-zoom-in"
                                                                onClick={() => setImgZoomed(true)}
                                                                onError={(e) => { e.target.style.display = 'none'; }}
                                                            />
                                                        </div>
                                                        <button
                                                            onClick={() => setImgZoomed(true)}
                                                            className="absolute top-2 right-2 h-8 w-8 bg-white/90 backdrop-blur-sm rounded-lg flex items-center justify-center shadow-sm border border-gray-200 hover:bg-white hover:scale-105 transition-all"
                                                            title="View full size"
                                                        >
                                                            <ZoomIn size={15} className="text-gray-600" />
                                                        </button>
                                                    </div>
                                                    <p className="text-xs text-gray-400 font-medium mt-1.5 text-center">Fig. — Click image to enlarge</p>
                                                </div>
                                            )}

                                            {/* ── Options with Math Rendering ── */}
                                            <div className="space-y-3 relative z-10">
                                                {OPTION_LABELS.map((label, i) => {
                                                    const key = OPTION_KEYS[i];
                                                    const text = question[key];
                                                    const isChosen = answers[question.id] === label;

                                                    return (
                                                        <button
                                                            key={label}
                                                            onClick={() => selectAnswer(question.id, label)}
                                                            className={`w-full flex items-center gap-4 p-4 rounded-xl border-2 text-left font-medium transition-all duration-150
                                ${isChosen
                                                                    ? 'border-[#008080] bg-[#008080]/8 text-gray-900 shadow-sm'
                                                                    : 'border-gray-100 bg-gray-50 hover:border-gray-300 text-gray-700 hover:bg-white'
                                                                }`}
                                                        >
                                                            <span className={`h-8 w-8 shrink-0 rounded-lg flex items-center justify-center text-sm font-black
                                ${isChosen ? 'bg-[#008080] text-white' : 'bg-white border border-gray-200 text-gray-500'}`}>
                                                                {label}
                                                            </span>
                                                            <span className="flex-1 text-left">
                                                                <MathRenderer text={text} />
                                                            </span>
                                                        </button>
                                                    );
                                                })}
                                            </div>
                                        </div>
                                    </>
                                );
                            })()}


                            <div className="flex justify-between">
                                <button
                                    onClick={handlePrev}
                                    disabled={currentQIndex === 0}
                                    className="flex items-center gap-2 px-6 py-3 rounded-xl font-bold text-sm bg-white border border-gray-200 hover:border-gray-300 disabled:opacity-40 disabled:cursor-not-allowed transition-colors shadow-sm"
                                >
                                    <ChevronLeft size={18} /> Previous
                                </button>
                                <button
                                    onClick={handleNext}
                                    className="flex items-center gap-2 px-6 py-3 rounded-xl font-bold text-sm bg-[#008080] text-white hover:bg-[#006666] transition-colors shadow-md shadow-[#008080]/20"
                                >
                                    {(!currentSubjectData || currentSubjectData.questions.length === 0 || currentQIndex === currentSubjectData.questions.length - 1) ? 'Next Subject' : 'Next'} <ChevronRight size={18} />
                                </button>
                            </div>
                        </div>
                    )}
                </main>
            </div>

            {/* ── Switch Warning Modal ── */}
            {showSwitchWarning && (
                <div className="fixed inset-0 bg-gray-900/40 backdrop-blur-sm flex items-center justify-center z-60 p-4 animate-in fade-in duration-200">
                    <div className="bg-white rounded-3xl p-8 max-w-sm w-full shadow-[0_20px_60px_-15px_rgba(0,0,0,0.3)] border border-gray-100 text-center">
                        <div className="w-16 h-16 bg-amber-50 rounded-full flex items-center justify-center mx-auto mb-4">
                            <AlertTriangle size={32} className="text-amber-500" />
                        </div>
                        <h3 className="text-xl font-black text-gray-900 mb-2">Unanswered Questions</h3>
                        <p className="text-gray-500 font-medium mb-6">
                            You have unanswered questions in <strong className="text-gray-800">{activeSubject}</strong>. Are you sure you want to switch to <strong className="text-gray-800">{pendingSubject}</strong>?
                        </p>
                        <div className="flex gap-3">
                            <button onClick={() => { setPendingSubject(null); setShowSwitchWarning(false); }} className="flex-1 py-3 rounded-xl font-bold border border-gray-200 hover:bg-gray-50 transition-colors">
                                Stay Here
                            </button>
                            <button onClick={confirmSubjectSwitch} className="flex-1 py-3 rounded-xl font-bold bg-amber-500 hover:bg-amber-600 text-white transition-colors">
                                Yes, Switch
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* ── Confirm Submit Modal ── */}
            {showConfirm && (() => {
                const subjectCompletionStatus = subjects.reduce((acc, s) => {
                    const total = s.questions.length;
                    const ans = s.questions.filter(q => answers[q.id]).length;
                    if (total > 0 && total === ans) acc.completed++;
                    return acc;
                }, { completed: 0, total: subjects.length });

                return (
                    <div className="fixed inset-0 bg-gray-900/60 backdrop-blur-md flex items-center justify-center z-100 p-4 animate-in fade-in duration-200">
                        <div className="bg-white rounded-3xl p-6 md:p-8 max-w-md w-full shadow-[0_20px_60px_-15px_rgba(0,0,0,0.3)] border border-gray-100 max-h-[95vh] overflow-y-auto custom-scrollbar">
                            <div className="h-14 w-14 bg-gray-50 text-gray-900 rounded-2xl flex items-center justify-center mb-6 shadow-xs border border-gray-100 mx-auto">
                                <Send size={24} className="text-[#008080]" />
                            </div>
                            <h3 className="text-2xl font-black text-center text-gray-900 mb-2">Submit Exam?</h3>
                            <p className="text-gray-500 text-center font-medium mb-6">
                                Are you sure you want to finalize your submission?
                            </p>

                            <div className="bg-emerald-50 border border-emerald-100 p-3 rounded-xl mb-4 flex items-center justify-between">
                                <span className="font-bold text-sm text-emerald-800">Completed Subjects:</span>
                                <span className="font-black text-emerald-700">{subjectCompletionStatus.completed} / {subjectCompletionStatus.total}</span>
                            </div>

                            <div className="space-y-3 mb-8">
                                {subjects.map(s => {
                                    const total = s.questions.length;
                                    const ans = s.questions.filter(q => answers[q.id]).length;
                                    const isComplete = total === ans && total > 0;

                                    return (
                                        <div key={s.name} className="flex justify-between items-center p-3 rounded-xl bg-gray-50 border border-gray-100">
                                            <span className="font-bold text-sm text-gray-700">{s.name}</span>
                                            <span className={`text-xs font-black px-2.5 py-1 rounded-md ${isComplete ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'}`}>
                                                {ans}/{total} Answered
                                            </span>
                                        </div>
                                    );
                                })}
                            </div>

                            {answeredCount < questions.length && (
                                <p className="text-amber-800 font-medium text-sm bg-amber-50 border border-amber-200/60 p-4 rounded-2xl mb-6 flex gap-3 items-center">
                                    <AlertTriangle size={18} className="text-amber-500 shrink-0" />
                                    <span>You have <strong>{questions.length - answeredCount} unanswered</strong> questions. They will be marked as 0.</span>
                                </p>
                            )}
                            <div className="flex gap-4">
                                <button onClick={() => setShowConfirm(false)} className="flex-1 py-3.5 rounded-xl font-bold bg-white border-2 border-gray-200 text-gray-700 hover:bg-gray-50 hover:border-gray-300 transition-colors">
                                    Go Back
                                </button>
                                <button
                                    onClick={() => { setShowConfirm(false); handleSubmit(false); }}
                                    disabled={submitting}
                                    className="flex-1 py-3.5 rounded-xl font-bold bg-[#008080] hover:bg-[#006666] text-white shadow-xl shadow-[#008080]/20 transition-all flex items-center justify-center gap-2 disabled:opacity-50"
                                >
                                    {submitting ? <><div className="h-5 w-5 border-2 border-white/30 border-t-white rounded-full animate-spin" /> Completing...</> : 'Yes, Submit'}
                                </button>
                            </div>
                        </div>
                    </div>
                );
            })()}

            <Calculator />
        </div>
    );
};

export default ExamInterface;
