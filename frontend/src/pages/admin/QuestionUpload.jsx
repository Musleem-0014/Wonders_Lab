import React, { useState, useRef } from 'react';
import { Upload, FileText, AlertTriangle, CheckCircle2, Download, X } from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../../lib/api';

const CSV_TEMPLATE = `exam_type,year,subject_code,category,category_order,group_title,group_order,passage_text,question_order,question,option_a,option_b,option_c,option_d,correct_option,explanation,image_url
JAMB,2023,ENG,Passage,1,Comprehension 1,1,"The quick brown fox jumps over the lazy dog.",1,"What did the fox do?",Jump,Eat,Sleep,Run,A,"The passage states the fox jumps.",
JAMB,2023,ENG,Grammar,2,,, ,1,"Which of the following is a pronoun?",After,Before,He,When,C,"'He' is a personal pronoun",
WAEC,2023,BIO,,1,,1, ,1,"Photosynthesis occurs in the?",Nucleus,Mitochondria,Chloroplast,Vacuole,C,"Chloroplast contains chlorophyll for photosynthesis",
`;

const downloadTemplate = () => {
    const blob = new Blob([CSV_TEMPLATE], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'cbtpro_questions_template.csv';
    a.click();
    URL.revokeObjectURL(url);
};

const QuestionUpload = () => {
    const [file, setFile] = useState(null);
    const [uploading, setUploading] = useState(false);
    const [result, setResult] = useState(null);
    const [dragOver, setDragOver] = useState(false);
    const inputRef = useRef();

    const handleFile = (f) => {
        if (!f) return;
        if (!f.name.toLowerCase().endsWith('.csv')) {
            toast.error('Only .csv files are accepted');
            return;
        }
        setFile(f);
        setResult(null);
    };

    const handleDrop = (e) => {
        e.preventDefault();
        setDragOver(false);
        const f = e.dataTransfer.files[0];
        handleFile(f);
    };

    const handleUpload = async () => {
        if (!file) return;
        setUploading(true);
        setResult(null);

        const formData = new FormData();
        formData.append('file', file);

        try {
            const r = await api.post('/questions/bulk-upload', formData, {
                headers: { 'Content-Type': 'multipart/form-data' }
            });
            if (r.data.success) {
                setResult(r.data.data);
                if (r.data.data.failed > 0) {
                    toast.error(`Processed with ${r.data.data.failed} errors`);
                } else {
                    toast.success(`Successfully uploaded ${r.data.data.inserted} questions!`);
                }
            }
        } catch (err) {
            toast.error('Upload failed');
            setResult({ error: err.response?.data?.error || 'Upload failed. Check your file and try again.' });
        } finally {
            setUploading(false);
        }
    };

    return (
        <div className="p-4 md:p-6 lg:p-8 w-full max-w-5xl">
            <div className="mb-6">
                <h2 className="text-2xl font-black text-gray-900">Bulk Question Upload</h2>
                <p className="text-gray-500 text-sm mt-1">Upload questions in bulk using a formatted CSV file.</p>
            </div>

            {/* Template Download */}
            <div className="bg-[#008080]/5 border border-[#008080]/20 rounded-2xl p-4 md:p-6 mb-6 flex flex-col md:flex-row items-start md:items-center gap-4 md:gap-5 w-full">
                <div className="hidden md:flex h-12 w-12 rounded-xl bg-[#008080]/10 items-center justify-center shrink-0">
                    <FileText size={24} className="text-[#008080]" />
                </div>
                <div className="flex-1 min-w-0 w-full relative">
                    <div className="flex items-center justify-between mb-1">
                        <p className="font-black text-gray-900 text-lg flex items-center gap-2">
                            <FileText size={20} className="text-[#008080] md:hidden" /> Download CSV Template
                        </p>
                        <button onClick={downloadTemplate}
                            className="md:hidden shrink-0 flex items-center gap-1.5 px-3 py-1.5 bg-[#008080] text-white rounded-lg text-xs font-bold shadow-sm shadow-[#008080]/20">
                            <Download size={14} /> Get CSV
                        </button>
                    </div>
                    <p className="text-sm text-gray-500 mt-1">Use this exact format for your questions. Make sure subject codes match what you created in Exam Setup.</p>
                    <p className="text-xs font-mono text-gray-400 mt-2 bg-white border border-gray-200 rounded-lg p-2 overflow-x-auto whitespace-nowrap">
                        exam_type · year · subject_code · category · category_order(opt) · group_title(opt) · group_order(opt) · passage_text(opt) · question_order(opt) · question · option_a · option_b · option_c · option_d · correct_option · explanation · image_url(opt)
                    </p>
                    <p className="text-xs text-gray-400 mt-2 leading-relaxed">
                        💡 <strong>Math notation:</strong> Use LaTeX syntax in question/option fields — e.g. <code className="bg-gray-100 px-1 rounded">$x^2 + y^2$</code> for inline or <code className="bg-gray-100 px-1 rounded">{"$$\\frac{a}{b}$$"}</code> for display math.<br />
                        🖼️ <strong>image_url:</strong> Leave blank in CSV — upload diagram images directly from the Question Bank after upload.
                    </p>
                </div>
                <button onClick={downloadTemplate}
                    className="hidden md:flex shrink-0 items-center gap-2 px-5 py-2.5 bg-[#008080] text-white rounded-xl text-sm font-bold hover:bg-[#006666] transition-colors shadow-md shadow-[#008080]/20">
                    <Download size={16} /> Download Template
                </button>
            </div>

            {/* Drop Zone */}
            <div
                className={`border-2 border-dashed rounded-2xl p-8 md:p-12 text-center transition-all mb-6 cursor-pointer w-full
          ${dragOver ? 'border-[#008080] bg-[#008080]/5' : 'border-gray-200 bg-gray-50 hover:border-gray-300'}`}
                onDragOver={e => { e.preventDefault(); setDragOver(true); }}
                onDragLeave={() => setDragOver(false)}
                onDrop={handleDrop}
                onClick={() => inputRef.current.click()}
            >
                <input ref={inputRef} type="file" accept=".csv" className="hidden"
                    onChange={e => handleFile(e.target.files[0])} />

                {file ? (
                    <div className="flex flex-col items-center gap-2">
                        <div className="h-12 w-12 bg-green-100 rounded-xl flex items-center justify-center mb-1">
                            <FileText size={24} className="text-green-600" />
                        </div>
                        <p className="font-black text-gray-900">{file.name}</p>
                        <p className="text-sm text-gray-500 font-semibold">{(file.size / 1024).toFixed(1)} KB</p>
                        <button onClick={(e) => { e.stopPropagation(); setFile(null); setResult(null); }}
                            className="flex items-center gap-1.5 text-red-500 text-sm font-bold mt-2 hover:underline">
                            <X size={14} /> Remove
                        </button>
                    </div>
                ) : (
                    <div className="flex flex-col items-center gap-2 text-gray-400">
                        <Upload size={32} className="mb-2" />
                        <p className="font-black text-gray-700">Drop your CSV here</p>
                        <p className="text-sm font-semibold">or <span className="text-[#008080] underline">click to browse</span></p>
                        <p className="text-xs mt-1">Max 5MB · .csv only</p>
                    </div>
                )}
            </div>

            {/* Upload Button */}
            {file && !result && (
                <button onClick={handleUpload} disabled={uploading}
                    className="w-full py-4 bg-[#008080] hover:bg-[#006666] text-white rounded-2xl font-black text-base transition-colors shadow-lg shadow-[#008080]/20 disabled:opacity-70 flex items-center justify-center gap-2">
                    {uploading ? (
                        <><div className="h-5 w-5 border-2 border-white/30 border-t-white rounded-full animate-spin" /> Processing...</>
                    ) : (
                        <><Upload size={20} /> Upload {file.name}</>
                    )}
                </button>
            )}

            {/* Results */}
            {result && (
                <div className="mt-6 space-y-4">
                    {result.error ? (
                        <div className="bg-red-50 border border-red-200 rounded-2xl p-5 flex gap-3">
                            <AlertTriangle size={22} className="text-red-500 shrink-0 mt-0.5" />
                            <div>
                                <p className="font-bold text-red-700">Upload Failed</p>
                                <p className="text-sm text-red-600 mt-1">{result.error}</p>
                            </div>
                        </div>
                    ) : (
                        <>
                            {/* Summary */}
                            <div className="grid grid-cols-2 gap-4">
                                <div className="bg-green-50 border border-green-200 rounded-2xl p-5 text-center">
                                    <CheckCircle2 size={28} className="text-green-500 mx-auto mb-2" />
                                    <p className="text-3xl font-black text-green-700">{result.inserted}</p>
                                    <p className="text-sm font-semibold text-green-600 mt-1">Questions Inserted</p>
                                </div>
                                <div className={`border rounded-2xl p-5 text-center ${result.failed > 0 ? 'bg-red-50 border-red-200' : 'bg-gray-50 border-gray-200'}`}>
                                    <AlertTriangle size={28} className={`mx-auto mb-2 ${result.failed > 0 ? 'text-red-400' : 'text-gray-300'}`} />
                                    <p className={`text-3xl font-black ${result.failed > 0 ? 'text-red-600' : 'text-gray-400'}`}>{result.failed}</p>
                                    <p className={`text-sm font-semibold mt-1 ${result.failed > 0 ? 'text-red-500' : 'text-gray-400'}`}>Rows Failed</p>
                                </div>
                            </div>

                            {/* Errors Detail */}
                            {result.errors?.length > 0 && (
                                <div className="bg-amber-50 border border-amber-200 rounded-2xl p-5">
                                    <p className="font-bold text-amber-800 mb-3">Row Errors</p>
                                    <div className="space-y-1.5 max-h-48 overflow-y-auto">
                                        {result.errors.map((e, i) => (
                                            <div key={i} className="text-xs font-semibold text-amber-700 bg-white/60 rounded-lg px-3 py-1.5">
                                                <span className="text-amber-500 font-black mr-2">Row {e.row}:</span>{e.error}
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )}

                            <button onClick={() => { setFile(null); setResult(null); }}
                                className="w-full py-3 bg-white border border-gray-200 rounded-xl font-bold text-gray-700 hover:border-gray-300 transition-colors text-sm">
                                Upload Another File
                            </button>
                        </>
                    )}
                </div>
            )}
        </div>
    );
};

export default QuestionUpload;
