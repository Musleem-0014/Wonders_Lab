import React from 'react';

/**
 * A beautiful, reusable Tailwind CSS Loader for data fetching and async actions.
 * @param {boolean} fullScreen - Centers loader vertically & horizontally on viewport
 * @param {string} text - Optional text below the spinner
 */
const Loader = ({ fullScreen = false, text = 'Loading...' }) => {
    const containerClass = fullScreen
        ? "fixed inset-0 z-50 flex flex-col items-center justify-center bg-gray-50/80 backdrop-blur-sm"
        : "flex flex-col items-center justify-center p-8 w-full h-full min-h-[12rem]";

    return (
        <div className={containerClass}>
            <div className="relative flex items-center justify-center">
                {/* Outer Ring */}
                <div className="absolute inset-0 rounded-full border-[3px] border-[#008080]/20 w-12 h-12"></div>
                {/* Spinning Inner Ring */}
                <div className="w-12 h-12 rounded-full border-[3px] border-transparent border-t-[#008080] animate-spin"></div>
            </div>
            {text && (
                <p className="mt-4 text-sm font-bold text-gray-500 uppercase tracking-widest animate-pulse">
                    {text}
                </p>
            )}
        </div>
    );
};

export default Loader;
