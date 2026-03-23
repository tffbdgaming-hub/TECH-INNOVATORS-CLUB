import React, { useState, useEffect } from 'react';
import Auth from './components/Auth';
import AdminDashboard from './components/AdminDashboard';
import UserDashboard from './components/UserDashboard';
import { Loader2 } from 'lucide-react';

export default function App() {
  const [user, setUser] = useState<any>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Check local storage for session (simple persistence for this demo)
    const savedUser = localStorage.getItem('club_user');
    const savedAdmin = localStorage.getItem('club_admin');

    if (savedUser) {
      setUser(JSON.parse(savedUser));
    } else if (savedAdmin === 'true') {
      setIsAdmin(true);
    }
    setLoading(false);
  }, []);

  const handleLogin = (userData: any) => {
    setUser(userData);
    localStorage.setItem('club_user', JSON.stringify(userData));
  };

  const handleAdminLogin = () => {
    setIsAdmin(true);
    localStorage.setItem('club_admin', 'true');
  };

  const handleLogout = () => {
    setUser(null);
    setIsAdmin(false);
    localStorage.removeItem('club_user');
    localStorage.removeItem('club_admin');
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#0a0a0a] flex items-center justify-center">
        <Loader2 className="w-10 h-10 text-emerald-500 animate-spin" />
      </div>
    );
  }

  if (isAdmin) {
    return <AdminDashboard onLogout={handleLogout} />;
  }

  if (user) {
    return <UserDashboard user={user} onLogout={handleLogout} />;
  }

  return <Auth onLogin={handleLogin} onAdminLogin={handleAdminLogin} />;
}
