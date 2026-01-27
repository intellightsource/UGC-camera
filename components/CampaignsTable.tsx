import React, { useState, useMemo, useEffect } from 'react';
import { ICONS } from '../constants';
import { Campaign, CampaignStatus, Platform } from '../types';
import Pagination from './Pagination';

const ITEMS_PER_PAGE = 10;

const PlatformIcons: React.FC<{ platforms: Platform[] }> = ({ platforms }) => (
  <div className="flex items-center gap-2.5">
    {platforms.includes('tiktok') && <span className="text-slate-400 hover:text-white cursor-pointer">{ICONS.tiktok}</span>}
    {platforms.includes('youtube') && <span className="text-slate-400 hover:text-white cursor-pointer">{ICONS.youtube}</span>}
    {platforms.includes('instagram') && <span className="text-slate-400 hover:text-white cursor-pointer">{ICONS.instagram}</span>}
  </div>
);

const StatusPill: React.FC<{ status: CampaignStatus }> = ({ status }) => {
  let colorClass = 'bg-slate-500';
  let textClass = 'text-slate-300';

  switch (status) {
    case CampaignStatus.Active:
      colorClass = 'bg-green-500';
      textClass = 'text-green-300';
      break;
    case CampaignStatus.Paused:
      colorClass = 'bg-yellow-500';
      textClass = 'text-yellow-300';
      break;
    case CampaignStatus.Completed:
      colorClass = 'bg-cyan-500';
      textClass = 'text-cyan-300';
      break;
  }

  return (
    <div className={`flex items-center gap-2 text-sm ${textClass}`}>
      <span className={`w-2 h-2 rounded-full ${colorClass}`}></span>
      {status}
    </div>
  );
};

type SortKey = keyof Campaign | null;
type SortDirection = 'ascending' | 'descending';

interface TableHeaderProps {
  children: React.ReactNode;
  sortKey: SortKey;
  currentSortKey: SortKey;
  direction: SortDirection;
  onClick: (key: SortKey) => void;
}

const TableHeader: React.FC<TableHeaderProps> = ({ children, sortKey, currentSortKey, direction, onClick }) => {
  const isSorting = currentSortKey === sortKey;
  return (
    <th className="p-4 text-left text-xs font-medium text-slate-400 uppercase tracking-wider">
      <div className="flex items-center gap-1 cursor-pointer" onClick={() => onClick(sortKey)}>
        <span className={isSorting ? 'text-white' : ''}>{children}</span>
        <div className="flex flex-col">
          <div className={isSorting && direction === 'ascending' ? 'text-white' : ''}>{ICONS.chevronUp}</div>
          <div className={isSorting && direction === 'descending' ? 'text-white' : ''}>{ICONS.chevronDown}</div>
        </div>
      </div>
    </th>
  );
};

const formatUploadedTime = (createdAt?: string, fallbackLiveSince?: string): string => {
  if (!createdAt) return fallbackLiveSince || 'Unknown';
  
  const created = new Date(createdAt);
  const now = new Date();
  const diffInSeconds = Math.floor((now.getTime() - created.getTime()) / 1000);

  if (diffInSeconds < 60) {
    return 'Just now';
  }

  const diffInMinutes = Math.floor(diffInSeconds / 60);
  if (diffInMinutes < 60) {
    return `${diffInMinutes} minute${diffInMinutes !== 1 ? 's' : ''} ago`;
  }

  const diffInHours = Math.floor(diffInMinutes / 60);
  if (diffInHours < 24) {
    return `${diffInHours} hour${diffInHours !== 1 ? 's' : ''} ago`;
  }

  const diffInDays = Math.floor(diffInHours / 24);
  if (diffInDays < 7) {
    return `${diffInDays} day${diffInDays !== 1 ? 's' : ''} ago`;
  }

  const diffInWeeks = Math.floor(diffInDays / 7);
  if (diffInDays < 30) {
    return `${diffInWeeks} week${diffInWeeks !== 1 ? 's' : ''} ago`;
  }

  const diffInMonths = Math.floor(diffInDays / 30);
  if (diffInDays < 365) {
    return `${diffInMonths} month${diffInMonths !== 1 ? 's' : ''} ago`;
  }

  const diffInYears = Math.floor(diffInDays / 365);
  return `${diffInYears} year${diffInYears !== 1 ? 's' : ''} ago`;
};

interface CampaignsTableProps {
  campaigns: Campaign[];
  onDeleteCampaign: (id: string) => void;
  onTogglePause: (id: string) => void;
  onEditCampaign: (id: string) => void;
  onViewDetails: (id: string) => void;
  onReviewSubmissions: (id: string) => void;
  activeCampaignId?: string;
  isPlaying?: boolean;
  onPlay?: (campaign: Campaign) => void;
}

const CampaignsTable: React.FC<CampaignsTableProps> = ({ 
    campaigns, 
    onDeleteCampaign, 
    onTogglePause, 
    onEditCampaign, 
    onViewDetails, 
    onReviewSubmissions,
    activeCampaignId,
    isPlaying,
    onPlay
}) => {
  const [activeTab, setActiveTab] = useState<string>('All campaigns');
  const [currentPage, setCurrentPage] = useState(1);
  const [sortConfig, setSortConfig] = useState<{ key: SortKey; direction: SortDirection }>({ key: null, direction: 'ascending' });
  
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [menuPosition, setMenuPosition] = useState<{ top: number; right: number } | null>(null);
  
  const tabs = ['All campaigns', 'Active', 'Completed'];

  useEffect(() => {
    const handleGlobalClick = () => {
        if (openMenuId) {
            setOpenMenuId(null);
        }
    };
    
    const handleScroll = () => {
        if (openMenuId) setOpenMenuId(null);
    };

    document.addEventListener('click', handleGlobalClick);
    window.addEventListener('scroll', handleScroll, true);

    return () => {
      document.removeEventListener('click', handleGlobalClick);
      window.removeEventListener('scroll', handleScroll, true);
    };
  }, [openMenuId]);

  const handleMenuToggle = (e: React.MouseEvent, id: string) => {
      e.stopPropagation();
      
      if (openMenuId === id) {
          setOpenMenuId(null);
          return;
      }

      const rect = e.currentTarget.getBoundingClientRect();
      setMenuPosition({
          top: rect.bottom + window.scrollY + 5,
          right: window.innerWidth - rect.right
      });
      setOpenMenuId(id);
  };

  const handleSort = (key: SortKey) => {
    let direction: SortDirection = 'ascending';
    if (sortConfig.key === key && sortConfig.direction === 'ascending') {
      direction = 'descending';
    }
    setSortConfig({ key, direction });
  };
  
  const filteredCampaigns = useMemo(() => {
    return campaigns.filter(campaign => {
      if (activeTab === 'All campaigns') return true;
      if (activeTab === 'Active') return campaign.status === CampaignStatus.Active;
      if (activeTab === 'Completed') return campaign.status === CampaignStatus.Completed;
      return false;
    });
  }, [campaigns, activeTab]);

  const sortedCampaigns = useMemo(() => {
    const sortableCampaigns = [...filteredCampaigns];
    if (sortConfig.key) {
      sortableCampaigns.sort((a, b) => {
        const aVal = a[sortConfig.key!];
        const bVal = b[sortConfig.key!];

        let comparison = 0;
        if (typeof aVal === 'string' && typeof bVal === 'string') {
            comparison = aVal.localeCompare(bVal);
        } else if (typeof aVal === 'number' && typeof bVal === 'number') {
            comparison = aVal - bVal;
        }

        return sortConfig.direction === 'ascending' ? comparison : -comparison;
      });
    }
    return sortableCampaigns;
  }, [filteredCampaigns, sortConfig]);

  const paginatedCampaigns = useMemo(() => {
    const startIndex = (currentPage - 1) * ITEMS_PER_PAGE;
    return sortedCampaigns.slice(startIndex, startIndex + ITEMS_PER_PAGE);
  }, [sortedCampaigns, currentPage]);

  const totalPages = Math.ceil(sortedCampaigns.length / ITEMS_PER_PAGE);
  
  const targetCampaign = campaigns.find(c => c.id === openMenuId);

  return (
    <div className="bg-[#111119] rounded-xl border border-slate-800 flex flex-col overflow-hidden">
      <div className="p-4 border-b border-slate-800 flex items-center justify-between">
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
          {tabs.map(tab => (
            <button
              key={tab}
              onClick={() => {
                setActiveTab(tab);
                setCurrentPage(1);
              }}
              className={`px-4 py-1.5 text-sm rounded-lg transition-colors whitespace-nowrap ${
                activeTab === tab
                  ? 'bg-slate-700 text-white font-semibold'
                  : 'text-slate-400 hover:bg-slate-800'
              }`}
            >
              {tab}
            </button>
          ))}
        </div>
      </div>

      {/* Desktop Table View */}
      <div className="hidden md:block overflow-x-auto">
        <table className="min-w-full divide-y divide-slate-800">
          <thead>
            <tr>
              <th className="p-4 w-12"></th>
              <TableHeader sortKey="title" currentSortKey={sortConfig.key} direction={sortConfig.direction} onClick={handleSort}>Campaign</TableHeader>
              <TableHeader sortKey="status" currentSortKey={sortConfig.key} direction={sortConfig.direction} onClick={handleSort}>Status</TableHeader>
              <TableHeader sortKey="createdAt" currentSortKey={sortConfig.key} direction={sortConfig.direction} onClick={handleSort}>Uploaded</TableHeader>
              <TableHeader sortKey="subsLeft" currentSortKey={sortConfig.key} direction={sortConfig.direction} onClick={handleSort}>Subs left</TableHeader>
              <TableHeader sortKey="budgetLeft" currentSortKey={sortConfig.key} direction={sortConfig.direction} onClick={handleSort}>Budget left</TableHeader>
              <TableHeader sortKey="totalBudget" currentSortKey={sortConfig.key} direction={sortConfig.direction} onClick={handleSort}>Total budget</TableHeader>
              <TableHeader sortKey="totalReach" currentSortKey={sortConfig.key} direction={sortConfig.direction} onClick={handleSort}>Total Reach</TableHeader>
              <th className="p-4 text-left text-xs font-medium text-slate-400 uppercase tracking-wider">Platforms</th>
              <th className="p-4"></th>
            </tr>
          </thead>
          <tbody className="bg-[#111119] divide-y divide-slate-800">
            {paginatedCampaigns.length > 0 ? (
              paginatedCampaigns.map((campaign: Campaign) => {
                const isActive = activeCampaignId === campaign.id;
                const isPlayingRow = isActive && isPlaying;

                return (
                  <tr 
                      key={campaign.id} 
                      className={`hover:bg-slate-800/50 cursor-pointer ${isActive ? 'bg-slate-800/20' : ''}`}
                      onClick={() => onViewDetails(campaign.id)}
                  >
                    <td className="p-4">
                      {onPlay && (
                          <button 
                              onClick={(e) => { e.stopPropagation(); onPlay(campaign); }}
                              className={`w-8 h-8 flex items-center justify-center rounded-full bg-slate-800 text-white hover:bg-slate-700 hover:scale-105 transition-all ${isPlayingRow ? 'text-purple-400' : ''}`}
                          >
                              {isPlayingRow ? ICONS.pause : ICONS.play}
                          </button>
                      )}
                    </td>
                    <td className="p-4 whitespace-nowrap">
                      <div className="flex items-center gap-4 group">
                        <div className="w-10 h-10">
                            <img 
                                className="h-full w-full rounded-md object-cover bg-slate-800" 
                                src={campaign.artworkUrl} 
                                alt={campaign.title}
                                onError={(e) => { 
                                    const target = e.currentTarget;
                                    target.src = `https://ui-avatars.com/api/?name=${encodeURIComponent(campaign.title)}&background=random&color=fff&background=4c1d95`;
                                }}
                            />
                        </div>
                        <div>
                          <div className={`text-sm font-medium ${isActive ? 'text-purple-400' : 'text-white'}`}>{campaign.title}</div>
                          <div className="text-xs text-slate-400">Artist: {campaign.artist}</div>
                        </div>
                      </div>
                    </td>
                    <td className="p-4 whitespace-nowrap">
                      <StatusPill status={campaign.status} />
                    </td>
                    <td className="p-4 whitespace-nowrap text-sm text-slate-300">
                        {formatUploadedTime(campaign.createdAt, campaign.liveSince)}
                    </td>
                    <td className="p-4 whitespace-nowrap text-sm text-slate-300">{campaign.subsLeft}</td>
                    <td className="p-4 whitespace-nowrap text-sm text-slate-300">${campaign.budgetLeft}</td>
                    <td className="p-4 whitespace-nowrap text-sm text-slate-300">${campaign.totalBudget}</td>
                    <td className="p-4 whitespace-nowrap text-sm text-slate-300">{campaign.totalReach}</td>
                    <td className="p-4 whitespace-nowrap">
                      <PlatformIcons platforms={campaign.platforms} />
                    </td>
                    <td className="p-4 whitespace-nowrap text-right text-sm font-medium">
                      <button 
                          onClick={(e) => handleMenuToggle(e, campaign.id)} 
                          className={`p-1 rounded-full transition-colors ${openMenuId === campaign.id ? 'bg-slate-700 text-white' : 'text-slate-400 hover:text-white hover:bg-slate-700'}`}
                      >
                        {ICONS.ellipsis}
                      </button>
                    </td>
                  </tr>
                );
              })
            ) : (
              <tr>
                <td colSpan={10} className="text-center py-12 text-slate-500">
                  <p className="text-lg font-medium">No campaigns found.</p>
                  <p className="text-sm mt-1">Click "Create Campaign" to get started.</p>
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Mobile Card List View */}
      <div className="md:hidden flex flex-col p-4 gap-4 pb-12">
          {paginatedCampaigns.length > 0 ? (
              paginatedCampaigns.map((campaign: Campaign) => {
                  const isActive = activeCampaignId === campaign.id;
                  const isPlayingRow = isActive && isPlaying;
                  
                  return (
                      <div 
                        key={campaign.id} 
                        className={`bg-[#191924] border ${isActive ? 'border-purple-500/50' : 'border-slate-800'} rounded-xl p-4 flex flex-col gap-4 active:scale-[0.98] transition-all`}
                        onClick={() => onViewDetails(campaign.id)}
                      >
                          <div className="flex items-center gap-4">
                              <div className="relative w-16 h-16 flex-shrink-0">
                                  <img 
                                      src={campaign.artworkUrl} 
                                      alt={campaign.title} 
                                      className="w-full h-full rounded-lg object-cover bg-slate-800"
                                      onError={(e) => { 
                                          const target = e.currentTarget;
                                          target.src = `https://ui-avatars.com/api/?name=${encodeURIComponent(campaign.title)}&background=random&color=fff&background=4c1d95`;
                                      }}
                                  />
                                  {onPlay && (
                                      <button 
                                          onClick={(e) => { e.stopPropagation(); onPlay(campaign); }}
                                          className={`absolute inset-0 flex items-center justify-center bg-black/40 rounded-lg text-white ${isPlayingRow ? 'opacity-100' : 'opacity-0 active:opacity-100'}`}
                                      >
                                          {isPlayingRow ? ICONS.pause : ICONS.play}
                                      </button>
                                  )}
                              </div>
                              <div className="flex-1 min-w-0">
                                  <div className="flex justify-between items-start">
                                      <h3 className={`font-bold truncate ${isActive ? 'text-purple-400' : 'text-white'}`}>{campaign.title}</h3>
                                      <button 
                                          onClick={(e) => handleMenuToggle(e, campaign.id)}
                                          className="p-1 -mt-1 text-slate-500"
                                      >
                                          {ICONS.ellipsis}
                                      </button>
                                  </div>
                                  <p className="text-xs text-slate-400 truncate mb-2">{campaign.artist}</p>
                                  <div className="flex items-center gap-2">
                                      <StatusPill status={campaign.status} />
                                      <span className="text-[10px] text-slate-600">•</span>
                                      <span className="text-[10px] text-slate-500">{formatUploadedTime(campaign.createdAt, campaign.liveSince)}</span>
                                  </div>
                              </div>
                          </div>
                          
                          <div className="grid grid-cols-3 gap-2 bg-[#0D0D14]/50 p-3 rounded-lg border border-slate-800/50">
                              <div className="text-center">
                                  <div className="text-xs text-slate-500 mb-1">Subs Left</div>
                                  <div className="text-sm font-bold text-white">{campaign.subsLeft}</div>
                              </div>
                              <div className="text-center border-x border-slate-800/50">
                                  <div className="text-xs text-slate-500 mb-1">Budget</div>
                                  <div className="text-sm font-bold text-white">${campaign.budgetLeft}</div>
                              </div>
                              <div className="text-center">
                                  <div className="text-xs text-slate-500 mb-1">Reach</div>
                                  <div className="text-sm font-bold text-white">{campaign.totalReach}</div>
                              </div>
                          </div>
                          
                          <div className="flex justify-between items-center px-1">
                              <PlatformIcons platforms={campaign.platforms} />
                              <button 
                                  onClick={(e) => { e.stopPropagation(); onReviewSubmissions(campaign.id); }}
                                  className="text-xs font-bold text-purple-400 hover:text-purple-300"
                              >
                                  Review Submissions →
                              </button>
                          </div>
                      </div>
                  );
              })
          ) : (
              <div className="text-center py-12 text-slate-500 border-2 border-dashed border-slate-800 rounded-xl">
                  <p>No campaigns found.</p>
              </div>
          )}
      </div>

       {totalPages > 1 && (
        <div className="p-4 border-t border-slate-800 bg-[#0D0D14]/30">
          <Pagination
            currentPage={currentPage}
            totalPages={totalPages}
            onPageChange={setCurrentPage}
          />
        </div>
      )}

      {openMenuId && menuPosition && targetCampaign && (
          <div 
            className="fixed z-50 w-48 bg-[#191924] border border-slate-700 rounded-md shadow-xl py-1 animate-in fade-in zoom-in-95 duration-100"
            style={{ top: menuPosition.top, right: menuPosition.right }}
            onClick={(e) => e.stopPropagation()}
          >
             <button 
                onClick={() => {
                     onReviewSubmissions(targetCampaign.id);
                     setOpenMenuId(null);
                }}
                className="block w-full px-4 py-2 text-sm text-white font-semibold hover:bg-slate-800 text-left border-b border-slate-800/50"
            >
                Review Submissions
            </button>
            <button 
                onClick={() => {
                    onViewDetails(targetCampaign.id);
                    setOpenMenuId(null);
                }}
                className="block w-full px-4 py-2 text-sm text-slate-300 hover:bg-slate-800 text-left"
            >
                View Details
            </button>
            <button 
                onClick={() => {
                     onEditCampaign(targetCampaign.id);
                     setOpenMenuId(null);
                }}
                className="block w-full px-4 py-2 text-sm text-slate-300 hover:bg-slate-800 text-left"
            >
                Edit Campaign
            </button>
            <button 
                onClick={() => {
                    onTogglePause(targetCampaign.id);
                    setOpenMenuId(null);
                }}
                className="block w-full px-4 py-2 text-sm text-yellow-500 hover:bg-slate-800 text-left"
            >
                {targetCampaign.status === CampaignStatus.Paused ? 'Resume Campaign' : 'Pause Campaign'}
            </button>
            <button 
                onClick={() => {
                    onDeleteCampaign(openMenuId);
                    setOpenMenuId(null);
                }} 
                className="block w-full px-4 py-2 text-sm text-red-400 hover:bg-slate-800 hover:text-red-300 text-left transition-colors"
            >
                Delete Campaign
            </button>
          </div>
      )}
    </div>
  );
};

export default CampaignsTable;