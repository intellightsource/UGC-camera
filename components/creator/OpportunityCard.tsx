
import React from 'react';
import { ICONS } from '../../constants';
import { Opportunity } from '../../types';

interface OpportunityCardProps {
  opportunity: Opportunity;
}

const OpportunityCard: React.FC<OpportunityCardProps> = ({ opportunity }) => {
  return (
    <div className="bg-[#111119] rounded-xl border border-slate-800 overflow-hidden flex flex-col group transition-all hover:border-purple-500/50 hover:shadow-lg hover:shadow-purple-500/10">
      <div className="relative">
        <img src={opportunity.artworkUrl} alt={opportunity.title} className="w-full h-48 object-cover" />
        <div className="absolute inset-0 bg-black/30"></div>
      </div>
      <div className="p-4 flex flex-col flex-1">
        <div className="flex justify-between items-start">
            <div>
                <h3 className="text-lg font-bold text-white">{opportunity.title}</h3>
                <p className="text-sm text-slate-400">{opportunity.artist}</p>
            </div>
            <div className="flex items-center gap-1.5 bg-slate-800 px-2.5 py-1 rounded-full">
                {ICONS.points}
                <span className="text-sm font-bold text-white">{opportunity.points}</span>
            </div>
        </div>
        <div className="my-4">
            <img src={opportunity.audioWaveUrl} alt="Audio Waveform" className="w-full opacity-50"/>
        </div>
        <div className="mt-auto">
             <p className="text-xs text-center text-slate-500 mb-2">{opportunity.challengeType}</p>
             <button className="w-full bg-[#CE3BF9] hover:bg-[#b032d6] text-white font-semibold py-2.5 rounded-lg transition-opacity transform group-hover:scale-105">
                Create Content
             </button>
        </div>
      </div>
    </div>
  );
};

export default OpportunityCard;
