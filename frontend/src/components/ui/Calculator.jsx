import React, { useState, useRef, useEffect } from 'react';
import { Calculator as CalcIcon, X, Minus, Delete } from 'lucide-react';

const Calculator = () => {
    const [isOpen, setIsOpen] = useState(false);
    const [isMinimized, setIsMinimized] = useState(false);

    // Draggable state
    const [position, setPosition] = useState({ x: window.innerWidth - 350, y: window.innerHeight - 500 });
    const [isDragging, setIsDragging] = useState(false);
    const dragRef = useRef(null);
    const dragOffset = useRef({ x: 0, y: 0 });

    // Calculator state
    const [display, setDisplay] = useState('0');
    const [equation, setEquation] = useState('');
    const [previousValue, setPreviousValue] = useState(null);
    const [operator, setOperator] = useState(null);
    const [waitingForNewValue, setWaitingForNewValue] = useState(false);

    // Initial position adjust so it's not off-screen on smaller screens
    useEffect(() => {
        const handleResize = () => {
            setPosition(prev => ({
                x: Math.min(prev.x, window.innerWidth - 320),
                y: Math.min(prev.y, window.innerHeight - 450)
            }));
        };
        window.addEventListener('resize', handleResize);
        // Set initial position based on current window size
        handleResize();
        return () => window.removeEventListener('resize', handleResize);
    }, []);

    // Drag logic
    useEffect(() => {
        const handleMouseMove = (e) => {
            if (!isDragging) return;
            // Calculate new position
            let newX = e.clientX - dragOffset.current.x;
            let newY = e.clientY - dragOffset.current.y;

            // Constrain to window bounds
            const maxX = window.innerWidth - 300; // approx width
            const maxY = window.innerHeight - 400; // approx height

            newX = Math.max(0, Math.min(newX, maxX));
            newY = Math.max(0, Math.min(newY, maxY));

            setPosition({ x: newX, y: newY });
        };

        const handleMouseUp = () => {
            setIsDragging(false);
        };

        if (isDragging) {
            document.addEventListener('mousemove', handleMouseMove);
            document.addEventListener('mouseup', handleMouseUp);
        }

        return () => {
            document.removeEventListener('mousemove', handleMouseMove);
            document.removeEventListener('mouseup', handleMouseUp);
        };
    }, [isDragging]);

    const handleDragStart = (e) => {
        if (e.target.closest('button')) return; // Don't drag if clicking a button
        setIsDragging(true);
        dragOffset.current = {
            x: e.clientX - position.x,
            y: e.clientY - position.y
        };
    };

    // Calculator logic
    const inputDigit = (digit) => {
        if (waitingForNewValue) {
            setDisplay(String(digit));
            setWaitingForNewValue(false);
        } else {
            setDisplay(display === '0' ? String(digit) : display + digit);
        }
    };

    const inputDecimal = () => {
        if (waitingForNewValue) {
            setDisplay('0.');
            setWaitingForNewValue(false);
            return;
        }
        if (display.indexOf('.') === -1) {
            setDisplay(display + '.');
        }
    };

    const clearAll = () => {
        setDisplay('0');
        setEquation('');
        setPreviousValue(null);
        setOperator(null);
        setWaitingForNewValue(false);
    };

    const backspace = () => {
        if (waitingForNewValue) return;
        setDisplay(display.length > 1 ? display.slice(0, -1) : '0');
    };

    const performOperation = (nextOperator) => {
        const inputValue = parseFloat(display);

        if (previousValue == null) {
            setPreviousValue(inputValue);
            setEquation(`${inputValue} ${nextOperator}`);
        } else if (operator) {
            const currentValue = previousValue || 0;
            let newValue = currentValue;

            if (operator === '+') newValue = currentValue + inputValue;
            else if (operator === '-') newValue = currentValue - inputValue;
            else if (operator === '*') newValue = currentValue * inputValue;
            else if (operator === '/') newValue = currentValue / inputValue;

            setPreviousValue(newValue);
            setDisplay(String(newValue));
            setEquation(`${newValue} ${nextOperator !== '=' ? nextOperator : ''}`);
        }

        setWaitingForNewValue(true);
        setOperator(nextOperator !== '=' ? nextOperator : null);
        if (nextOperator === '=') {
            setEquation('');
        }
    };

    const inputPercent = () => {
        const value = parseFloat(display);
        setDisplay(String(value / 100));
    };

    if (!isOpen) {
        return (
            <button
                onClick={() => setIsOpen(true)}
                className="fixed bottom-6 right-6 p-4 bg-gray-900 text-white rounded-full shadow-2xl hover:bg-gray-800 transition-all hover:scale-110 active:scale-95 z-50 flex items-center justify-center border-2 border-white/10"
                title="Mini Calculator"
            >
                <CalcIcon size={24} />
            </button>
        );
    }

    return (
        <div
            className={`fixed z-50 bg-white rounded-2xl shadow-[0_20px_60px_-15px_rgba(0,0,0,0.3)] border border-gray-100 overflow-hidden flex flex-col transition-all duration-300 ease-in-out
                ${isMinimized ? 'w-64 h-14' : 'w-72'}`}
            style={{
                left: `${position.x}px`,
                top: `${position.y}px`,
                transform: isDragging ? 'scale(1.02)' : 'scale(1)',
                opacity: isDragging ? 0.9 : 1
            }}
        >
            {/* Header / Drag Handle */}
            <div
                ref={dragRef}
                onMouseDown={handleDragStart}
                className="bg-gray-50 border-b border-gray-100 flex items-center justify-between px-4 py-3 cursor-move select-none"
            >
                <div className="flex items-center gap-2 text-gray-700 font-bold text-sm">
                    <CalcIcon size={16} className="text-[#008080]" />
                    Calculator
                </div>
                <div className="flex items-center gap-1">
                    <button
                        onClick={() => setIsMinimized(!isMinimized)}
                        className="p-1.5 hover:bg-gray-200 rounded-lg text-gray-500 transition-colors"
                    >
                        <Minus size={14} />
                    </button>
                    <button
                        onClick={() => setIsOpen(false)}
                        className="p-1.5 hover:bg-red-100 hover:text-red-600 rounded-lg text-gray-500 transition-colors"
                    >
                        <X size={14} />
                    </button>
                </div>
            </div>

            {/* Calculator Body */}
            {!isMinimized && (
                <div className="p-4 bg-white select-none">
                    {/* Display */}
                    <div className="bg-gray-50 rounded-xl p-4 mb-4 text-right border border-gray-100 flex flex-col justify-end min-h-[80px]">
                        <div className="text-gray-400 text-xs font-semibold h-4 mb-1 tracking-wider">
                            {equation}
                        </div>
                        <div className="text-3xl font-black text-gray-900 overflow-hidden text-ellipsis">
                            {display}
                        </div>
                    </div>

                    {/* Keypad */}
                    <div className="grid grid-cols-4 gap-2">
                        {/* Row 1 */}
                        <button onClick={clearAll} className="col-span-2 py-3 bg-red-50 text-red-600 font-bold rounded-xl hover:bg-red-100 active:bg-red-200 transition-colors">
                            C
                        </button>
                        <button onClick={backspace} className="py-3 bg-gray-100 text-gray-700 font-bold rounded-xl hover:bg-gray-200 active:bg-gray-300 transition-colors flex items-center justify-center">
                            <Delete size={18} />
                        </button>
                        <button onClick={() => performOperation('/')} className={`py-3 font-bold rounded-xl transition-colors ${operator === '/' ? 'bg-[#008080] text-white' : 'bg-gray-100 text-[#008080] hover:bg-gray-200 active:bg-gray-300'}`}>
                            ÷
                        </button>

                        {/* Row 2 */}
                        {[7, 8, 9].map(num => (
                            <button key={num} onClick={() => inputDigit(num)} className="py-3 bg-white border border-gray-100 shadow-sm text-gray-800 font-bold text-lg rounded-xl hover:bg-gray-50 active:bg-gray-100 transition-colors">
                                {num}
                            </button>
                        ))}
                        <button onClick={() => performOperation('*')} className={`py-3 font-bold rounded-xl transition-colors ${operator === '*' ? 'bg-[#008080] text-white' : 'bg-gray-100 text-[#008080] hover:bg-gray-200 active:bg-gray-300'}`}>
                            ×
                        </button>

                        {/* Row 3 */}
                        {[4, 5, 6].map(num => (
                            <button key={num} onClick={() => inputDigit(num)} className="py-3 bg-white border border-gray-100 shadow-sm text-gray-800 font-bold text-lg rounded-xl hover:bg-gray-50 active:bg-gray-100 transition-colors">
                                {num}
                            </button>
                        ))}
                        <button onClick={() => performOperation('-')} className={`py-3 font-bold text-xl rounded-xl transition-colors ${operator === '-' ? 'bg-[#008080] text-white' : 'bg-gray-100 text-[#008080] hover:bg-gray-200 active:bg-gray-300'}`}>
                            −
                        </button>

                        {/* Row 4 */}
                        {[1, 2, 3].map(num => (
                            <button key={num} onClick={() => inputDigit(num)} className="py-3 bg-white border border-gray-100 shadow-sm text-gray-800 font-bold text-lg rounded-xl hover:bg-gray-50 active:bg-gray-100 transition-colors">
                                {num}
                            </button>
                        ))}
                        <button onClick={() => performOperation('+')} className={`py-3 font-bold text-xl rounded-xl transition-colors ${operator === '+' ? 'bg-[#008080] text-white' : 'bg-gray-100 text-[#008080] hover:bg-gray-200 active:bg-gray-300'}`}>
                            +
                        </button>

                        {/* Row 5 */}
                        <button onClick={inputPercent} className="py-3 bg-white border border-gray-100 shadow-sm text-gray-800 font-bold text-lg rounded-xl hover:bg-gray-50 active:bg-gray-100 transition-colors">
                            %
                        </button>
                        <button onClick={() => inputDigit(0)} className="py-3 bg-white border border-gray-100 shadow-sm text-gray-800 font-bold text-lg rounded-xl hover:bg-gray-50 active:bg-gray-100 transition-colors">
                            0
                        </button>
                        <button onClick={inputDecimal} className="py-3 bg-white border border-gray-100 shadow-sm text-gray-800 font-bold text-xl rounded-xl hover:bg-gray-50 active:bg-gray-100 transition-colors">
                            .
                        </button>
                        <button onClick={() => performOperation('=')} className="py-3 bg-[#008080] text-white font-bold text-xl rounded-xl hover:bg-[#006666] shadow-[0_4px_14px_0_rgba(0,128,128,0.39)] transition-all">
                            =
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
};

export default Calculator;
