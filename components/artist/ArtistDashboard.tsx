import React, { useState, useEffect, useMemo } from 'react';
import ArtistSidebar from './ArtistSidebar';
import ArtistHeader from './ArtistHeader';
import ArtistOverview from './ArtistOverview';
import CampaignsTable from '../CampaignsTable';
import CreateCampaignModal from '../CreateCampaignModal';
import ReviewSubmissionsModal from './ReviewSubmissionsModal';
import PaymentModal from './PaymentModal';
import ArtistProfile from './ArtistProfile';
import AdminSettings from '../admin/AdminSettings';
import DeleteConfirmationModal from '../DeleteConfirmationModal';
import CampaignDrawer from '../CampaignDrawer';
import PlayerBar from '../PlayerBar';
import Confetti from '../Confetti';
import { Campaign, CampaignStatus, User, UserRole } from '../../types';
import { api } from '../../services/api';
import { DateRange } from '../CalendarFilter';
import { ICONS } from '../../constants';

interface ArtistDashboardProps {
    user: User;
    onLogout: () => void;
    onUpdateCredits: (amount: number) => void;
}

type View = 'overview' | 'campaigns' | 'profile' | 'settings';

const ArtistDashboard: React.FC<ArtistDashboardProps> = ({ user, onLogout, onUpdateCredits }) => {
  
  const [allCampaigns, setAllCampaigns] = useState<Campaign[]>([]);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isReviewModalOpen, setIsReviewModalOpen] = useState(false);
  const [isPaymentModalOpen, setIsPaymentModalOpen] = useState(false);
  
  const [selectedCampaignId, setSelectedCampaignId] = useState<string>('');
  const [editingCampaign, setEditingCampaign] = useState<Campaign | undefined>(undefined);
  const [isReadOnlyMode, setIsReadOnlyMode] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [currentView, setCurrentView] = useState<View>('overview');

  // Drawer State
  const [drawerCampaign, setDrawerCampaign] = useState<Campaign | null>(null);

  // Delete Flow State
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [campaignToDelete, setCampaignToDelete] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [showToast, setShowToast] = useState(false);
  const [toastMessage, setToastMessage] = useState("Campaign deleted successfully.");

  // Confetti State
  const [confettiTrigger, setConfettiTrigger] = useState(0);

  // Date Filtering State
  const [dateRange, setDateRange] = useState<DateRange>(() => {
      const now = new Date();
      return {
          start: new Date(now.getFullYear(), now.getMonth(), 1),
          end: new Date(now.getFullYear(), now.getMonth() + 1, 0)
      };
  });

  // Player State
  const [activeCampaign, setActiveCampaign] = useState<Campaign | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);

  // Initialize Data via API
  useEffect(() => {
      const loadData = async () => {
          setIsLoading(true);
          try {
              const dbCampaigns = await api.campaigns.list();
              setAllCampaigns(dbCampaigns);
          } catch (e) {
              console.error("Failed to load campaigns", e);
          } finally {
              setIsLoading(false);
          }
      };
      loadData();
  }, [user.id]);

  // Filter Campaigns based on owner AND date range
  const myCampaigns = useMemo(() => {
    return allCampaigns.filter(c => {
        if (c.ownerId !== user.id) return false;
        
        if (dateRange.start && dateRange.end) {
            const created = c.createdAt ? new Date(c.createdAt) : new Date(); // Fallback to now for legacy
            
            // Normalize start to beginning of day
            const start = new Date(dateRange.start);
            start.setHours(0, 0, 0, 0);
            
            // Normalize end to end of day to be inclusive
            const end = new Date(dateRange.end);
            end.setHours(23, 59, 59, 999);
            
            return created >= start && created <= end;
        }
        return true;
    });
  }, [allCampaigns, user.id, dateRange]);

  // Playback Handlers
  const handlePlayToggle = (campaign?: Campaign) => {
    const target = campaign || activeCampaign;
    if (!target) return;

    if (activeCampaign?.id === target.id) {
        setIsPlaying(!isPlaying);
    } else {
        setActiveCampaign(target);
        setIsPlaying(true);
    }
  };

  const handleNext = () => {
    if (!myCampaigns.length || !activeCampaign) return;
    const currentIndex = myCampaigns.findIndex(c => c.id === activeCampaign.id);
    if (currentIndex === -1) {
        setActiveCampaign(myCampaigns[0]);
    } else {
        const nextIndex = (currentIndex + 1) % myCampaigns.length;
        setActiveCampaign(myCampaigns[nextIndex]);
    }
    setIsPlaying(true);
  };

  const handlePrevious = () => {
    if (!myCampaigns.length || !activeCampaign) return;
    const currentIndex = myCampaigns.findIndex(c => c.id === activeCampaign.id);
    if (currentIndex === -1) {
        setActiveCampaign(myCampaigns[0]);
    } else {
        const prevIndex = (currentIndex - 1 + myCampaigns.length) % myCampaigns.length;
        setActiveCampaign(myCampaigns[prevIndex]);
    }
    setIsPlaying(true);
  };

  const handleSaveCampaign = async (campaignData: Omit<Campaign, 'id' | 'status' | 'liveSince' | 'subsLeft' | 'totalReach' | 'ownerId'>) => {
    if (editingCampaign) {
        const budgetDiff = campaignData.totalBudget - editingCampaign.totalBudget;
        if (budgetDiff > 0 && (user.credits ?? 0) < budgetDiff) {
             alert("Insufficient credits to increase budget. Please refill.");
             setIsPaymentModalOpen(true);
             return;
        }
        if (budgetDiff !== 0) {
             onUpdateCredits(-budgetDiff);
        }
         
        const updatedCampaign: Campaign = {
             ...editingCampaign,
             ...campaignData,
             budgetLeft: editingCampaign.budgetLeft + budgetDiff,
             // 1 sub = $1. Adjust subsLeft based on budget change.
             subsLeft: editingCampaign.subsLeft + budgetDiff
        };

        await api.campaigns.update(updatedCampaign);
        setAllCampaigns(prev => prev.map(c => c.id === updatedCampaign.id ? updatedCampaign : c));
        
        // Update drawer if open
        if (drawerCampaign && drawerCampaign.id === updatedCampaign.id) {
            setDrawerCampaign(updatedCampaign);
        }
        
        setEditingCampaign(undefined);
    } else {
        if ((user.credits ?? 0) < campaignData.totalBudget) {
            alert("You don't have enough credits. Please refill your budget.");
            setIsPaymentModalOpen(true);
            return;
        }
        
        const newCampaign: Campaign = {
          id: `campaign-${Date.now()}`,
          ...campaignData,
          ownerId: user.id,
          status: CampaignStatus.Active,
          liveSince: 'Just now',
          createdAt: new Date().toISOString(),
          // 1 sub = $1
          subsLeft: campaignData.totalBudget,
          totalReach: '0',
          budgetLeft: campaignData.totalBudget,
          totalBudget: campaignData.totalBudget,
          genre: ['Pop', 'Rock'], 
          vibe: ['Lifestyle', 'New'] 
        };

        await api.campaigns.create(newCampaign);
        setAllCampaigns(prev => [newCampaign, ...prev]);
        onUpdateCredits(-campaignData.totalBudget);
        setCurrentView('campaigns'); // Switch to list view after creation

        // Launch Success Feedback
        setToastMessage("Campaign launched successfully!");
        setShowToast(true);
        setConfettiTrigger(prev => prev + 1); // Trigger new burst
        
        setTimeout(() => setShowToast(false), 3000);
        // Confetti handles its own cleanup/ending
    }
    setIsModalOpen(false);
  };

  const handleRequestDelete = (campaignId: string) => {
      setCampaignToDelete(campaignId);
      setIsDeleteModalOpen(true);
  };

  const handleConfirmDelete = async () => {
      if (!campaignToDelete) return;

      setIsDeleting(true);
      try {
          const campaign = allCampaigns.find(c => c.id === campaignToDelete);
          let refundAmount = 0;
          if (campaign && campaign.budgetLeft > 0) {
              refundAmount = campaign.budgetLeft;
              onUpdateCredits(refundAmount);
          }

          await api.campaigns.delete(campaignToDelete);
          setAllCampaigns(prev => prev.filter(c => c.id !== campaignToDelete));
          
          setIsDeleteModalOpen(false);
          setCampaignToDelete(null);
          setDrawerCampaign(null); // Close drawer on delete

          // Show Success Toast with refund info
          setToastMessage(refundAmount > 0 
            ? `Campaign deleted. ${refundAmount} credits refunded.` 
            : "Campaign deleted successfully.");
          setShowToast(true);
          setTimeout(() => setShowToast(false), 3000);
      } catch (e) {
          console.error("Failed to delete campaign", e);
          alert("Failed to delete campaign. Please try again.");
      } finally {
          setIsDeleting(false);
      }
  };

  const handleTogglePause = async (campaignId: string) => {
    const campaign = allCampaigns.find(c => c.id === campaignId);
    if (campaign) {
        const newStatus = campaign.status === CampaignStatus.Paused ? CampaignStatus.Active : CampaignStatus.Paused;
        const updatedCampaign = { ...campaign, status: newStatus };
        
        await api.campaigns.update(updatedCampaign);
        setAllCampaigns(prev => prev.map(c => c.id === campaignId ? updatedCampaign : c));
        
        // Update drawer if it's the current one
        if (drawerCampaign && drawerCampaign.id === campaignId) {
            setDrawerCampaign(updatedCampaign);
        }
    }
  };

  const handleEditCampaign = (campaignId: string) => {
      // This is called from the table or the drawer
      const campaign = allCampaigns.find(c => c.id === campaignId);
      if (campaign) {
          setEditingCampaign(campaign);
          setIsReadOnlyMode(false);
          setIsModalOpen(true);
      }
  };
  
  const handleViewDetails = (campaignId: string) => {
      const campaign = allCampaigns.find(c => c.id === campaignId);
      if (campaign) {
          setDrawerCampaign(campaign);
      }
  };

  const handleReviewSubmissions = (campaignId: string) => {
      setSelectedCampaignId(campaignId);
      setIsReviewModalOpen(true);
  };

  const handleOpenCreate = () => {
      setEditingCampaign(undefined);
      setIsReadOnlyMode(false);
      setIsModalOpen(true);
  }

  const handlePurchaseCredits = async (priceId: string) => {
      if (api.payments) {
          await api.payments.purchaseCredits(user.id, priceId);
          // Payment flow redirects or handles update internally/on reload
      }
  }

  const getPageTitle = () => {
      switch(currentView) {
          case 'overview': return 'Overview';
          case 'campaigns': return 'My Campaigns';
          case 'settings': return 'Admin Settings';
          case 'profile': return 'My Profile';
          default: return '';
      }
  }

  const isAdmin = user.role === UserRole.Admin;

  return (
    <div className="min-h-screen bg-[#0D0D14] text-slate-200 font-sans relative pb-16 md:pb-0">
      <ArtistSidebar 
        user={user} 
        onLogout={onLogout} 
        currentView={currentView}
        onNavigate={setCurrentView}
      />
      
      <main 
        className={`ml-0 md:ml-64 min-h-screen flex flex-col transition-[padding] duration-300 ${!activeCampaign ? 'pb-20' : ''}`}
        style={activeCampaign ? { paddingBottom: 'calc(var(--player-height, 0px) + 24px)' } : undefined}
      >
        <ArtistHeader 
            onOpenCreateCampaign={handleOpenCreate} 
            credits={user.credits ?? 0} 
            title={getPageTitle()}
            onRefill={() => setIsPaymentModalOpen(true)}
            dateRange={(currentView === 'campaigns' || currentView === 'overview') ? dateRange : undefined}
            onDateChange={(currentView === 'campaigns' || currentView === 'overview') ? setDateRange : undefined}
        />
        
        <div className="flex-1 p-4 md:p-8">
          {isLoading ? (
              <div className="flex justify-center items-center h-64">
                  <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-purple-500"></div>
              </div>
          ) : (
            currentView === 'overview' ? (
                <ArtistOverview 
                    user={user}
                    campaigns={myCampaigns}
                    dateRange={dateRange}
                    onRefillBudget={() => setIsPaymentModalOpen(true)}
                    onPlay={handlePlayToggle}
                    activeCampaignId={activeCampaign?.id}
                    isPlaying={isPlaying}
                />
            ) : currentView === 'campaigns' ? (
                <CampaignsTable 
                    campaigns={myCampaigns} 
                    onDeleteCampaign={handleRequestDelete} 
                    onTogglePause={handleTogglePause}
                    onEditCampaign={handleEditCampaign}
                    onViewDetails={handleViewDetails}
                    onReviewSubmissions={handleReviewSubmissions}
                    activeCampaignId={activeCampaign?.id}
                    isPlaying={isPlaying}
                    onPlay={handlePlayToggle}
                />
            ) : currentView === 'profile' ? (
                <ArtistProfile 
                    artistId={user.id} 
                    currentUser={user} 
                    onLaunchCampaign={() => { setCurrentView('campaigns'); handleOpenCreate(); }}
                    onAddFunds={() => setIsPaymentModalOpen(true)}
                    onLogout={onLogout}
                    onPlay={handlePlayToggle}
                    activeCampaignId={activeCampaign?.id}
                    isPlaying={isPlaying}
                />
            ) : currentView === 'settings' ? (
                <AdminSettings />
            ) : null
          )}
        </div>
      </main>

      {/* Persistent Player for Music Owner */}
      {activeCampaign && (
          <PlayerBar 
            campaign={activeCampaign}
            isPlaying={isPlaying}
            onTogglePlay={() => handlePlayToggle()}
            onNext={handleNext}
            onPrevious={handlePrevious}
            hasMultiple={myCampaigns.length > 1}
          />
      )}
      
      {/* Mobile Bottom Navigation */}
      <div className="md:hidden fixed bottom-0 left-0 right-0 bg-[#050508]/95 backdrop-blur-lg border-t border-slate-800 flex justify-around items-center h-16 z-40 px-2">
        <button 
            onClick={() => setCurrentView('overview')} 
            className={`flex flex-col items-center gap-1 p-2 rounded-lg transition-colors ${currentView === 'overview' ? 'text-purple-400' : 'text-slate-500'}`}
        >
            {ICONS.overview}
            <span className="text-[10px] font-medium">Overview</span>
        </button>
        <button 
            onClick={() => setCurrentView('campaigns')} 
            className={`flex flex-col items-center gap-1 p-2 rounded-lg transition-colors ${currentView === 'campaigns' ? 'text-purple-400' : 'text-slate-500'}`}
        >
            {ICONS.campaigns}
            <span className="text-[10px] font-medium">Campaigns</span>
        </button>
        {isAdmin && (
            <button 
                onClick={() => setCurrentView('settings')} 
                className={`flex flex-col items-center gap-1 p-2 rounded-lg transition-colors ${currentView === 'settings' ? 'text-purple-400' : 'text-slate-500'}`}
            >
                {ICONS.settings}
                <span className="text-[10px] font-medium">Settings</span>
            </button>
        )}
        <button 
            onClick={() => setCurrentView('profile')} 
            className={`flex flex-col items-center gap-1 p-2 rounded-lg transition-colors ${currentView === 'profile' ? 'text-purple-400' : 'text-slate-500'}`}
        >
            {ICONS.user}
            <span className="text-[10px] font-medium">Profile</span>
        </button>
      </div>

      {/* Modals & Drawers */}
      <CreateCampaignModal
        isOpen={isModalOpen}
        onClose={() => { setIsModalOpen(false); setEditingCampaign(undefined); }}
        onAddCampaign={handleSaveCampaign}
        userCredits={user.credits ?? 0}
        initialData={editingCampaign}
        isReadOnly={isReadOnlyMode}
      />
      
      <CampaignDrawer 
          isOpen={!!drawerCampaign}
          onClose={() => setDrawerCampaign(null)}
          campaign={drawerCampaign}
          onEdit={(c) => handleEditCampaign(c.id)}
          onDelete={handleRequestDelete}
          onTogglePause={handleTogglePause}
          onPlay={handlePlayToggle}
          isPlaying={isPlaying && activeCampaign?.id === drawerCampaign?.id}
          onReviewSubmissions={handleReviewSubmissions}
      />

      <ReviewSubmissionsModal 
        isOpen={isReviewModalOpen}
        onClose={() => setIsReviewModalOpen(false)}
        campaignId={selectedCampaignId}
      />
      <PaymentModal 
        isOpen={isPaymentModalOpen}
        onClose={() => setIsPaymentModalOpen(false)}
        onSuccess={handlePurchaseCredits}
      />
      <DeleteConfirmationModal 
        isOpen={isDeleteModalOpen}
        onClose={() => setIsDeleteModalOpen(false)}
        onConfirm={handleConfirmDelete}
        isDeleting={isDeleting}
      />
      
      <Confetti trigger={confettiTrigger} />

      {/* Toast Notification */}
      {showToast && (
        <div className="fixed bottom-20 left-1/2 transform -translate-x-1/2 z-[70] animate-in fade-in slide-in-from-bottom-4">
            <div className="bg-slate-800 text-white px-6 py-3 rounded-full shadow-2xl border border-slate-700 flex items-center gap-3">
                 <div className="w-5 h-5 rounded-full bg-green-500 flex items-center justify-center">
                      <svg className="w-3 h-3 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" /></svg>
                 </div>
                 <span className="font-medium text-sm">{toastMessage}</span>
            </div>
        </div>
     )}
    </div>
  );
};

export default ArtistDashboard;