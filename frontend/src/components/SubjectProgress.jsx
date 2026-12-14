import React from 'react';

const SubjectProgress = React.memo(({ subjects, answers }) => {
    // Calculate global progress
    const totalQuestions = subjects.reduce((acc, sub) => acc + sub.questions.length, 0);
    const totalAnswered = subjects.reduce((acc, sub) => {
        return acc + sub.questions.filter(q => answers[q.id]).length;
    }, 0);

    const progressPercent = totalQuestions > 0 ? (totalAnswered / totalQuestions) * 100 : 0;

    return (
        <div className="bg-white border-b border-gray-100 px-4 py-3 shadow-[0_4px_20px_-15px_rgba(0,0,0,0.1)] relative z-10 transition-all">
            <div className="max-w-7xl mx-auto flex items-center gap-4">
                <div className="flex-1">
                    <div className="flex justify-between items-center mb-1.5">
                        <span className="text-xs font-bold text-gray-500 uppercase tracking-widest">Global Progress</span>
                        <span className="text-xs font-black text-[#008080]">{Math.round(progressPercent)}% ({totalAnswered}/{totalQuestions})</span>
                    </div>
                    <div className="h-2 w-full bg-gray-100 rounded-full overflow-hidden flex">
                        <div
                            className="bg-[#008080] h-full rounded-full transition-all duration-700 ease-out"
                            style={{ width: `${progressPercent}%` }}
                        />
                    </div>
                </div>
            </div>
        </div>
    );
});

export default SubjectProgress;
