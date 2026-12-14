import React, { useEffect, useState, useCallback, useRef } from 'react';
import { Trash2, Edit3, Save, X, ChevronLeft, ChevronRight, Filter, ImagePlus, ImageOff, ZoomIn } from 'lucide-react';
import toast from 'react-hot-toast';
import Loader from '../../components/ui/Loader';
import MathRenderer from '../../components/MathRenderer';
import api from '../../lib/api';

const OPTION_LABELS = ['A', 'B', 'C', 'D'];
const SERVER_BASE = `http://${window.location.hostname}:5000`;

const QuestionList = () => {
    const [data, setData] = useState({ data: [], total: 0, page: 1, pages: 1 });
    const [loading, setLoading] = useState(true);
    const [editId, setEditId] = useState(null);
    const [editForm, setEditForm] = useState({});
    const [zoomedImage, setZoomedImage] = useState(null);
    const [uploadingImageFor, setUploadingImageFor] = useState(null);
    const imageInputRef = useRef();
    const pendingImageQuestionId = useRef(null);

    const [filters, setFilters] = useState({ exam_type: '', year: '', subject_id: '', page: 1, limit: 20 });
    const [subjects, setSubjects] = useState([]);

    const fetchQuestions = useCallback(async () => {
        setLoading(true);
        try {
            const params = Object.fromEntries(Object.entries(filters).filter(([, v]) => v !== ''));
            const r = await api.get('/questions', { params });
            if (r.data.success) setData(r.data);
        } catch (e) { console.error(e); }
        setLoading(false);
    }, [filters]);

    useEffect(() => {
        api.get('/exams/subjects').then(r => { if (r.data.success) setSubjects(r.data.data); });
    }, []);

    useEffect(() => { fetchQuestions(); }, [fetchQuestions]);

    const handleDelete = async (id) => {
        if (!window.confirm('Delete this question permanently?')) return;
        try {
            await api.delete(`/questions/${id}`);
            fetchQuestions();
            toast.success('Question deleted');
        } catch (e) { toast.error('Failed to delete'); }
    };

    const startEdit = (q) => {
        setEditId(q.id);
        setEditForm({
            question_text: q.question_text,
            option_a: q.option_a, option_b: q.option_b,
            option_c: q.option_c, option_d: q.option_d,
            correct_option: q.correct_option,
            explanation: q.explanation || '',
        });
    };

    const handleSaveEdit = async (id) => {
        try {
            await api.put(`/questions/${id}`, editForm);
            setEditId(null);
            fetchQuestions();
            toast.success('Question updated');
        } catch (e) { toast.error(e.response?.data?.error || 'Update failed'); }
    };

    const handleImageUpload = async (questionId, file) => {
        if (!file) return;
        const allowed = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'];
        if (!allowed.includes(file.type)) {
            toast.error('Only image files (JPEG, PNG, GIF, WebP) are allowed');
            return;
        }
        if (file.size > 5 * 1024 * 1024) {
            toast.error('Image must be under 5MB');
            return;
        }

        setUploadingImageFor(questionId);
        try {
            const formData = new FormData();
            formData.append('image', file);
            const res = await api.post(`/questions/${questionId}/image`, formData, {
                headers: { 'Content-Type': 'multipart/form-data' }
            });
            if (res.data.success) {
                toast.success('Image uploaded!');
                fetchQuestions();
            }
        } catch (e) {
            toast.error(e.response?.data?.error || 'Image upload failed');
        } finally {
            setUploadingImageFor(null);
        }
    };

    const handleRemoveImage = async (questionId) => {
        if (!window.confirm('Remove the image from this question?')) return;
        try {
            await api.delete(`/questions/${questionId}/image`);
            toast.success('Image removed');
            fetchQuestions();
        } catch (e) {
            toast.error(e.response?.data?.error || 'Failed to remove image');
        }
    };

    const triggerImagePicker = (questionId) => {
        pendingImageQuestionId.current = questionId;
        imageInputRef.current.value = '';
        imageInputRef.current.click();
    };

    const setFilter = (key, val) => setFilters(p => ({ ...p, [key]: val, page: 1 }));
    const setPage = (p) => setFilters(prev => ({ ...prev, page: p }));

    const getImageUrl = (imageUrl) => {
        if (!imageUrl) return null;
        return imageUrl.startsWith('http') ? imageUrl : `${SERVER_BASE}${imageUrl}`;
    };

    return (
        <div className="p-6 md:p-8">
            {/* Hidden global image input */}
            <input
                ref={imageInputRef}
                type="file"
                accept="image/jpeg,image/png,image/gif,image/webp"
                className="hidden"
                onChange={e => {
                    const file = e.target.files[0];
                    if (file && pendingImageQuestionId.current) {
                        handleImageUpload(pendingImageQuestionId.current, file);
                    }
                }}
            />

            {/* Image Lightbox */}
            {zoomedImage && (
                <div
                    className="fixed inset-0 bg-black/80 backdrop-blur-sm z-999 flex items-center justify-center p-4"
                    onClick={() => setZoomedImage(null)}
                >
                    <div className="relative max-w-4xl max-h-[90vh]" onClick={e => e.stopPropagation()}>
                        <img
                            src={zoomedImage}
                            alt="Question diagram full size"
                            className="max-w-full max-h-[85vh] object-contain rounded-xl shadow-2xl"
                        />
                        <button
                            onClick={() => setZoomedImage(null)}
                            className="absolute -top-3 -right-3 h-9 w-9 bg-white rounded-full flex items-center justify-center shadow-lg hover:bg-gray-100 transition-colors"
                        >
                            <X size={18} className="text-gray-700" />
                        </button>
                    </div>
                </div>
            )}

            <div className="mb-6">
                <h2 className="text-2xl font-black text-gray-900">Question Bank</h2>
                <p className="text-gray-500 text-sm mt-1">{data.total} total questions</p>
            </div>

            {/* Filters */}
            <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4 mb-6 flex flex-wrap gap-3 items-center">
                <Filter size={16} className="text-gray-400 shrink-0" />

                <select value={filters.exam_type} onChange={e => setFilter('exam_type', e.target.value)}
                    className="px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl text-sm font-semibold outline-none focus:ring-2 focus:ring-[#008080] cursor-pointer">
                    <option value="">All Exam Types</option>
                    {['JAMB', 'WAEC', 'NECO'].map(t => <option key={t} value={t}>{t}</option>)}
                </select>

                <input type="number" placeholder="Year..." value={filters.year}
                    onChange={e => setFilter('year', e.target.value)}
                    className="w-24 px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl text-sm font-semibold outline-none focus:ring-2 focus:ring-[#008080]" />

                <select value={filters.subject_id} onChange={e => setFilter('subject_id', e.target.value)}
                    className="px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl text-sm font-semibold outline-none focus:ring-2 focus:ring-[#008080] cursor-pointer">
                    <option value="">All Subjects</option>
                    {subjects.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
                </select>

                {(filters.exam_type || filters.year || filters.subject_id) && (
                    <button onClick={() => setFilters({ exam_type: '', year: '', subject_id: '', page: 1, limit: 20 })}
                        className="text-xs font-bold text-red-500 hover:underline flex items-center gap-1">
                        <X size={12} /> Clear filters
                    </button>
                )}
            </div>

            {/* Question List */}
            <div className="space-y-3">
                {loading ? (
                    <Loader text="Loading question bank..." />
                ) : data.data.length === 0 ? (
                    <div className="bg-white rounded-2xl border border-gray-100 p-10 text-center text-gray-400 font-semibold">
                        No questions found. Try a different filter or upload questions.
                    </div>
                ) : data.data.map((q) => (
                    <div key={q.id} className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
                        {editId === q.id ? (
                            // ── Inline Edit Form ──────────────────────────────────────────────
                            <div className="p-5 space-y-3">
                                <textarea
                                    rows={3}
                                    value={editForm.question_text}
                                    onChange={e => setEditForm(p => ({ ...p, question_text: e.target.value }))}
                                    className="w-full p-3 bg-gray-50 border border-gray-200 rounded-xl text-sm font-semibold resize-none outline-none focus:ring-2 focus:ring-[#008080]"
                                    placeholder="Question text (supports LaTeX: $x^2$, $$\frac{a}{b}$$)"
                                />
                                <div className="grid grid-cols-2 gap-2">
                                    {OPTION_LABELS.map((label, i) => {
                                        const key = `option_${label.toLowerCase()}`;
                                        return (
                                            <div key={label} className="flex items-center gap-2">
                                                <span className="text-xs font-black text-gray-500 w-5 shrink-0">{label}.</span>
                                                <input type="text" value={editForm[key]}
                                                    onChange={e => setEditForm(p => ({ ...p, [key]: e.target.value }))}
                                                    placeholder={`Option ${label} (supports $math$)`}
                                                    className="flex-1 px-3 py-2 bg-gray-50 border border-gray-200 rounded-lg text-sm font-semibold outline-none focus:ring-2 focus:ring-[#008080]" />
                                            </div>
                                        );
                                    })}
                                </div>
                                <div className="flex gap-3 items-center">
                                    <select value={editForm.correct_option}
                                        onChange={e => setEditForm(p => ({ ...p, correct_option: e.target.value }))}
                                        className="px-3 py-2 bg-green-50 border border-green-200 text-green-800 rounded-xl text-sm font-bold outline-none cursor-pointer">
                                        {OPTION_LABELS.map(l => <option key={l} value={l}>Correct: {l}</option>)}
                                    </select>
                                    <input type="text" placeholder="Explanation (optional)" value={editForm.explanation}
                                        onChange={e => setEditForm(p => ({ ...p, explanation: e.target.value }))}
                                        className="flex-1 px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl text-sm outline-none focus:ring-2 focus:ring-[#008080]" />
                                </div>
                                <div className="flex gap-2 justify-end pt-2">
                                    <button onClick={() => setEditId(null)}
                                        className="px-4 py-2 rounded-xl border border-gray-200 text-sm font-bold text-gray-600 hover:bg-gray-50">
                                        Cancel
                                    </button>
                                    <button onClick={() => handleSaveEdit(q.id)}
                                        className="px-4 py-2 rounded-xl bg-[#008080] text-white text-sm font-bold hover:bg-[#006666] flex items-center gap-2">
                                        <Save size={14} /> Save
                                    </button>
                                </div>
                            </div>
                        ) : (
                            // ── Question View ─────────────────────────────────────────────────
                            <div className="p-5">
                                <div className="flex items-start justify-between gap-4 mb-3">
                                    {/* Question text with math rendering */}
                                    <div className="font-semibold text-gray-800 text-sm leading-relaxed flex-1">
                                        <MathRenderer text={q.question_text} />
                                    </div>
                                    <div className="flex gap-1.5 shrink-0">
                                        <button onClick={() => triggerImagePicker(q.id)}
                                            disabled={uploadingImageFor === q.id}
                                            title="Upload / replace diagram image"
                                            className="p-2 text-gray-400 hover:text-blue-500 hover:bg-blue-50 rounded-lg transition-colors disabled:opacity-40">
                                            {uploadingImageFor === q.id
                                                ? <div className="h-4 w-4 border-2 border-blue-400 border-t-transparent rounded-full animate-spin" />
                                                : <ImagePlus size={15} />}
                                        </button>
                                        {q.image_url && (
                                            <button onClick={() => handleRemoveImage(q.id)}
                                                title="Remove diagram image"
                                                className="p-2 text-gray-400 hover:text-orange-500 hover:bg-orange-50 rounded-lg transition-colors">
                                                <ImageOff size={15} />
                                            </button>
                                        )}
                                        <button onClick={() => startEdit(q)}
                                            className="p-2 text-gray-400 hover:text-[#008080] hover:bg-[#008080]/5 rounded-lg transition-colors">
                                            <Edit3 size={15} />
                                        </button>
                                        <button onClick={() => handleDelete(q.id)}
                                            className="p-2 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors">
                                            <Trash2 size={15} />
                                        </button>
                                    </div>
                                </div>

                                {/* Question image thumbnail */}
                                {q.image_url && (
                                    <div className="mb-3">
                                        <div className="relative inline-block group">
                                            <img
                                                src={getImageUrl(q.image_url)}
                                                alt="Question diagram"
                                                className="h-28 w-auto max-w-full object-contain rounded-lg border border-gray-200 bg-gray-50 p-1 cursor-zoom-in"
                                                onClick={() => setZoomedImage(getImageUrl(q.image_url))}
                                                onError={e => { e.target.parentElement.style.display = 'none'; }}
                                            />
                                            <div className="absolute inset-0 bg-black/0 group-hover:bg-black/10 transition-colors rounded-lg flex items-center justify-center">
                                                <ZoomIn size={20} className="text-white opacity-0 group-hover:opacity-100 transition-opacity drop-shadow-lg" />
                                            </div>
                                        </div>
                                        <p className="text-xs text-gray-400 mt-1">Diagram attached · Click to zoom</p>
                                    </div>
                                )}

                                {/* Options with math rendering */}
                                <div className="grid grid-cols-2 gap-1.5 mb-3">
                                    {OPTION_LABELS.map((label, i) => {
                                        const text = q[`option_${label.toLowerCase()}`];
                                        const isCorrect = q.correct_option === label;
                                        return (
                                            <div key={label} className={`flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-semibold
                    ${isCorrect ? 'bg-green-100 text-green-800' : 'bg-gray-50 text-gray-600'}`}>
                                                <span className={`font-black shrink-0 ${isCorrect ? 'text-green-700' : 'text-gray-400'}`}>{label}.</span>
                                                <MathRenderer text={text} />
                                            </div>
                                        );
                                    })}
                                </div>

                                <div className="flex flex-wrap gap-2 text-xs">
                                    <span className="px-2 py-0.5 rounded-md bg-[#008080]/10 text-[#008080] font-bold">{q.exam_type} {q.year}</span>
                                    <span className="px-2 py-0.5 rounded-md bg-gray-100 text-gray-500 font-semibold">{q.subject_name}</span>
                                    {q.image_url && (
                                        <span className="px-2 py-0.5 rounded-md bg-blue-50 text-blue-600 font-semibold flex items-center gap-1">
                                            <ImagePlus size={10} /> Has diagram
                                        </span>
                                    )}
                                </div>
                            </div>
                        )}
                    </div>
                ))}
            </div>

            {/* Pagination */}
            {data.pages > 1 && (
                <div className="flex items-center justify-center gap-3 mt-6">
                    <button onClick={() => setPage(Math.max(1, data.page - 1))} disabled={data.page === 1}
                        className="p-2 bg-white border border-gray-200 rounded-xl hover:border-gray-300 disabled:opacity-40 disabled:cursor-not-allowed">
                        <ChevronLeft size={18} />
                    </button>
                    <span className="text-sm font-bold text-gray-700">Page {data.page} of {data.pages}</span>
                    <button onClick={() => setPage(Math.min(data.pages, data.page + 1))} disabled={data.page === data.pages}
                        className="p-2 bg-white border border-gray-200 rounded-xl hover:border-gray-300 disabled:opacity-40 disabled:cursor-not-allowed">
                        <ChevronRight size={18} />
                    </button>
                </div>
            )}
        </div>
    );
};

export default QuestionList;
