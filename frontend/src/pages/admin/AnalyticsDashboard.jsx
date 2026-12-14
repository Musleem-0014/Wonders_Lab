import React, { useEffect, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
    BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
    PieChart, Pie, Cell, Legend, RadarChart, Radar, PolarGrid,
    PolarAngleAxis, PolarRadiusAxis,
} from 'recharts';
import {
    Users, TrendingUp, Award, Target, Download,
    ChevronLeft, ChevronRight, ExternalLink, Filter,
    FileText
} from 'lucide-react';
import api from '../../lib/api';
import toast from 'react-hot-toast';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

// ── Palette ────────────────────────────────────────────────────────────────────
const PIE_COLORS = ['#008080', '#0EA5E9', '#F59E0B', '#EF4444', '#8B5CF6'];
const DIST_COLORS = { '0-19': '#EF4444', '20-39': '#F97316', '40-59': '#F59E0B', '60-79': '#22C55E', '80-100': '#008080' };

// ── Reusable KPI Card ─────────────────────────────────────────────────────────
const KpiCard = ({ icon: Icon, label, value, sub, color = 'text-[#008080]', bg = 'bg-[#008080]/10' }) => (
    <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5">
        <div className={`h-11 w-11 rounded-xl flex items-center justify-center ${bg} mb-3`}>
            <Icon size={22} className={color} />
        </div>
        <p className="text-3xl font-black text-gray-900 tabular-nums">{value}</p>
        <p className="text-xs font-bold text-gray-500 mt-0.5 uppercase tracking-widest">{label}</p>
        {sub && <p className="text-xs text-gray-400 font-semibold mt-1">{sub}</p>}
    </div>
);

// ── Custom Tooltip ─────────────────────────────────────────────────────────────
const CustomTooltip = ({ active, payload, label }) => {
    if (!active || !payload?.length) return null;
    return (
        <div className="bg-gray-900 text-white px-3 py-2 rounded-xl text-xs font-bold shadow-xl">
            <p className="mb-1 text-gray-300">{label}</p>
            {payload.map((p, i) => (
                <p key={i} style={{ color: p.fill || p.stroke || '#fff' }}>
                    {p.name}: {typeof p.value === 'number' ? p.value.toFixed(1) : p.value}
                    {p.name?.includes('score') || p.name?.includes('Score') ? '%' : ''}
                </p>
            ))}
        </div>
    );
};

// ── Main Component ─────────────────────────────────────────────────────────────
const AnalyticsDashboard = () => {
    const navigate = useNavigate();

    const [overview, setOverview] = useState(null);
    const [distribution, setDistribution] = useState([]);
    const [subjects, setSubjects] = useState([]);
    const [results, setResults] = useState({ data: [], total: 0, page: 1, pages: 1 });
    const [logs, setLogs] = useState([]);
    const [loading, setLoading] = useState(true);

    // Results filters
    const [filters, setFilters] = useState({ exam_type: '', year: '', page: 1, limit: 20 });
    const [exporting, setExporting] = useState(false);
    const [exportingPdf, setExportingPdf] = useState(false);

    const fetchAll = useCallback(async () => {
        setLoading(true);
        try {
            const [ovRes, distRes, subRes, logRes] = await Promise.all([
                api.get('/analytics/overview'),
                api.get('/analytics/distribution'),
                api.get('/analytics/subjects'),
                api.get('/analytics/logs', { params: { limit: 10 } }),
            ]);
            if (ovRes.data.success) setOverview(ovRes.data.data);
            if (distRes.data.success) setDistribution(distRes.data.data);
            if (subRes.data.success) setSubjects(subRes.data.data);
            if (logRes.data.success) setLogs(logRes.data.data);
        } catch (e) { console.error(e); }
        setLoading(false);
    }, []);

    const fetchResults = useCallback(async () => {
        const params = Object.fromEntries(Object.entries(filters).filter(([, v]) => v !== ''));
        try {
            const r = await api.get('/analytics/results', { params });
            if (r.data.success) setResults(r.data);
        } catch (e) { console.error(e); }
    }, [filters]);

    useEffect(() => { fetchAll(); }, [fetchAll]);
    useEffect(() => { fetchResults(); }, [fetchResults]);

    const handleExport = async () => {
        setExporting(true);
        try {
            const token = localStorage.getItem('admin_token');
            const params = new URLSearchParams(
                Object.fromEntries(Object.entries(filters).filter(([k, v]) => v && k !== 'page' && k !== 'limit'))
            );
            const resp = await fetch(`http://localhost:5000/api/analytics/export?${params}`, {
                headers: { Authorization: `Bearer ${token}` }
            });
            const blob = await resp.blob();
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `cbtpro_results_${Date.now()}.csv`;
            a.click();
            URL.revokeObjectURL(url);
        } catch (e) { console.error('Export failed', e); }
        setExporting(false);
    };

    const handleExportPdf = async () => {
        setExportingPdf(true);
        try {
            // Fetch all results matching current filter
            const params = Object.fromEntries(Object.entries(filters).filter(([k, v]) => v && k !== 'page' && k !== 'limit'));
            const r = await api.get('/analytics/results', { params: { ...params, limit: 10000 } });

            if (r.data.success) {
                const exportData = r.data.data;
                if (exportData.length === 0) {
                    toast.error('No results to export.');
                    setExportingPdf(false);
                    return;
                }

                const doc = new jsPDF();

                // Branding Header
                doc.setFillColor(0, 128, 128); // #008080 teal
                doc.rect(0, 0, doc.internal.pageSize.width, 40, 'F');

                doc.setTextColor(255, 255, 255);
                doc.setFontSize(22);
                doc.setFont("helvetica", "bold");
                doc.text("CBTPro Performance Analytics", 14, 25);

                // Subtitle
                doc.setFontSize(10);
                doc.setFont("helvetica", "normal");
                const filterText = `Filters: Exam=${filters.exam_type || 'All'}, Year=${filters.year || 'All'} | Gen: ${new Date().toLocaleDateString()}`;
                doc.text(filterText, 14, 34);

                doc.setTextColor(0, 0, 0);

                // Set up the autotable
                const tableColumn = ["Student Name", "Reg No.", "Exam", "Score", "Status", "Date"];
                const tableRows = [];

                exportData.forEach(row => {
                    const rowData = [
                        row.full_name,
                        row.access_code,
                        `${row.exam_type} ${row.year}`,
                        `${Number(row.score).toFixed(1)}%`,
                        row.score >= 50 ? 'PASS' : 'FAIL',
                        row.submitted_at ? new Date(row.submitted_at).toLocaleDateString() : 'N/A'
                    ];
                    tableRows.push(rowData);
                });

                autoTable(doc, {
                    head: [tableColumn],
                    body: tableRows,
                    startY: 45,
                    theme: 'grid',
                    styles: { fontSize: 9, cellPadding: 4, font: "helvetica" },
                    headStyles: { fillColor: [243, 244, 246], textColor: [75, 85, 99], fontStyle: 'bold', halign: 'left' },
                    columnStyles: {
                        3: { fontStyle: 'bold' },
                        4: { fontStyle: 'bold' } // Status
                    },
                    didParseCell: function (data) {
                        // Style Pass/Fail colors
                        if (data.section === 'body' && data.column.index === 4) {
                            if (data.cell.raw === 'PASS') {
                                data.cell.styles.textColor = [21, 128, 61]; // green-700
                            } else if (data.cell.raw === 'FAIL') {
                                data.cell.styles.textColor = [220, 38, 38]; // red-600
                            }
                        }
                        if (data.section === 'body' && data.column.index === 3) {
                            const score = parseFloat(data.cell.raw);
                            if (score >= 70) data.cell.styles.textColor = [21, 128, 61];
                            else if (score >= 50) data.cell.styles.textColor = [217, 119, 6];
                            else data.cell.styles.textColor = [220, 38, 38];
                        }
                    },
                    alternateRowStyles: { fillColor: [250, 250, 250] }
                });

                // Footer
                const pageCount = doc.internal.getNumberOfPages();
                for (let i = 1; i <= pageCount; i++) {
                    doc.setPage(i);
                    doc.setFontSize(8);
                    doc.setTextColor(150);
                    doc.text(`Generated by CBTPro | Page ${i} of ${pageCount}`, 14, doc.internal.pageSize.height - 10);
                }

                // Save PDF
                doc.save(`cbtpro_analytics_${filters.exam_type || 'all'}_${Date.now()}.pdf`);
            }
        } catch (e) {
            console.error('PDF export failed', e);
            toast.error('Failed to generate PDF');
        }
        setExportingPdf(false);
    };

    const setFilter = (k, v) => setFilters(p => ({ ...p, [k]: v, page: 1 }));
    const setPage = (p) => setFilters(prev => ({ ...prev, page: p }));

    const formatScore = (n) => (n == null ? '—' : `${Number(n).toFixed(1)}%`);
    const scoreColor = (n) => n >= 70 ? 'text-green-600' : n >= 50 ? 'text-amber-500' : 'text-red-500';

    const actionLabel = {
        CREATED_STUDENT: '🧑 Created student',
        DELETED_STUDENT: '🗑️ Deleted student',
        UPDATED_STUDENT: '✏️ Updated student',
        RESET_ATTEMPTS: '🔄 Reset attempts',
        BULK_CREATED_STUDENTS: '👥 Bulk created students',
        CREATED_QUESTION: '❓ Created question',
        UPDATED_QUESTION: '✏️ Updated question',
        DELETED_QUESTION: '🗑️ Deleted question',
        BULK_CSV_UPLOAD: '📤 Bulk CSV upload',
    };

    if (loading) return (
        <div className="flex items-center justify-center h-64">
            <div className="animate-spin h-9 w-9 rounded-full border-4 border-[#008080] border-t-transparent" />
        </div>
    );

    return (
        <div className="p-6 md:p-8 space-y-8">
            {/* ─── Header ─────────────────────────────────────────────────────────── */}
            <div className="flex items-start justify-between">
                <div>
                    <h2 className="text-2xl font-black text-gray-900">Analytics</h2>
                    <p className="text-gray-500 text-sm mt-1">Performance insights and exam results</p>
                </div>
                <div className="flex items-center gap-3">
                    <button
                        onClick={handleExport}
                        disabled={exporting || exportingPdf}
                        className="flex items-center gap-2 px-5 py-2.5 bg-white border border-gray-200 hover:bg-gray-50 text-gray-700 rounded-xl font-bold text-sm transition-colors shadow-sm disabled:opacity-50"
                    >
                        <Download size={16} />
                        {exporting ? 'Exporting…' : 'Export CSV'}
                    </button>
                    <button
                        onClick={handleExportPdf}
                        disabled={exporting || exportingPdf}
                        className="flex items-center gap-2 px-5 py-2.5 bg-[#008080] hover:bg-[#006666] text-white rounded-xl font-bold text-sm transition-colors shadow-md shadow-[#008080]/20 disabled:opacity-50"
                    >
                        <FileText size={16} />
                        {exportingPdf ? 'Generating PDF…' : 'Download PDF'}
                    </button>
                </div>
            </div>

            {/* ─── KPI Row ─────────────────────────────────────────────────────────── */}
            {overview && (
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                    <KpiCard icon={Users} label="Total Students" value={overview.total_students.toLocaleString()} />
                    <KpiCard icon={TrendingUp} label="Total Attempts" value={overview.total_attempts.toLocaleString()} bg="bg-blue-100" color="text-blue-600" />
                    <KpiCard icon={Award} label="Avg Score" value={`${overview.average_score}%`} bg="bg-amber-100" color="text-amber-600"
                        sub={overview.top_subject ? `Best: ${overview.top_subject.name}` : ''} />
                    <KpiCard icon={Target} label="Pass Rate" value={`${overview.pass_rate}%`}
                        bg={overview.pass_rate >= 50 ? 'bg-green-100' : 'bg-red-100'}
                        color={overview.pass_rate >= 50 ? 'text-green-600' : 'text-red-600'}
                        sub={overview.weak_subject ? `Weakest: ${overview.weak_subject.name}` : ''} />
                </div>
            )}

            {/* ─── Charts Row ────────────────────────────────────────────────────── */}
            <div className="grid lg:grid-cols-2 gap-6">
                {/* Score Distribution Bar Chart */}
                <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5">
                    <h3 className="font-black text-gray-900 mb-4">Score Distribution</h3>
                    {distribution.length === 0 ? (
                        <div className="h-48 flex items-center justify-center text-gray-400 font-semibold text-sm">No data yet</div>
                    ) : (
                        <ResponsiveContainer width="100%" height={220}>
                            <BarChart data={distribution} barCategoryGap="30%">
                                <CartesianGrid strokeDasharray="3 3" stroke="#f3f4f6" />
                                <XAxis dataKey="range" tick={{ fontSize: 12, fontWeight: 700, fill: '#6b7280' }} />
                                <YAxis tick={{ fontSize: 12, fill: '#6b7280' }} />
                                <Tooltip content={<CustomTooltip />} />
                                <Bar dataKey="count" name="Students" radius={[6, 6, 0, 0]}>
                                    {distribution.map((entry) => (
                                        <Cell key={entry.range} fill={DIST_COLORS[entry.range] || '#008080'} />
                                    ))}
                                </Bar>
                            </BarChart>
                        </ResponsiveContainer>
                    )}
                </div>

                {/* Subject Performance Radar/Bar */}
                <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5">
                    <h3 className="font-black text-gray-900 mb-4">Subject Performance</h3>
                    {subjects.length === 0 ? (
                        <div className="h-48 flex items-center justify-center text-gray-400 font-semibold text-sm">No data yet</div>
                    ) : subjects.length <= 6 ? (
                        <ResponsiveContainer width="100%" height={220}>
                            <RadarChart data={subjects.map(s => ({ subject: s.subject_code, score: s.avg_score || 0 }))}>
                                <PolarGrid stroke="#f3f4f6" />
                                <PolarAngleAxis dataKey="subject" tick={{ fontSize: 11, fontWeight: 700, fill: '#6b7280' }} />
                                <PolarRadiusAxis domain={[0, 100]} tick={{ fontSize: 10, fill: '#9ca3af' }} />
                                <Radar name="Avg Score" dataKey="score" stroke="#008080" fill="#008080" fillOpacity={0.25} />
                                <Tooltip content={<CustomTooltip />} />
                            </RadarChart>
                        </ResponsiveContainer>
                    ) : (
                        <ResponsiveContainer width="100%" height={220}>
                            <BarChart data={subjects.slice(0, 10).map(s => ({ name: s.subject_code, score: s.avg_score || 0 }))} layout="vertical">
                                <CartesianGrid strokeDasharray="3 3" stroke="#f3f4f6" />
                                <XAxis type="number" domain={[0, 100]} tick={{ fontSize: 11, fill: '#6b7280' }} />
                                <YAxis type="category" dataKey="name" tick={{ fontSize: 11, fontWeight: 700, fill: '#6b7280' }} width={50} />
                                <Tooltip content={<CustomTooltip />} />
                                <Bar dataKey="score" name="Avg Score" fill="#008080" radius={[0, 6, 6, 0]} />
                            </BarChart>
                        </ResponsiveContainer>
                    )}
                </div>
            </div>

            {/* ─── Subject Leaderboard Table ─────────────────────────────────────── */}
            {subjects.length > 0 && (
                <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
                    <div className="px-5 py-4 border-b border-gray-100 bg-gray-50/50">
                        <h3 className="font-black text-gray-900 text-sm">Subject Leaderboard</h3>
                    </div>
                    <div className="overflow-x-auto">
                        <table className="w-full text-sm">
                            <thead>
                                <tr className="text-left bg-gray-50">
                                    <th className="px-5 py-3 font-black text-gray-500 text-xs uppercase tracking-widest">Subject</th>
                                    <th className="px-5 py-3 font-black text-gray-500 text-xs uppercase tracking-widest">Avg Score</th>
                                    <th className="px-5 py-3 font-black text-gray-500 text-xs uppercase tracking-widest">Attempts</th>
                                    <th className="px-5 py-3 font-black text-gray-500 text-xs uppercase tracking-widest hidden md:table-cell">Score Bar</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-50">
                                {subjects.map((s, i) => (
                                    <tr key={s.subject_id} className="hover:bg-gray-50/50">
                                        <td className="px-5 py-3 font-bold text-gray-800">
                                            <span className="text-gray-400 font-black mr-2">#{i + 1}</span>
                                            {s.subject_name}
                                            <code className="ml-2 text-xs text-gray-400 bg-gray-100 px-1.5 py-0.5 rounded">{s.subject_code}</code>
                                        </td>
                                        <td className="px-5 py-3">
                                            <span className={`font-black text-base ${scoreColor(s.avg_score)}`}>{formatScore(s.avg_score)}</span>
                                        </td>
                                        <td className="px-5 py-3 text-gray-600 font-semibold">{s.total_attempts}</td>
                                        <td className="px-5 py-3 hidden md:table-cell w-48">
                                            <div className="bg-gray-100 rounded-full h-2.5">
                                                <div
                                                    className="h-2.5 rounded-full transition-all"
                                                    style={{ width: `${Math.min(s.avg_score || 0, 100)}%`, background: s.avg_score >= 60 ? '#008080' : s.avg_score >= 40 ? '#F59E0B' : '#EF4444' }}
                                                />
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}

            {/* ─── Results Table ─────────────────────────────────────────────────── */}
            <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
                <div className="px-5 py-4 border-b border-gray-100 bg-gray-50/50 flex flex-wrap gap-3 items-center justify-between">
                    <h3 className="font-black text-gray-900 text-sm flex items-center gap-2">
                        <Filter size={15} /> Results — {results.total} total
                    </h3>
                    <div className="flex gap-2 flex-wrap">
                        <select value={filters.exam_type} onChange={e => setFilter('exam_type', e.target.value)}
                            className="px-3 py-1.5 bg-white border border-gray-200 rounded-lg text-xs font-bold outline-none cursor-pointer">
                            <option value="">All Types</option>
                            {['JAMB', 'WAEC', 'NECO'].map(t => <option key={t} value={t}>{t}</option>)}
                        </select>
                        <input type="number" placeholder="Year" value={filters.year}
                            onChange={e => setFilter('year', e.target.value)}
                            className="w-20 px-3 py-1.5 bg-white border border-gray-200 rounded-lg text-xs font-bold outline-none" />
                    </div>
                </div>

                <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                        <thead>
                            <tr className="bg-gray-50 border-b border-gray-100 text-xs text-left">
                                <th className="px-5 py-3 font-black text-gray-500 uppercase tracking-widest">Student</th>
                                <th className="px-5 py-3 font-black text-gray-500 uppercase tracking-widest">Exam</th>
                                <th className="px-5 py-3 font-black text-gray-500 uppercase tracking-widest">Score</th>
                                <th className="px-5 py-3 font-black text-gray-500 uppercase tracking-widest hidden md:table-cell">Submitted</th>
                                <th className="px-5 py-3"></th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-50">
                            {results.data.length === 0 ? (
                                <tr><td colSpan={5} className="px-5 py-10 text-center text-gray-400 font-semibold">No results found</td></tr>
                            ) : results.data.map(row => (
                                <tr key={row.attempt_id} className="hover:bg-gray-50/50 transition-colors">
                                    <td className="px-5 py-3">
                                        <p className="font-bold text-gray-800">{row.full_name}</p>
                                        <code className="text-xs text-gray-400">{row.access_code}</code>
                                    </td>
                                    <td className="px-5 py-3 font-semibold text-gray-600">{row.exam_type} <span className="text-gray-400">{row.year}</span></td>
                                    <td className="px-5 py-3">
                                        <div className="flex items-center gap-2">
                                            <span className={`font-black text-base ${scoreColor(row.score)}`}>{formatScore(row.score)}</span>
                                            <span className={`text-xs font-bold px-2 py-0.5 rounded-lg ${row.score >= 50 ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-600'}`}>
                                                {row.score >= 50 ? 'PASS' : 'FAIL'}
                                            </span>
                                        </div>
                                    </td>
                                    <td className="px-5 py-3 hidden md:table-cell text-gray-500 font-semibold text-xs">
                                        {row.submitted_at ? new Date(row.submitted_at).toLocaleString() : '—'}
                                    </td>
                                    <td className="px-5 py-3">
                                        <button
                                            onClick={() => navigate(`/admin/analytics/student/${row.student_id}`)}
                                            className="p-2 text-gray-400 hover:text-[#008080] hover:bg-[#008080]/5 rounded-lg transition-colors"
                                            title="View Report"
                                        >
                                            <ExternalLink size={15} />
                                        </button>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>

                {/* Pagination */}
                {results.pages > 1 && (
                    <div className="flex items-center justify-center gap-3 p-4 border-t border-gray-100">
                        <button onClick={() => setPage(Math.max(1, results.page - 1))} disabled={results.page === 1}
                            className="p-2 bg-white border border-gray-200 rounded-xl hover:border-gray-300 disabled:opacity-40 transition-colors">
                            <ChevronLeft size={16} />
                        </button>
                        <span className="text-sm font-bold text-gray-700">Page {results.page} of {results.pages}</span>
                        <button onClick={() => setPage(Math.min(results.pages, results.page + 1))} disabled={results.page === results.pages}
                            className="p-2 bg-white border border-gray-200 rounded-xl hover:border-gray-300 disabled:opacity-40 transition-colors">
                            <ChevronRight size={16} />
                        </button>
                    </div>
                )}
            </div>

            {/* ─── Activity Log ──────────────────────────────────────────────────── */}
            {logs.length > 0 && (
                <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
                    <div className="px-5 py-4 border-b border-gray-100 bg-gray-50/50">
                        <h3 className="font-black text-gray-900 text-sm">Recent Admin Activity</h3>
                    </div>
                    <div className="divide-y divide-gray-50 max-h-64 overflow-y-auto">
                        {logs.map(log => (
                            <div key={log.id} className="px-5 py-3 flex items-start gap-3">
                                <span className="text-sm">{actionLabel[log.action] || `⚙️ ${log.action}`}</span>
                                <div className="flex-1 min-w-0">
                                    <p className="text-sm font-semibold text-gray-700 truncate">{log.target}</p>
                                    <p className="text-xs text-gray-400 font-semibold mt-0.5">
                                        by <span className="text-[#008080]">{log.admin_username}</span> · {new Date(log.created_at).toLocaleString()}
                                    </p>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            )}
        </div>
    );
};

export default AnalyticsDashboard;
