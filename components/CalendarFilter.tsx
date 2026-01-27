
import React, { useState, useEffect, useRef } from 'react';
import { ICONS } from '../constants';

export interface DateRange {
    start: Date | null;
    end: Date | null;
}

interface CalendarFilterProps {
    range: DateRange;
    onChange: (range: DateRange) => void;
}

const CalendarFilter: React.FC<CalendarFilterProps> = ({ range, onChange }) => {
    const [isOpen, setIsOpen] = useState(false);
    const [viewDate, setViewDate] = useState(new Date()); // Year/Month currently viewed
    const dropdownRef = useRef<HTMLDivElement>(null);

    // Initial sync
    useEffect(() => {
        if (range.start) {
            setViewDate(new Date(range.start));
        }
    }, []);

    // Close on click outside
    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
                setIsOpen(false);
            }
        };
        if (isOpen) document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, [isOpen]);

    const getDaysInMonth = (year: number, month: number) => {
        return new Date(year, month + 1, 0).getDate();
    };

    const getFirstDayOfMonth = (year: number, month: number) => {
        return new Date(year, month, 1).getDay(); // 0 = Sunday
    };

    const handleMonthChange = (offset: number) => {
        setViewDate(prev => new Date(prev.getFullYear(), prev.getMonth() + offset, 1));
    };

    const isSameDay = (d1: Date | null, d2: Date | null) => {
        if (!d1 || !d2) return false;
        return d1.getFullYear() === d2.getFullYear() && 
               d1.getMonth() === d2.getMonth() && 
               d1.getDate() === d2.getDate();
    };

    const handleDayClick = (day: number) => {
        const clickedDate = new Date(viewDate.getFullYear(), viewDate.getMonth(), day);

        // Logic for range selection
        // 1. If no range or full range selected, start new selection
        if ((!range.start && !range.end) || (range.start && range.end)) {
            onChange({ start: clickedDate, end: null });
        } 
        // 2. If start exists but no end, check validity
        else if (range.start && !range.end) {
            if (clickedDate < range.start) {
                // Clicked before start -> make it new start
                onChange({ start: clickedDate, end: null });
            } else {
                // Clicked after start -> close range
                onChange({ start: range.start, end: clickedDate });
                setIsOpen(false);
            }
        }
    };

    const handleReset = () => {
        const now = new Date();
        const start = new Date(now.getFullYear(), now.getMonth(), 1);
        const end = new Date(now.getFullYear(), now.getMonth() + 1, 0);
        onChange({ start, end });
        setViewDate(now);
        setIsOpen(false);
    };

    const formatRangeLabel = () => {
        if (!range.start) return 'Select Date';
        
        const startStr = range.start.toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
        
        if (!range.end) return range.start.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });

        // Check if full month selected (Standard "Month Year" view)
        const startOfMonth = new Date(range.start.getFullYear(), range.start.getMonth(), 1);
        const endOfMonth = new Date(range.start.getFullYear(), range.start.getMonth() + 1, 0);
        
        // Simple check if start is 1st and end is last day of same month
        if (isSameDay(range.start, startOfMonth) && isSameDay(range.end, endOfMonth)) {
             return startStr;
        }

        // Custom Range
        const s = range.start.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
        const e = range.end.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
        
        // If same year
        if (range.start.getFullYear() === range.end.getFullYear()) {
             return `${s} – ${e}`;
        }
        return `${s}, ${range.start.getFullYear()} – ${e}`;
    };

    // Render Logic
    const year = viewDate.getFullYear();
    const month = viewDate.getMonth();
    const daysInMonth = getDaysInMonth(year, month);
    const firstDay = getFirstDayOfMonth(year, month);
    
    // Days array
    const days = [];
    for (let i = 0; i < firstDay; i++) {
        days.push(<div key={`empty-${i}`} className="p-2"></div>);
    }
    for (let d = 1; d <= daysInMonth; d++) {
        const current = new Date(year, month, d);
        
        let isSelected = false;
        let isRange = false;

        if (range.start && isSameDay(range.start, current)) isSelected = true;
        if (range.end && isSameDay(range.end, current)) isSelected = true;
        
        if (range.start && range.end && current > range.start && current < range.end) {
            isRange = true;
        }

        days.push(
            <button
                key={d}
                onClick={() => handleDayClick(d)}
                className={`
                    w-8 h-8 rounded-full text-xs flex items-center justify-center transition-colors
                    ${isSelected ? 'bg-purple-600 text-white font-bold' : ''}
                    ${isRange ? 'bg-purple-600/30 text-purple-200 rounded-none' : ''}
                    ${!isSelected && !isRange ? 'text-slate-300 hover:bg-slate-700' : ''}
                    ${isRange && d === 1 ? 'rounded-l-full' : ''}
                    ${isRange && d === daysInMonth ? 'rounded-r-full' : ''}
                `}
            >
                {d}
            </button>
        );
    }

    return (
        <div className="relative" ref={dropdownRef}>
            <button 
                onClick={() => setIsOpen(!isOpen)}
                className={`flex items-center gap-2 px-3 py-1.5 rounded-lg border transition-colors text-sm ${isOpen ? 'bg-slate-800 border-purple-500 text-white' : 'bg-[#191924] border-slate-700 text-slate-400 hover:bg-slate-800'}`}
            >
                {ICONS.calendar}
                <span>{formatRangeLabel()}</span>
                {ICONS.chevronDown}
            </button>

            {isOpen && (
                <div className="absolute top-full mt-2 right-0 w-72 bg-[#191924] border border-slate-700 rounded-xl shadow-2xl z-50 p-4">
                    <div className="flex justify-between items-center mb-4">
                        <button onClick={() => handleMonthChange(-1)} className="p-1 hover:bg-slate-800 rounded text-slate-400 hover:text-white">
                            {ICONS.chevronLeft}
                        </button>
                        <span className="font-bold text-white">
                            {viewDate.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}
                        </span>
                        <button onClick={() => handleMonthChange(1)} className="p-1 hover:bg-slate-800 rounded text-slate-400 hover:text-white">
                            {ICONS.chevronRight}
                        </button>
                    </div>

                    <div className="grid grid-cols-7 gap-1 mb-2">
                        {['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'].map(day => (
                            <div key={day} className="text-center text-xs font-medium text-slate-500 py-1">
                                {day}
                            </div>
                        ))}
                    </div>

                    <div className="grid grid-cols-7 gap-y-1 justify-items-center">
                        {days}
                    </div>
                    
                    <div className="border-t border-slate-800 mt-4 pt-4 flex justify-between">
                         <button 
                            onClick={handleReset}
                            className="text-xs font-semibold text-purple-400 hover:text-purple-300"
                         >
                             Current Month
                         </button>
                    </div>
                </div>
            )}
        </div>
    );
};

export default CalendarFilter;
