import React, { useState, useEffect } from 'react';
import { db, storage, handleFirestoreError, OperationType } from '../firebase';
import { 
  collection, 
  query, 
  where, 
  getDocs, 
  updateDoc, 
  deleteDoc, 
  doc, 
  onSnapshot, 
  addDoc, 
  serverTimestamp,
  orderBy
} from 'firebase/firestore';
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import { 
  Users, 
  FileText, 
  Bell, 
  Database, 
  Key, 
  MessageSquare, 
  Check, 
  X, 
  Download, 
  Plus, 
  LogOut,
  Search,
  Calendar,
  Clock,
  User as UserIcon,
  ChevronRight,
  Loader2,
  Image as ImageIcon,
  Shield
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { jsPDF } from 'jspdf';
import 'jspdf-autotable';
import { format } from 'date-fns';

interface AdminDashboardProps {
  onLogout: () => void;
}

export default function AdminDashboard({ onLogout }: AdminDashboardProps) {
  const [activeTab, setActiveTab] = useState<'requests' | 'updates' | 'notices' | 'data' | 'keys' | 'comments'>('requests');
  const [pendingUsers, setPendingUsers] = useState<any[]>([]);
  const [updateRequests, setUpdateRequests] = useState<any[]>([]);
  const [allUsers, setAllUsers] = useState<any[]>([]);
  const [keyLogs, setKeyLogs] = useState<any[]>([]);
  const [comments, setComments] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  // Notice form state
  const [noticeData, setNoticeData] = useState({ title: '', content: '', image: null as File | null });
  const [publishing, setPublishing] = useState(false);

  useEffect(() => {
    const unsubUsers = onSnapshot(collection(db, 'users'), (snapshot) => {
      const users = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      setPendingUsers(users.filter((u: any) => u.status === 'pending'));
      setAllUsers(users.filter((u: any) => u.status === 'approved'));
      setLoading(false);
    });

    const unsubUpdates = onSnapshot(collection(db, 'updateRequests'), (snapshot) => {
      setUpdateRequests(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
    });

    const unsubKeys = onSnapshot(query(collection(db, 'keyLogs'), orderBy('createdAt', 'desc')), (snapshot) => {
      setKeyLogs(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
    });

    const unsubComments = onSnapshot(query(collection(db, 'comments'), orderBy('createdAt', 'desc')), (snapshot) => {
      setComments(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
    });

    return () => {
      unsubUsers();
      unsubUpdates();
      unsubKeys();
      unsubComments();
    };
  }, []);

  const handleApproveUser = async (userId: string) => {
    try {
      await updateDoc(doc(db, 'users', userId), { status: 'approved' });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `users/${userId}`);
    }
  };

  const handleRejectUser = async (userId: string) => {
    try {
      await deleteDoc(doc(db, 'users', userId));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `users/${userId}`);
    }
  };

  const handlePublishNotice = async (e: React.FormEvent) => {
    e.preventDefault();
    setPublishing(true);
    try {
      let imageUrl = '';
      if (noticeData.image) {
        const imageRef = ref(storage, `notices/${Date.now()}_${noticeData.image.name}`);
        await uploadBytes(imageRef, noticeData.image);
        imageUrl = await getDownloadURL(imageRef);
      }

      await addDoc(collection(db, 'notices'), {
        title: noticeData.title,
        content: noticeData.content,
        imageUrl,
        createdAt: serverTimestamp(),
        authorUid: 'admin'
      });

      setNoticeData({ title: '', content: '', image: null });
      alert("Notice published successfully!");
    } catch (err) {
      console.error(err);
    } finally {
      setPublishing(false);
    }
  };

  const downloadUserPDF = (user: any) => {
    const doc = new jsPDF();
    doc.setFontSize(20);
    doc.text("Club Member Data", 105, 20, { align: 'center' });
    
    doc.setFontSize(12);
    const data = [
      ["Name", user.name],
      ["Roll", user.roll],
      ["ID Number", user.idNumber],
      ["Father's Name", user.fatherName],
      ["Mother's Name", user.motherName],
      ["Session", user.session],
      ["Department", user.department],
      ["Status", user.status],
      ["Joined At", user.createdAt?.toDate ? format(user.createdAt.toDate(), 'PPP p') : 'N/A']
    ];

    (doc as any).autoTable({
      startY: 30,
      head: [['Field', 'Value']],
      body: data,
      theme: 'grid',
      headStyles: { fillColor: [16, 185, 129] }
    });

    doc.save(`${user.roll}_${user.idNumber}.pdf`);
  };

  const downloadKeyLogsPDF = () => {
    const doc = new jsPDF();
    doc.setFontSize(20);
    doc.text("Key Management Logs", 105, 20, { align: 'center' });

    const tableData = keyLogs.map(log => [
      log.userRoll,
      log.idNumber,
      log.paski,
      log.createdAt?.toDate ? format(log.createdAt.toDate(), 'PPP p') : 'N/A'
    ]);

    (doc as any).autoTable({
      startY: 30,
      head: [['Roll', 'ID', 'Paski', 'Time']],
      body: tableData,
      theme: 'grid',
      headStyles: { fillColor: [16, 185, 129] }
    });

    doc.save(`key_management_logs_${format(new Date(), 'yyyy-MM-dd')}.pdf`);
  };

  const SidebarItem = ({ id, icon: Icon, label }: { id: any, icon: any, label: string }) => (
    <button
      onClick={() => setActiveTab(id)}
      className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl transition-all ${
        activeTab === id ? 'bg-emerald-500 text-white shadow-lg shadow-emerald-500/20' : 'text-white/50 hover:bg-white/5 hover:text-white'
      }`}
    >
      <Icon className="w-5 h-5" />
      <span className="font-medium">{label}</span>
    </button>
  );

  return (
    <div className="min-h-screen bg-[#0a0a0a] text-white flex font-sans">
      {/* Sidebar */}
      <div className="w-72 bg-[#111] border-r border-white/5 p-6 flex flex-col">
        <div className="flex items-center gap-3 mb-10 px-2">
          <div className="w-10 h-10 bg-emerald-500 rounded-xl flex items-center justify-center">
            <Shield className="text-white w-6 h-6" />
          </div>
          <span className="text-xl font-bold tracking-tight">Admin Panel</span>
        </div>

        <nav className="flex-1 space-y-2">
          <SidebarItem id="requests" icon={Users} label="Account Requests" />
          <SidebarItem id="updates" icon={FileText} label="Update Requests" />
          <SidebarItem id="notices" icon={Bell} label="Publish Notice" />
          <SidebarItem id="data" icon={Database} label="User Data" />
          <SidebarItem id="keys" icon={Key} label="Key Management" />
          <SidebarItem id="comments" icon={MessageSquare} label="Comments" />
        </nav>

        <button 
          onClick={onLogout}
          className="mt-auto flex items-center gap-3 px-4 py-3 text-red-400 hover:bg-red-500/10 rounded-xl transition-all"
        >
          <LogOut className="w-5 h-5" />
          <span className="font-medium">Logout</span>
        </button>
      </div>

      {/* Main Content */}
      <div className="flex-1 overflow-y-auto p-10">
        <header className="mb-10 flex justify-between items-end">
          <div>
            <h2 className="text-3xl font-bold mb-2">
              {activeTab === 'requests' && 'Account Requests'}
              {activeTab === 'updates' && 'Update Requests'}
              {activeTab === 'notices' && 'Publish Notice'}
              {activeTab === 'data' && 'User Data Collection'}
              {activeTab === 'keys' && 'Key Management System'}
              {activeTab === 'comments' && 'User Comments'}
            </h2>
            <p className="text-white/40">Manage your club's digital ecosystem</p>
          </div>
          <div className="text-right">
            <div className="text-sm text-white/30 uppercase tracking-widest font-bold mb-1">System Status</div>
            <div className="flex items-center gap-2 text-emerald-500 font-mono text-sm">
              <div className="w-2 h-2 bg-emerald-500 rounded-full animate-pulse" />
              Operational
            </div>
          </div>
        </header>

        <AnimatePresence mode="wait">
          <motion.div
            key={activeTab}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="space-y-6"
          >
            {activeTab === 'requests' && (
              <div className="grid gap-4">
                {pendingUsers.length === 0 ? (
                  <div className="bg-[#151515] border border-white/5 rounded-2xl p-20 text-center text-white/20">
                    <Users className="w-16 h-16 mx-auto mb-4 opacity-10" />
                    <p>No pending account requests</p>
                  </div>
                ) : (
                  pendingUsers.map(user => (
                    <div key={user.id} className="bg-[#151515] border border-white/5 rounded-2xl p-6 flex items-center justify-between group hover:border-emerald-500/30 transition-all">
                      <div className="flex items-center gap-6">
                        <div className="w-16 h-16 rounded-xl overflow-hidden bg-white/5 border border-white/10">
                          {user.photoUrl ? (
                            <img src={user.photoUrl} alt="" className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                          ) : (
                            <UserIcon className="w-full h-full p-4 text-white/10" />
                          )}
                        </div>
                        <div>
                          <h3 className="text-lg font-bold mb-1">{user.name}</h3>
                          <div className="flex gap-4 text-sm text-white/40">
                            <span>Roll: <span className="text-white/70">{user.roll}</span></span>
                            <span>ID: <span className="text-white/70">{user.idNumber}</span></span>
                            <span>Dept: <span className="text-white/70">{user.department}</span></span>
                          </div>
                        </div>
                      </div>
                      <div className="flex gap-3">
                        <button 
                          onClick={() => handleApproveUser(user.id)}
                          className="bg-emerald-500 hover:bg-emerald-600 text-white px-6 py-2 rounded-xl font-bold flex items-center gap-2 transition-all"
                        >
                          <Check className="w-4 h-4" /> OK
                        </button>
                        <button 
                          onClick={() => handleRejectUser(user.id)}
                          className="bg-red-500/10 hover:bg-red-500 text-red-500 hover:text-white px-6 py-2 rounded-xl font-bold flex items-center gap-2 transition-all border border-red-500/20"
                        >
                          <X className="w-4 h-4" /> Close
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            )}

            {activeTab === 'notices' && (
              <div className="max-w-2xl bg-[#151515] border border-white/5 rounded-2xl p-8">
                <form onSubmit={handlePublishNotice} className="space-y-6">
                  <div className="space-y-2">
                    <label className="text-sm font-bold text-white/50">Notice Title</label>
                    <input
                      required
                      value={noticeData.title}
                      onChange={e => setNoticeData(prev => ({ ...prev, title: e.target.value }))}
                      className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 focus:outline-none focus:border-emerald-500/50"
                      placeholder="Enter notice title..."
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-bold text-white/50">Content</label>
                    <textarea
                      required
                      rows={6}
                      value={noticeData.content}
                      onChange={e => setNoticeData(prev => ({ ...prev, content: e.target.value }))}
                      className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 focus:outline-none focus:border-emerald-500/50 resize-none"
                      placeholder="Write your notice here..."
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-bold text-white/50">Attach Image</label>
                    <div className="relative group">
                      <input
                        type="file"
                        accept="image/*"
                        onChange={e => setNoticeData(prev => ({ ...prev, image: e.target.files?.[0] || null }))}
                        className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10"
                      />
                      <div className="w-full bg-white/5 border border-white/10 border-dashed rounded-xl px-4 py-8 flex flex-col items-center justify-center group-hover:border-emerald-500/50 transition-colors">
                        <ImageIcon className="w-8 h-8 text-white/20 mb-2" />
                        <span className="text-sm text-white/40">{noticeData.image ? noticeData.image.name : 'Click to upload image'}</span>
                      </div>
                    </div>
                  </div>
                  <button
                    disabled={publishing}
                    className="w-full bg-emerald-500 hover:bg-emerald-600 text-white font-bold py-4 rounded-xl transition-all flex items-center justify-center gap-2"
                  >
                    {publishing ? <Loader2 className="w-5 h-5 animate-spin" /> : <Plus className="w-5 h-5" />}
                    Publish Notice
                  </button>
                </form>
              </div>
            )}

            {activeTab === 'data' && (
              <div className="grid gap-4">
                {allUsers.map(user => (
                  <div key={user.id} className="bg-[#151515] border border-white/5 rounded-2xl p-6 flex items-center justify-between">
                    <div className="flex items-center gap-6">
                      <div className="w-12 h-12 rounded-lg overflow-hidden bg-white/5">
                        {user.photoUrl ? <img src={user.photoUrl} alt="" className="w-full h-full object-cover" referrerPolicy="no-referrer" /> : <UserIcon className="w-full h-full p-3 text-white/10" />}
                      </div>
                      <div>
                        <h3 className="font-bold">{user.name}</h3>
                        <p className="text-sm text-white/40">{user.roll} • {user.department}</p>
                      </div>
                    </div>
                    <button 
                      onClick={() => downloadUserPDF(user)}
                      className="bg-white/5 hover:bg-white/10 text-white px-4 py-2 rounded-xl flex items-center gap-2 transition-all border border-white/10"
                    >
                      <Download className="w-4 h-4" /> PDF
                    </button>
                  </div>
                ))}
              </div>
            )}

            {activeTab === 'keys' && (
              <div className="space-y-6">
                <div className="flex justify-end">
                  <button 
                    onClick={downloadKeyLogsPDF}
                    className="bg-emerald-500 hover:bg-emerald-600 text-white px-6 py-3 rounded-xl font-bold flex items-center gap-2 shadow-lg shadow-emerald-500/20"
                  >
                    <Download className="w-5 h-5" /> Download All Logs (PDF)
                  </button>
                </div>
                <div className="bg-[#151515] border border-white/5 rounded-2xl overflow-hidden">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-white/5 text-white/40 text-xs uppercase tracking-widest font-bold">
                        <th className="px-6 py-4">User Roll</th>
                        <th className="px-6 py-4">ID Number</th>
                        <th className="px-6 py-4">Paski (Key)</th>
                        <th className="px-6 py-4">Generated At</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/5">
                      {keyLogs.map(log => (
                        <tr key={log.id} className="hover:bg-white/[0.02] transition-colors">
                          <td className="px-6 py-4 font-mono">{log.userRoll}</td>
                          <td className="px-6 py-4 font-mono">{log.idNumber}</td>
                          <td className="px-6 py-4">
                            <span className="bg-emerald-500/10 text-emerald-500 px-3 py-1 rounded-lg font-mono text-sm border border-emerald-500/20">
                              {log.paski}
                            </span>
                          </td>
                          <td className="px-6 py-4 text-white/40 text-sm">
                            {log.createdAt?.toDate ? format(log.createdAt.toDate(), 'PPP p') : 'N/A'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {activeTab === 'comments' && (
              <div className="grid gap-4">
                {comments.map(comment => (
                  <div key={comment.id} className="bg-[#151515] border border-white/5 rounded-2xl p-6">
                    <div className="flex items-center justify-between mb-4">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 bg-white/5 rounded-full flex items-center justify-center">
                          <UserIcon className="w-5 h-5 text-white/20" />
                        </div>
                        <div>
                          <div className="font-bold">Roll: {comment.userRoll}</div>
                          <div className="text-xs text-white/30">{comment.createdAt?.toDate ? format(comment.createdAt.toDate(), 'PPP p') : 'N/A'}</div>
                        </div>
                      </div>
                    </div>
                    <p className="text-white/70 leading-relaxed">{comment.content}</p>
                  </div>
                ))}
              </div>
            )}

            {activeTab === 'updates' && (
              <div className="grid gap-4">
                {updateRequests.length === 0 ? (
                  <div className="bg-[#151515] border border-white/5 rounded-2xl p-20 text-center text-white/20">
                    <FileText className="w-16 h-16 mx-auto mb-4 opacity-10" />
                    <p>No pending update requests</p>
                  </div>
                ) : (
                  updateRequests.map(req => (
                    <div key={req.id} className="bg-[#151515] border border-white/5 rounded-2xl p-6">
                      <div className="flex justify-between items-start mb-6">
                        <div>
                          <h3 className="text-lg font-bold">Update Request from {req.userRoll}</h3>
                          <p className="text-sm text-white/40">Requested at {req.createdAt?.toDate ? format(req.createdAt.toDate(), 'PPP p') : 'N/A'}</p>
                        </div>
                        <div className="flex gap-2">
                          <button className="bg-emerald-500 hover:bg-emerald-600 text-white px-4 py-2 rounded-lg text-sm font-bold">Approve</button>
                          <button className="bg-red-500/10 hover:bg-red-500 text-red-500 hover:text-white px-4 py-2 rounded-lg text-sm font-bold border border-red-500/20">Reject</button>
                        </div>
                      </div>
                      <div className="bg-white/5 rounded-xl p-4 space-y-2">
                        <div className="text-sm text-white/40">Note: <span className="text-white">{req.requestedChanges.note}</span></div>
                        <div className="text-sm text-white/40">Target User ID: <span className="text-white font-mono">{req.requestedChanges.targetUserId}</span></div>
                      </div>
                    </div>
                  ))
                )}
              </div>
            )}
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
}
