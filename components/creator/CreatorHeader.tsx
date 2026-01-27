
import React from 'react';
import { ICONS } from '../../constants';
import CalendarFilter, { DateRange } from '../CalendarFilter';

interface CreatorHeaderProps {
  points: number;
  title: string;
  dateRange?: DateRange;
  onDateChange?: (range: DateRange) => void;
}

const CreatorHeader: React.FC<CreatorHeaderProps> = ({ 
    points, 
    title, 
    dateRange,
    onDateChange
}) => {
  return (
    <header className="sticky top-0 z-20 bg-[#0D0D14]/80 backdrop-blur-md p-4 md:p-6 border-b border-slate-800 flex items-center justify-between flex-wrap gap-4 supports-[backdrop-filter]:bg-[#0D0D14]/60">
      <div className="flex items-center gap-4 flex-wrap">
        <h1 className="text-xl md:text-2xl font-bold text-white">{title}</h1>
        
        {dateRange && onDateChange && (
            <CalendarFilter range={dateRange} onChange={onDateChange} />
        )}
      </div>
      <div className="flex items-center gap-4">
        <div className="flex items-center gap-2 bg-[#191924] px-3 py-1.5 rounded-lg border border-slate-700">
            <span className="text-white font-bold">{points}</span>
            <span className="text-pink-400">{ICONS.points}</span>
        </div>
      </div>
    </header>
  );
};

export default CreatorHeader;
