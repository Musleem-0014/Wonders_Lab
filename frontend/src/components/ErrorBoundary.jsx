import React from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';

class ErrorBoundary extends React.Component {
    constructor(props) {
        super(props);
        this.state = { hasError: false, error: null };
    }

    static getDerivedStateFromError(error) {
        // Update state so the next render will show the fallback UI
        return { hasError: true, error };
    }

    componentDidCatch(error, errorInfo) {
        console.error("ErrorBoundary caught an error:", error, errorInfo);
    }

    render() {
        if (this.state.hasError) {
            return (
                <div className="min-h-screen flex items-center justify-center bg-gray-50 p-6">
                    <div className="max-w-md w-full bg-white rounded-3xl border border-red-100 shadow-xl p-8 text-center relative overflow-hidden">
                        {/* Background red blur glow */}
                        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-32 h-32 bg-red-400 rounded-full blur-[80px] opacity-20 pointer-events-none" />

                        <div className="relative z-10">
                            <div className="w-16 h-16 bg-red-50 text-red-500 rounded-2xl flex items-center justify-center mx-auto mb-6 border border-red-100 shadow-sm">
                                <AlertTriangle size={32} />
                            </div>

                            <h1 className="text-2xl font-black text-gray-900 mb-2">Something went wrong</h1>
                            <p className="text-gray-500 text-sm font-semibold mb-6">
                                The application encountered an unexpected rendering error.
                                Our system has caught it to prevent a blank screen.
                            </p>

                            {this.state.error && (
                                <div className="bg-red-50 border border-red-100 rounded-xl p-4 text-left max-h-32 overflow-auto mb-6">
                                    <p className="text-xs font-mono text-red-800 wrap-break-word">
                                        {this.state.error.toString()}
                                    </p>
                                </div>
                            )}

                            <button
                                onClick={() => window.location.reload()}
                                className="w-full flex items-center justify-center gap-2 py-3.5 bg-gray-900 hover:bg-black text-white rounded-xl font-bold transition-transform active:scale-[0.98] shadow-lg shadow-gray-900/20"
                            >
                                <RefreshCw size={18} /> Reload Application
                            </button>
                        </div>
                    </div>
                </div>
            );
        }
        return this.props.children;
    }
}

export default ErrorBoundary;
