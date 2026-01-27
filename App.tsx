
import React, { useState, useEffect } from 'react';
import LoginPage from './components/LoginPage';
import SignupPage from './components/SignupPage';
import MusicOwnerOnboarding from './components/MusicOwnerOnboarding';
import ContentCreatorOnboarding from './components/ContentCreatorOnboarding';
import Dashboard from './components/Dashboard';
import { User, UserRole } from './types';
import { api } from './services/api';

const App: React.FC = () => {
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [authMode, setAuthMode] = useState<'login' | 'signup'>('login');
  const [prefillEmail, setPrefillEmail] = useState('');

  // Optimized Session Check
  useEffect(() => {
    // api.auth.onAuthStateChanged returns an unsubscribe function
    const unsubscribe = api.auth.onAuthStateChanged((user) => {
        setCurrentUser(user);
        setIsLoading(false);
    });

    return () => unsubscribe();
  }, []);

  const handleLogin = async (email: string, password: string): Promise<boolean> => {
    try {
        const user = await api.auth.login(email, password);
        if (user) {
            setCurrentUser(user);
            return true;
        }
    } catch (e) {
        console.error("Login failed", e);
    }
    return false;
  };
  
  const handleSignup = async (email: string, password: string, role: UserRole): Promise<boolean> => {
      try {
          const user = await api.auth.register(email, password, role);
          if (user) {
              // Register also logs the user in usually, but let's be explicit
              // If using Firebase, onAuthStateChanged will fire automatically
              // If using local, we set explicit
              setCurrentUser(user);
              return true;
          }
      } catch (e) {
          console.error("Signup failed", e);
      }
      return false;
  };

  const handleLogout = async () => {
    await api.auth.logout(); // Clear firebase session
    setCurrentUser(null);
    setAuthMode('login');
    setPrefillEmail('');
  };
  
  const handleChangeUserType = async () => {
    if (!currentUser) return;
    setPrefillEmail(currentUser.email);
    try {
        await api.auth.deleteAccount(currentUser.id);
        setCurrentUser(null);
        setAuthMode('signup');
    } catch (e) {
        console.error("Failed to delete account for switching", e);
        // Fallback: just logout, email prefill might persist
        handleLogout();
    }
  };
  
  const handleUpdateCredits = async (amount: number) => {
      if (!currentUser) return;
      try {
          // Local optimistic update for instant UI feedback
          setCurrentUser(prev => prev ? { ...prev, credits: (prev.credits || 0) + amount } : null);
          
          const updatedUser = await api.auth.updateUserCredits(currentUser.id, amount);
          setCurrentUser(updatedUser);
      } catch (e) {
          console.error("Failed to update credits", e);
      }
  }

  const handleOnboardingComplete = (updatedUser?: User) => {
      if (updatedUser) {
          setCurrentUser(updatedUser);
      } else if (currentUser) {
          setCurrentUser({ ...currentUser, hasCompletedOnboarding: true });
      }
  };

  if (isLoading) {
      return (
        <div className="min-h-screen bg-[#0D0D14] flex items-center justify-center">
            <div className="w-12 h-12 border-4 border-purple-600 border-t-transparent rounded-full animate-spin"></div>
        </div>
      );
  }

  if (!currentUser) {
    if (authMode === 'signup') {
        return <SignupPage onSignup={handleSignup} onSwitchToLogin={() => setAuthMode('login')} initialEmail={prefillEmail} />;
    }
    return <LoginPage onLogin={handleLogin} onSwitchToSignup={() => setAuthMode('signup')} />;
  }

  // Check for Onboarding based on Role
  if (!currentUser.hasCompletedOnboarding) {
      if (currentUser.role === UserRole.Musician) {
          return <MusicOwnerOnboarding user={currentUser} onComplete={handleOnboardingComplete} onBack={handleLogout} onChangeUserType={handleChangeUserType} />;
      }
      if (currentUser.role === UserRole.Creator) {
          return <ContentCreatorOnboarding user={currentUser} onComplete={handleOnboardingComplete} onBack={handleLogout} onChangeUserType={handleChangeUserType} />;
      }
  }

  return <Dashboard user={currentUser} onLogout={handleLogout} onUpdateCredits={handleUpdateCredits} />;
};

export default App;
