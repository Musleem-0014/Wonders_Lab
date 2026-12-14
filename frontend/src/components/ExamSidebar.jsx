import React from 'react';

const ExamSidebar = React.memo(({ subjectData, currentQIndex, onSelectQuestion, answers }) => {
    if (!subjectData) return null;

    const { name, questions } = subjectData;

    // Group questions by category for the sidebar
    const categories = {};
    const categoryOrder = [];

    questions.forEach((q, idx) => {
        const catName = q.category || 'General Questions';
        if (!categories[catName]) {
            categories[catName] = [];
            categoryOrder.push(catName);
        }
        categories[catName].push({ ...q, globalIdx: idx });
    });

    return (
        <aside className="hidden md:flex w-64 shrink-0 bg-white border-r border-gray-100 flex-col overflow-y-auto shadow-[4px_0_24px_-10px_rgba(0,0,0,0.05)] z-10">
            <div className="p-5 border-b border-gray-50/50 bg-gray-50/30 sticky top-0 backdrop-blur-md">
                <p className="text-xs font-black text-gray-400 uppercase tracking-widest mb-1">Navigation</p>
                <h2 className="text-sm font-black text-gray-900 truncate" title={name}>{name}</h2>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-6">
                {categoryOrder.map(cat => (
                    <div key={cat} className="space-y-3">
                        {/* Category Header */}
                        <div className="flex items-center gap-2 px-1">
                            <div className="h-px bg-gray-200 flex-1"></div>
                            <span className="text-[10px] font-black tracking-widest text-[#008080] uppercase mt-[2px]">{cat}</span>
                            <div className="h-px bg-gray-200 flex-1"></div>
                        </div>

                        {/* Questions Grid mapping */}
                        <div className="grid grid-cols-4 gap-2">
                            {categories[cat].map(q => {
                                const idx = q.globalIdx;
                                const isAnswered = !!answers[q.id];
                                const isActive = currentQIndex === idx;

                                let btnClass = "w-full aspect-square rounded-xl text-xs font-bold transition-all duration-200 shadow-sm flex items-center justify-center ";

                                if (isActive) {
                                    btnClass += "bg-[#008080] text-white shadow-[#008080]/30 scale-105 border-transparent ring-2 ring-[#008080]/20 ring-offset-1";
                                } else if (isAnswered) {
                                    btnClass += "bg-[#008080]/15 text-[#008080] hover:bg-[#008080]/25 border-transparent";
                                } else {
                                    btnClass += "bg-white border border-gray-200 text-gray-500 hover:border-gray-300 hover:bg-gray-50";
                                }

                                return (
                                    <button
                                        key={q.id}
                                        onClick={() => onSelectQuestion(idx)}
                                        className={btnClass}
                                    >
                                        {idx + 1}
                                    </button>
                                );
                            })}
                        </div>
                    </div>
                ))}
            </div>
        </aside>
    );
});

export default ExamSidebar;
