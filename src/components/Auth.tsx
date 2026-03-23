import React, { useState, useEffect } from 'react';
import { auth, db, storage, handleFirestoreError, OperationType } from '../firebase';
import { 
  collection, 
  addDoc, 
  query, 
  where, 
  getDocs, 
  serverTimestamp,
  doc,
  getDoc
} from 'firebase/firestore';
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import { motion, AnimatePresence } from 'motion/react';
import { User, Lock, LogIn, UserPlus, Shield, Upload, Loader2, AlertCircle } from 'lucide-react';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

// Admin Password - Hardcoded as requested
const ADMIN_PASSWORD = "admin_club_2026";

interface AuthProps {
  onLogin: (user: any) => void;
  onAdminLogin: () => void;
}

export default function Auth({ onLogin, onAdminLogin }: AuthProps) {
  const [mode, setMode] = useState<'login' | 'register' | 'admin'>('login');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  // Form states
  const [formData, setFormData] = useState({
    name: '',
    roll: '',
    fatherName: '',
    motherName: '',
    session: '',
    department: '',
    idNumber: '',
    photo: null as File | null,
    adminPass: ''
  });

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setFormData(prev => ({ ...prev, photo: e.target.files![0] }));
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const q = query(
        collection(db, 'users'), 
        where('roll', '==', formData.roll),
        where('idNumber', '==', formData.idNumber)
      );
      const querySnapshot = await getDocs(q);

      if (querySnapshot.empty) {
        throw new Error("Invalid Roll or ID Number.");
      }

      const userData = querySnapshot.docs[0].data();
      if (userData.status !== 'approved') {
        throw new Error("Your account is pending admin approval.");
      }

      onLogin({ id: querySnapshot.docs[0].id, ...userData });
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      // Check if roll already exists
      const q = query(collection(db, 'users'), where('roll', '==', formData.roll));
      const querySnapshot = await getDocs(q);
      if (!querySnapshot.empty) {
        throw new Error("An account with this Roll number already exists.");
      }

      let photoUrl = '';
      if (formData.photo) {
        const photoRef = ref(storage, `photos/${formData.roll}_${Date.now()}`);
        await uploadBytes(photoRef, formData.photo);
        photoUrl = await getDownloadURL(photoRef);
      }

      await addDoc(collection(db, 'users'), {
        name: formData.name,
        roll: formData.roll,
        fatherName: formData.fatherName,
        motherName: formData.motherName,
        session: formData.session,
        department: formData.department,
        idNumber: formData.idNumber,
        photoUrl,
        status: 'pending',
        role: 'user',
        createdAt: serverTimestamp()
      });

      setSuccess("Registration successful! Please wait for admin approval.");
      setMode('login');
      setFormData({
        name: '', roll: '', fatherName: '', motherName: '', 
        session: '', department: '', idNumber: '', photo: null, adminPass: ''
      });
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleAdminLogin = (e: React.FormEvent) => {
    e.preventDefault();
    if (formData.adminPass === ADMIN_PASSWORD) {
      onAdminLogin();
    } else {
      setError("Invalid Admin Password.");
    }
  };

  return (
    <div className="min-h-screen bg-[#0a0a0a] text-white flex items-center justify-center p-4 font-sans">
      <motion.div 
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="w-full max-w-md bg-[#151515] border border-white/10 rounded-2xl overflow-hidden shadow-2xl"
      >
        <div className="p-8">
          <div className="flex justify-center mb-8">
            <div className="w-16 h-16 bg-emerald-500/10 rounded-2xl flex items-center justify-center border border-emerald-500/20">
              {mode === 'admin' ? <Shield className="text-emerald-500 w-8 h-8" /> : <User className="text-emerald-500 w-8 h-8" />}
            </div>
          </div>

          <h1 className="text-2xl font-bold text-center mb-2">
            {mode === 'login' && 'Welcome Back'}
            {mode === 'register' && 'Join the Club'}
            {mode === 'admin' && 'Admin Access'}
          </h1>
          <p className="text-white/50 text-center mb-8 text-sm">
            {mode === 'login' && 'Enter your roll and ID to access your account'}
            {mode === 'register' && 'Fill in your details to request membership'}
            {mode === 'admin' && 'Restricted area for club administrators'}
          </p>

          {error && (
            <div className="mb-6 p-4 bg-red-500/10 border border-red-500/20 rounded-xl flex items-center gap-3 text-red-400 text-sm">
              <AlertCircle className="w-5 h-5 flex-shrink-0" />
              {error}
            </div>
          )}

          {success && (
            <div className="mb-6 p-4 bg-emerald-500/10 border border-emerald-500/20 rounded-xl flex items-center gap-3 text-emerald-400 text-sm">
              <AlertCircle className="w-5 h-5 flex-shrink-0" />
              {success}
            </div>
          )}

          <form onSubmit={mode === 'login' ? handleLogin : mode === 'register' ? handleRegister : handleAdminLogin} className="space-y-4">
            {mode === 'register' && (
              <>
                <div className="space-y-1">
                  <label className="text-xs uppercase tracking-wider font-semibold text-white/40 ml-1">Full Name</label>
                  <input
                    required
                    name="name"
                    value={formData.name}
                    onChange={handleInputChange}
                    className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 focus:outline-none focus:border-emerald-500/50 transition-colors"
                    placeholder="John Doe"
                  />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <label className="text-xs uppercase tracking-wider font-semibold text-white/40 ml-1">Father's Name</label>
                    <input
                      required
                      name="fatherName"
                      value={formData.fatherName}
                      onChange={handleInputChange}
                      className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 focus:outline-none focus:border-emerald-500/50 transition-colors"
                      placeholder="Father Name"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs uppercase tracking-wider font-semibold text-white/40 ml-1">Mother's Name</label>
                    <input
                      required
                      name="motherName"
                      value={formData.motherName}
                      onChange={handleInputChange}
                      className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 focus:outline-none focus:border-emerald-500/50 transition-colors"
                      placeholder="Mother Name"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <label className="text-xs uppercase tracking-wider font-semibold text-white/40 ml-1">Session</label>
                    <input
                      required
                      name="session"
                      value={formData.session}
                      onChange={handleInputChange}
                      className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 focus:outline-none focus:border-emerald-500/50 transition-colors"
                      placeholder="2023-24"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs uppercase tracking-wider font-semibold text-white/40 ml-1">Department</label>
                    <input
                      required
                      name="department"
                      value={formData.department}
                      onChange={handleInputChange}
                      className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 focus:outline-none focus:border-emerald-500/50 transition-colors"
                      placeholder="CSE"
                    />
                  </div>
                </div>
                <div className="space-y-1">
                  <label className="text-xs uppercase tracking-wider font-semibold text-white/40 ml-1">Upload Photo</label>
                  <div className="relative group">
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleFileChange}
                      className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10"
                    />
                    <div className="w-full bg-white/5 border border-white/10 border-dashed rounded-xl px-4 py-6 flex flex-col items-center justify-center group-hover:border-emerald-500/50 transition-colors">
                      <Upload className="w-6 h-6 text-white/30 mb-2" />
                      <span className="text-sm text-white/50">{formData.photo ? formData.photo.name : 'Click or drag to upload'}</span>
                    </div>
                  </div>
                </div>
              </>
            )}

            {mode !== 'admin' && (
              <>
                <div className="space-y-1">
                  <label className="text-xs uppercase tracking-wider font-semibold text-white/40 ml-1">Roll Number</label>
                  <input
                    required
                    name="roll"
                    value={formData.roll}
                    onChange={handleInputChange}
                    className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 focus:outline-none focus:border-emerald-500/50 transition-colors"
                    placeholder="Enter Roll"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs uppercase tracking-wider font-semibold text-white/40 ml-1">ID Number</label>
                  <input
                    required
                    type="password"
                    name="idNumber"
                    value={formData.idNumber}
                    onChange={handleInputChange}
                    className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 focus:outline-none focus:border-emerald-500/50 transition-colors"
                    placeholder="Enter ID"
                  />
                </div>
              </>
            )}

            {mode === 'admin' && (
              <div className="space-y-1">
                <label className="text-xs uppercase tracking-wider font-semibold text-white/40 ml-1">Admin Password</label>
                <input
                  required
                  type="password"
                  name="adminPass"
                  value={formData.adminPass}
                  onChange={handleInputChange}
                  className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 focus:outline-none focus:border-emerald-500/50 transition-colors"
                  placeholder="••••••••"
                />
              </div>
            )}

            <button
              disabled={loading}
              type="submit"
              className="w-full bg-emerald-500 hover:bg-emerald-600 text-white font-bold py-4 rounded-xl transition-all flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed mt-4 shadow-lg shadow-emerald-500/20"
            >
              {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : (
                <>
                  {mode === 'login' && <LogIn className="w-5 h-5" />}
                  {mode === 'register' && <UserPlus className="w-5 h-5" />}
                  {mode === 'admin' && <Shield className="w-5 h-5" />}
                  {mode === 'login' ? 'Sign In' : mode === 'register' ? 'Register' : 'Admin Login'}
                </>
              )}
            </button>
          </form>

          <div className="mt-8 pt-8 border-t border-white/5 space-y-4">
            {mode === 'login' ? (
              <>
                <button onClick={() => setMode('register')} className="w-full text-sm text-white/50 hover:text-white transition-colors">
                  Don't have an account? <span className="text-emerald-500 font-semibold">Register Now</span>
                </button>
                <button onClick={() => setMode('admin')} className="w-full text-sm text-white/30 hover:text-white/50 transition-colors flex items-center justify-center gap-2">
                  <Shield className="w-4 h-4" /> Admin Access
                </button>
              </>
            ) : (
              <button onClick={() => setMode('login')} className="w-full text-sm text-white/50 hover:text-white transition-colors">
                Already have an account? <span className="text-emerald-500 font-semibold">Sign In</span>
              </button>
            )}
          </div>
        </div>
      </motion.div>
    </div>
  );
}
