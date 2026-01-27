import React from 'react';
import { ICONS } from '../../constants';
import CalendarFilter, { DateRange } from '../CalendarFilter';

interface HeaderProps {
  onOpenCreateCampaign: () => void;
  credits: number;
  title?: string;
  onRefill?: () => void;
  // Date Filtering Props
  dateRange?: DateRange;
  onDateChange?: (range: DateRange) => void;
}

const ArtistHeader: React.FC<HeaderProps> = ({ 
    onOpenCreateCampaign, 
    credits, 
    title = "My Campaigns", 
    onRefill,
    dateRange,
    onDateChange
}) => {
  return (
    <header className="sticky top-0 z-20 bg-[#0D0D14]/80 backdrop-blur-md p-4 md:p-8 border-b border-slate-800 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 supports-[backdrop-filter]:bg-[#0D0D14]/60">
      <div className="flex flex-col gap-2 w-full sm:w-auto">
        <h1 className="text-xl md:text-2xl font-bold text-white leading-tight">{title}</h1>
        
        {dateRange && onDateChange && (
            <div className="flex-shrink-0">
                <CalendarFilter range={dateRange} onChange={onDateChange} />
            </div>
        )}
      </div>
      
      <div className="flex items-center gap-3 w-full sm:w-auto overflow-x-auto no-scrollbar">
        {/* Clickable Credit Display */}
        <button 
            onClick={onRefill}
            className="flex flex-shrink-0 items-center gap-2 bg-[#191924] px-3 py-2 rounded-lg border border-slate-700 hover:border-purple-500 hover:bg-slate-800 transition-all cursor-pointer group"
            title="Click to refill"
        >
            {ICONS.credits}
            <div className="text-slate-300 text-xs md:text-sm">
                <span className="text-white font-bold group-hover:text-purple-400">{new Intl.NumberFormat('en-US').format(credits)}</span> <span className="hidden xs:inline">credits</span>
            </div>
            <div className="w-4 h-4 rounded-full bg-purple-500/20 text-purple-400 hidden xs:flex items-center justify-center text-xs opacity-0 group-hover:opacity-100 transition-opacity">
                +
            </div>
        </button>
        
        <button 
          onClick={onOpenCreateCampaign}
          className="flex flex-shrink-0 items-center gap-2 bg-[#CE3BF9] hover:bg-[#b032d6] text-white font-semibold px-4 py-2 rounded-lg transition-all active:scale-95 text-sm md:text-base whitespace-nowrap"
        >
          <span className="hidden xs:inline">Create Campaign</span>
          <span className="xs:hidden">Create</span>
          {ICONS.musicNote}
        </button>
      </div>
    </header>
  );
};

export default ArtistHeader;