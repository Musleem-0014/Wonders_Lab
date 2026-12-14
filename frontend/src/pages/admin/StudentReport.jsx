import React, { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
    BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
    ResponsiveContainer, Cell,
} from 'recharts';
import { ArrowLeft, CheckCircle2, XCircle, AlertTriangle, BookOpen, Clock } from 'lucide-react';
import api from '../../lib/api';

const scoreColor = (n) => n >= 70 ? '#22C55E' : n >= 50 ? '#F59E0B' : '#EF4444';
const scoreBadge = (n) => n >= 70 ? 'bg-green-100 text-green-700' : n >= 50 ? 'bg-amber-100 text-amber-700' : 'bg-red-100 text-red-600';
const formatDate = (d) => d ? new Date(d).toLocaleString() : '—';

const CustomTooltip = ({ active, payload, label }) => {
    if (!active || !payload?.length) return null;
    return (
        <div className="bg-gray-900 text-white px-3 py-2 rounded-xl text-xs font-bold shadow-xl">
            <p className="text-gray-300 mb-1">{label}</p>
            <p style={{ color: payload[0]?.fill }}>Score: {payload[0]?.value?.toFixed(1)}%</p>
        </div>
    );
};

const StudentReport = () => {
    const { id } = useParams();
    const navigate = useNavigate();
    const [data, setData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');

    useEffect(() => {
        api.get(`/analytics/student/${id}`)
            .then(r => { if (r.data.success) setData(r.data.data); })
            .catch(e => setError(e.response?.data?.error || 'Failed to load report'))
            .finally(() => setLoading(false));
    }, [id]);

    if (loading) return (
        <div className="flex items-center justify-center h-64">
            <div className="animate-spin h-9 w-9 rounded-full border-4 border-[#008080] border-t-transparent" />
        </div>
    );

    if (error || !data) return (
        <div className="p-8 text-center">
            <p className="text-red-500 font-bold">{error || 'Student not found'}</p>
            <button onClick={() => navigate(-1)} className="mt-4 text-[#008080] font-bold underline">Go Back</button>
        </div>
    );

    const { student, summary, attempts, subject_breakdown, weak_subjects } = data;
    const chartData = subject_breakdown.map(s => ({
        name: s.subject_code || s.subject_name.slice(0, 8),
        score: s.score_pct || 0,
        full: s.subject_name,
    }));

    return (
        <div className="p-6 md:p-8 max-w-5xl space-y-6">
            {/* ── Back ── */}
            <button onClick={() => navigate(-1)}
                className="flex items-center gap-1.5 text-gray-500 hover:text-gray-800 font-semibold text-sm transition-colors">
                <ArrowLeft size={16} /> Back to Analytics
            </button>

            {/* ── Student Header ── */}
            <div className="bg-[#008080] rounded-2xl p-6 text-white shadow-lg shadow-[#008080]/20 relative overflow-hidden">
                <div className="absolute inset-0 opacity-10" style={{ backgroundImage: 'radial-gradient(circle, white 1.5px, transparent 1.5px)', backgroundSize: '16px 16px' }} />
                <div className="relative z-10 flex flex-col sm:flex-row justify-between gap-4">
                    <div>
                        <h2 className="text-2xl font-black">{student.full_name}</h2>
                        <p className="text-teal-200 font-mono font-bold mt-1">{student.access_code}</p>
                        {student.email && <p className="text-teal-100 text-sm mt-1">{student.email}</p>}
                    </div>
                    {/* Score Badge */}
                    <div className="bg-white/15 backdrop-blur rounded-2xl px-6 py-4 text-center">
                        <p className="text-4xl font-black tabular-nums">
                            {summary.avg_score.toFixed(1)}<span className="text-2xl text-teal-200">%</span>
                        </p>
                        <p className="text-teal-100 text-xs font-bold mt-1 uppercase tracking-widest">Avg Score</p>
                    </div>
                </div>
            </div>

            {/* ── KPI Row ── */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                {[
                    { label: 'Total Attempts', value: summary.total_attempts, icon: BookOpen, bg: 'bg-[#008080]/10', color: 'text-[#008080]' },
                    { label: 'Passed', value: summary.pass_count, icon: CheckCircle2, bg: 'bg-green-100', color: 'text-green-600' },
                    { label: 'Failed', value: summary.fail_count, icon: XCircle, bg: 'bg-red-100', color: 'text-red-500' },
                    { label: 'Weak Subjects', value: weak_subjects.length, icon: AlertTriangle, bg: 'bg-amber-100', color: 'text-amber-600' },
                ].map(({ label, value, icon: Icon, bg, color }) => (
                    <div key={label} className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4">
                        <div className={`h-9 w-9 rounded-xl flex items-center justify-center ${bg} mb-2.5`}>
                            <Icon size={18} className={color} />
                        </div>
                        <p className="text-2xl font-black text-gray-900">{value}</p>
                        <p className="text-xs font-bold text-gray-500 mt-0.5 uppercase tracking-wider">{label}</p>
                    </div>
                ))}
            </div>

            <div className="grid lg:grid-cols-2 gap-6">
                {/* ── Subject Bar Chart ── */}
                {chartData.length > 0 && (
                    <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5">
                        <h3 className="font-black text-gray-900 mb-4 flex items-center gap-2">
                            <BookOpen size={16} className="text-[#008080]" /> Subject Scores
                        </h3>
                        <ResponsiveContainer width="100%" height={220}>
                            <BarChart data={chartData} barCategoryGap="30%">
                                <CartesianGrid strokeDasharray="3 3" stroke="#f3f4f6" />
                                <XAxis dataKey="name" tick={{ fontSize: 11, fontWeight: 700, fill: '#6b7280' }} />
                                <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: '#6b7280' }} />
                                <Tooltip content={<CustomTooltip />} />
                                <Bar dataKey="score" name="Score" radius={[6, 6, 0, 0]}>
                                    {chartData.map(entry => (
                                        <Cell key={entry.name} fill={scoreColor(entry.score)} />
                                    ))}
                                </Bar>
                            </BarChart>
                        </ResponsiveContainer>
                    </div>
                )}

                {/* ── Weak Subjects Panel ── */}
                <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5">
                    <h3 className="font-black text-gray-900 mb-4 flex items-center gap-2">
                        <AlertTriangle size={16} className="text-amber-500" />
                        {weak_subjects.length > 0 ? 'Areas Needing Improvement' : '✅ No Weak Subjects'}
                    </h3>
                    {weak_subjects.length === 0 ? (
                        <p className="text-gray-500 font-semibold text-sm">
                            This student scored above 50% in all subjects. Great performance!
                        </p>
                    ) : (
                        <div className="space-y-3">
                            {weak_subjects.map(s => (
                                <div key={s.subject_name} className="flex items-center justify-between gap-3">
                                    <div className="flex-1">
                                        <div className="flex justify-between mb-1">
                                            <span className="text-sm font-semibold text-gray-700">{s.subject_name}</span>
                                            <span className="text-sm font-black text-red-500">{s.score_pct?.toFixed(1)}%</span>
                                        </div>
                                        <div className="bg-gray-100 rounded-full h-2">
                                            <div
                                                className="h-2 rounded-full bg-red-400 transition-all"
                                                style={{ width: `${Math.min(s.score_pct || 0, 100)}%` }}
                                            />
                                        </div>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            </div>

            {/* ── Subject Breakdown Table ── */}
            <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
                <div className="px-5 py-4 border-b border-gray-100 bg-gray-50/50">
                    <h3 className="font-black text-gray-900 text-sm">Full Subject Breakdown</h3>
                </div>
                <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                        <thead>
                            <tr className="bg-gray-50 text-xs text-left">
                                <th className="px-5 py-3 font-black text-gray-500 uppercase tracking-widest">Subject</th>
                                <th className="px-5 py-3 font-black text-gray-500 uppercase tracking-widest">Correct</th>
                                <th className="px-5 py-3 font-black text-gray-500 uppercase tracking-widest">Answered</th>
                                <th className="px-5 py-3 font-black text-gray-500 uppercase tracking-widest">Score</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-50">
                            {subject_breakdown.map(s => (
                                <tr key={s.subject_name} className="hover:bg-gray-50/50">
                                    <td className="px-5 py-3 font-semibold text-gray-800">{s.subject_name}
                                        <code className="ml-2 text-xs text-gray-400 bg-gray-100 px-1.5 py-0.5 rounded">{s.subject_code}</code>
                                    </td>
                                    <td className="px-5 py-3 text-gray-600 font-semibold">{s.correct} / {s.answered}</td>
                                    <td className="px-5 py-3 text-gray-600 font-semibold">{s.answered}</td>
                                    <td className="px-5 py-3">
                                        <span className={`text-xs font-black px-2.5 py-1 rounded-lg ${scoreBadge(s.score_pct)}`}>
                                            {s.score_pct?.toFixed(1) ?? '0'}%
                                        </span>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* ── Attempt History ── */}
            <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
                <div className="px-5 py-4 border-b border-gray-100 bg-gray-50/50">
                    <h3 className="font-black text-gray-900 text-sm flex items-center gap-2">
                        <Clock size={15} className="text-[#008080]" /> Attempt History
                    </h3>
                </div>
                <div className="divide-y divide-gray-50">
                    {attempts.length === 0 ? (
                        <p className="px-5 py-6 text-gray-400 font-semibold text-sm text-center">No submitted attempts yet</p>
                    ) : attempts.map((a, i) => (
                        <div key={a.id} className="px-5 py-4 flex items-center justify-between gap-4">
                            <div>
                                <p className="font-bold text-gray-800">Attempt #{attempts.length - i} — {a.exam_type} {a.year}</p>
                                <p className="text-xs font-semibold text-gray-400 mt-0.5">
                                    Started: {formatDate(a.started_at)} · Submitted: {formatDate(a.submitted_at)}
                                </p>
                            </div>
                            <span className={`text-sm font-black px-3 py-1.5 rounded-xl ${scoreBadge(a.score)}`}>
                                {a.score?.toFixed(1) ?? '0'}%
                            </span>
                        </div>
                    ))}
                </div>
            </div>
        </div>
    );
};

export default StudentReport;
