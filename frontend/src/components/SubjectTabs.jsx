import React from 'react';

const SubjectTabs = React.memo(({ subjects, activeSubject, onSelectSubject, answers }) => {
    return (
        <div className="bg-white border-b border-gray-100 flex overflow-x-auto shadow-sm sticky top-0 z-20 scrollbar-hide">
            <div className="flex flex-1 max-w-7xl mx-auto px-4 md:px-6">
                {subjects.map((subject) => {
                    const total = subject.questions.length;
                    const answered = subject.questions.filter((q) => answers[q.id]).length;
                    const isActive = activeSubject === subject.name;
                    const isCompleted = answered === total && total > 0;
                    const isNotStarted = answered === 0;
                    const isInProgress = answered > 0 && answered < total;

                    let statusDotColor = 'bg-gray-300';
                    let statusBgColor = 'bg-gray-100';
                    let statusTextColor = 'text-gray-500';

                    if (isCompleted) {
                        statusDotColor = 'bg-emerald-500';
                        statusBgColor = 'bg-emerald-50';
                        statusTextColor = 'text-emerald-700';
                    } else if (isInProgress) {
                        statusDotColor = 'bg-amber-500';
                        statusBgColor = 'bg-amber-50';
                        statusTextColor = 'text-amber-700';
                    } else if (isNotStarted) {
                        statusDotColor = 'bg-red-400';
                        statusBgColor = 'bg-red-50';
                        statusTextColor = 'text-red-700';
                    }

                    return (
                        <button
                            key={subject.name}
                            onClick={() => onSelectSubject(subject.name)}
                            className={`group relative flex-1 min-w-[150px] px-6 py-4 text-center transition-all duration-300 border-b-2
                                ${isActive
                                    ? 'border-[#008080] text-[#008080] bg-[#008080]/5'
                                    : 'border-transparent text-gray-500 hover:text-gray-700 hover:bg-gray-50'
                                }`}
                        >
                            <div className="flex flex-col items-center gap-1.5">
                                <span className={`font-black text-sm uppercase tracking-wider ${isActive ? 'text-[#008080]' : 'text-gray-600 group-hover:text-gray-900'} transition-colors`}>
                                    {subject.name}
                                </span>
                                <div className="flex items-center gap-1.5">
                                    <span className={`w-1.5 h-1.5 rounded-full ${statusDotColor} shadow-sm`} />
                                    <span className={`text-[11px] font-bold px-2 py-0.5 rounded-md ${statusBgColor} ${statusTextColor}`}>
                                        {answered}/{total}
                                    </span>
                                </div>
                            </div>

                            {/* Animated progress bar indicator at the bottom */}
                            {total > 0 && (
                                <div className="absolute bottom-0 left-0 h-1 bg-emerald-500 transition-all duration-500 opacity-20" style={{ width: `${(answered / total) * 100}%` }} />
                            )}
                        </button>
                    );
                })}
            </div>
        </div>
    );
});

export default SubjectTabs;
