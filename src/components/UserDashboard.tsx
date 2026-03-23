import React, { useState, useEffect } from 'react';
import { db, storage, handleFirestoreError, OperationType } from '../firebase';
import { 
  collection, 
  query, 
  where, 
  getDocs, 
  addDoc, 
  serverTimestamp, 
  onSnapshot, 
  orderBy,
  doc,
  getDoc,
  limit
} from 'firebase/firestore';
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import { 
  Key, 
  Search, 
  Bell, 
  Users, 
  Send, 
  Image as ImageIcon, 
  Video, 
  LogOut, 
  User as UserIcon,
  MessageSquare,
  ChevronRight,
  Plus,
  Loader2,
  RefreshCw,
  AlertCircle,
  Calendar
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { format } from 'date-fns';

interface UserDashboardProps {
  user: any;
  onLogout: () => void;
}

export default function UserDashboard({ user, onLogout }: UserDashboardProps) {
  const [activeTab, setActiveTab] = useState<'paski' | 'search' | 'notices' | 'groups'>('paski');
  const [notices, setNotices] = useState<any[]>([]);
  const [groups, setGroups] = useState<any[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<any[]>([]);
  const [searching, setSearching] = useState(false);
  const [selectedUser, setSelectedUser] = useState<any>(null);
  const [updateRequestText, setUpdateRequestText] = useState('');
  const [sendingRequest, setSendingRequest] = useState(false);

  // Paski state
  const [paski, setPaski] = useState<string | null>(null);
  const [generatingPaski, setGeneratingPaski] = useState(false);

  // Group state
  const [showCreateGroup, setShowCreateGroup] = useState(false);
  const [newGroupName, setNewGroupName] = useState('');
  const [newGroupMembers, setNewGroupMembers] = useState<string[]>([]);
  const [creatingGroup, setCreatingGroup] = useState(false);
  const [activeGroup, setActiveGroup] = useState<any>(null);
  const [messages, setMessages] = useState<any[]>([]);
  const [newMessage, setNewMessage] = useState('');
  const [sendingMessage, setSendingMessage] = useState(false);

  useEffect(() => {
    const unsubNotices = onSnapshot(query(collection(db, 'notices'), orderBy('createdAt', 'desc')), (snapshot) => {
      setNotices(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
    });

    const unsubGroups = onSnapshot(query(collection(db, 'groups'), where('memberIds', 'array-contains', user.uid || user.id)), (snapshot) => {
      setGroups(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
    });

    return () => {
      unsubNotices();
      unsubGroups();
    };
  }, [user.uid, user.id]);

  useEffect(() => {
    if (activeGroup) {
      const unsubMessages = onSnapshot(query(collection(db, `groups/${activeGroup.id}/messages`), orderBy('createdAt', 'asc')), (snapshot) => {
        setMessages(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
      });
      return unsubMessages;
    }
  }, [activeGroup]);

  const generatePaski = async () => {
    setGeneratingPaski(true);
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
    let code = '';
    for (let i = 0; i < 9; i++) {
      code += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    
    try {
      await addDoc(collection(db, 'keyLogs'), {
        userId: user.uid || user.id,
        userRoll: user.roll,
        idNumber: user.idNumber,
        paski: code,
        createdAt: serverTimestamp()
      });
      setPaski(code);
    } catch (err) {
      console.error(err);
    } finally {
      setGeneratingPaski(false);
    }
  };

  const handleSearch = async () => {
    if (!searchQuery.trim()) return;
    setSearching(true);
    try {
      const qName = query(collection(db, 'users'), where('name', '==', searchQuery), where('status', '==', 'approved'));
      const qRoll = query(collection(db, 'users'), where('roll', '==', searchQuery), where('status', '==', 'approved'));
      const qSession = query(collection(db, 'users'), where('session', '==', searchQuery), where('status', '==', 'approved'));

      const [sName, sRoll, sSession] = await Promise.all([getDocs(qName), getDocs(qRoll), getDocs(qSession)]);
      
      const results = new Map();
      [...sName.docs, ...sRoll.docs, ...sSession.docs].forEach(doc => {
        results.set(doc.id, { id: doc.id, ...doc.data() });
      });
      setSearchResults(Array.from(results.values()));
    } catch (err) {
      console.error(err);
    } finally {
      setSearching(false);
    }
  };

  const submitUpdateRequest = async () => {
    if (!updateRequestText.trim() || !selectedUser) return;
    setSendingRequest(true);
    try {
      await addDoc(collection(db, 'updateRequests'), {
        userId: user.uid || user.id,
        userRoll: user.roll,
        requestedChanges: { note: updateRequestText, targetUserId: selectedUser.id },
        status: 'pending',
        createdAt: serverTimestamp()
      });
      setUpdateRequestText('');
      setSelectedUser(null);
      alert("Update request sent to admin!");
    } catch (err) {
      console.error(err);
    } finally {
      setSendingRequest(false);
    }
  };

  const handleCreateGroup = async () => {
    if (!newGroupName.trim() || newGroupMembers.length === 0) return;
    setCreatingGroup(true);
    try {
      await addDoc(collection(db, 'groups'), {
        name: newGroupName,
        memberIds: [user.uid || user.id, ...newGroupMembers],
        createdBy: user.uid || user.id,
        createdAt: serverTimestamp()
      });
      setNewGroupName('');
      setNewGroupMembers([]);
      setShowCreateGroup(false);
    } catch (err) {
      console.error(err);
    } finally {
      setCreatingGroup(false);
    }
  };

  const sendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if ((!newMessage.trim() && !messageFile) || !activeGroup) return;
    setSendingMessage(true);
    try {
      let imageUrl = '';
      let videoUrl = '';
      if (messageFile) {
        const fileRef = ref(storage, `messages/${activeGroup.id}/${Date.now()}_${messageFile.name}`);
        await uploadBytes(fileRef, messageFile);
        const url = await getDownloadURL(fileRef);
        if (messageFile.type.startsWith('image/')) imageUrl = url;
        else if (messageFile.type.startsWith('video/')) videoUrl = url;
      }

      await addDoc(collection(db, `groups/${activeGroup.id}/messages`), {
        groupId: activeGroup.id,
        senderId: user.uid || user.id,
        senderRoll: user.roll,
        content: newMessage,
        imageUrl,
        videoUrl,
        createdAt: serverTimestamp()
      });
      setNewMessage('');
      setMessageFile(null);
    } catch (err) {
      console.error(err);
    } finally {
      setSendingMessage(false);
    }
  };

  const [messageFile, setMessageFile] = useState<File | null>(null);

  const submitComment = async (noticeId: string, content: string) => {
    try {
      await addDoc(collection(db, `notices/${noticeId}/comments`), {
        noticeId,
        userId: user.uid || user.id,
        userRoll: user.roll,
        content,
        createdAt: serverTimestamp()
      });
    } catch (err) {
      console.error(err);
    }
  };

  return (
    <div className="min-h-screen bg-[#0a0a0a] text-white flex font-sans">
      {/* Sidebar */}
      <div className="w-20 lg:w-72 bg-[#111] border-r border-white/5 p-4 lg:p-6 flex flex-col">
        <div className="flex items-center gap-3 mb-10 px-2">
          <div className="w-10 h-10 bg-emerald-500 rounded-xl flex items-center justify-center flex-shrink-0">
            <UserIcon className="text-white w-6 h-6" />
          </div>
          <div className="hidden lg:block overflow-hidden">
            <div className="font-bold truncate">{user.name}</div>
            <div className="text-xs text-white/40 truncate">{user.roll}</div>
          </div>
        </div>

        <nav className="flex-1 space-y-2">
          <button onClick={() => setActiveTab('paski')} className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl transition-all ${activeTab === 'paski' ? 'bg-emerald-500 text-white' : 'text-white/50 hover:bg-white/5'}`}>
            <Key className="w-5 h-5" />
            <span className="hidden lg:block font-medium">Club Key</span>
          </button>
          <button onClick={() => setActiveTab('search')} className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl transition-all ${activeTab === 'search' ? 'bg-emerald-500 text-white' : 'text-white/50 hover:bg-white/5'}`}>
            <Search className="w-5 h-5" />
            <span className="hidden lg:block font-medium">Find Data</span>
          </button>
          <button onClick={() => setActiveTab('notices')} className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl transition-all ${activeTab === 'notices' ? 'bg-emerald-500 text-white' : 'text-white/50 hover:bg-white/5'}`}>
            <Bell className="w-5 h-5" />
            <span className="hidden lg:block font-medium">Notices</span>
          </button>
          <button onClick={() => setActiveTab('groups')} className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl transition-all ${activeTab === 'groups' ? 'bg-emerald-500 text-white' : 'text-white/50 hover:bg-white/5'}`}>
            <Users className="w-5 h-5" />
            <span className="hidden lg:block font-medium">Groups</span>
          </button>
        </nav>

        <button onClick={onLogout} className="mt-auto flex items-center gap-3 px-4 py-3 text-red-400 hover:bg-red-500/10 rounded-xl transition-all">
          <LogOut className="w-5 h-5" />
          <span className="hidden lg:block font-medium">Logout</span>
        </button>
      </div>

      {/* Main Content */}
      <div className="flex-1 overflow-y-auto p-6 lg:p-10">
        <AnimatePresence mode="wait">
          {activeTab === 'paski' && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="max-w-xl mx-auto text-center py-20">
              <div className="w-24 h-24 bg-emerald-500/10 rounded-3xl flex items-center justify-center mx-auto mb-8 border border-emerald-500/20">
                <Key className="w-12 h-12 text-emerald-500" />
              </div>
              <h2 className="text-3xl font-bold mb-4">Club Key Generator</h2>
              <p className="text-white/40 mb-10">Generate a unique 9-character paski to access club resources. Each generation is logged for security.</p>
              
              {paski && (
                <motion.div initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="mb-10 p-8 bg-emerald-500/10 border border-emerald-500/20 rounded-3xl">
                  <div className="text-sm text-emerald-500/60 uppercase tracking-widest font-bold mb-2">Your Current Paski</div>
                  <div className="text-5xl font-mono font-bold tracking-tighter text-emerald-500">{paski}</div>
                </motion.div>
              )}

              <button
                disabled={generatingPaski}
                onClick={generatePaski}
                className="bg-emerald-500 hover:bg-emerald-600 text-white px-10 py-5 rounded-2xl font-bold text-lg flex items-center gap-3 mx-auto transition-all shadow-xl shadow-emerald-500/20"
              >
                {generatingPaski ? <Loader2 className="w-6 h-6 animate-spin" /> : <RefreshCw className="w-6 h-6" />}
                Generate New Paski
              </button>
            </motion.div>
          )}

          {activeTab === 'search' && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-8">
              <div className="max-w-2xl">
                <h2 className="text-3xl font-bold mb-6">Find Your Data</h2>
                <div className="flex gap-3">
                  <div className="relative flex-1">
                    <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-white/20 w-5 h-5" />
                    <input
                      value={searchQuery}
                      onChange={e => setSearchQuery(e.target.value)}
                      onKeyDown={e => e.key === 'Enter' && handleSearch()}
                      className="w-full bg-[#151515] border border-white/5 rounded-2xl pl-12 pr-4 py-4 focus:outline-none focus:border-emerald-500/50"
                      placeholder="Search by Name, Roll, or Session..."
                    />
                  </div>
                  <button onClick={handleSearch} className="bg-emerald-500 hover:bg-emerald-600 px-8 rounded-2xl font-bold transition-all">
                    Search
                  </button>
                </div>
              </div>

              <div className="grid gap-4">
                {searching ? (
                  <div className="py-20 text-center text-white/20">
                    <Loader2 className="w-10 h-10 animate-spin mx-auto mb-4" />
                    <p>Searching database...</p>
                  </div>
                ) : (
                  searchResults.map(res => (
                    <div key={res.id} className="bg-[#151515] border border-white/5 rounded-2xl p-6 flex items-center justify-between group hover:border-emerald-500/30 transition-all">
                      <div className="flex items-center gap-6">
                        <div className="w-16 h-16 rounded-xl overflow-hidden bg-white/5">
                          {res.photoUrl ? <img src={res.photoUrl} alt="" className="w-full h-full object-cover" referrerPolicy="no-referrer" /> : <UserIcon className="w-full h-full p-4 text-white/10" />}
                        </div>
                        <div>
                          <h3 className="text-lg font-bold">{res.name}</h3>
                          <p className="text-sm text-white/40">{res.roll} • {res.session} • {res.department}</p>
                        </div>
                      </div>
                      <button 
                        onClick={() => setSelectedUser(res)}
                        className="bg-white/5 hover:bg-white/10 px-6 py-2 rounded-xl text-sm font-bold border border-white/10 transition-all"
                      >
                        Select
                      </button>
                    </div>
                  ))
                )}
              </div>

              {selectedUser && (
                <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 z-50">
                  <div className="bg-[#151515] border border-white/10 rounded-3xl p-8 w-full max-w-lg shadow-2xl">
                    <div className="flex justify-between items-start mb-8">
                      <div className="flex items-center gap-4">
                        <div className="w-12 h-12 rounded-xl overflow-hidden bg-white/5">
                          {selectedUser.photoUrl ? <img src={selectedUser.photoUrl} alt="" className="w-full h-full object-cover" referrerPolicy="no-referrer" /> : <UserIcon className="w-full h-full p-3 text-white/10" />}
                        </div>
                        <div>
                          <h3 className="text-xl font-bold">{selectedUser.name}</h3>
                          <p className="text-sm text-white/40">{selectedUser.roll}</p>
                        </div>
                      </div>
                      <button onClick={() => setSelectedUser(null)} className="text-white/20 hover:text-white transition-colors">
                        <Plus className="w-6 h-6 rotate-45" />
                      </button>
                    </div>
                    
                    <div className="space-y-6">
                      <div className="grid grid-cols-2 gap-4 text-sm">
                        <div className="bg-white/5 p-4 rounded-2xl">
                          <div className="text-white/30 mb-1">Father's Name</div>
                          <div className="font-medium">{selectedUser.fatherName}</div>
                        </div>
                        <div className="bg-white/5 p-4 rounded-2xl">
                          <div className="text-white/30 mb-1">Mother's Name</div>
                          <div className="font-medium">{selectedUser.motherName}</div>
                        </div>
                        <div className="bg-white/5 p-4 rounded-2xl">
                          <div className="text-white/30 mb-1">Department</div>
                          <div className="font-medium">{selectedUser.department}</div>
                        </div>
                        <div className="bg-white/5 p-4 rounded-2xl">
                          <div className="text-white/30 mb-1">Session</div>
                          <div className="font-medium">{selectedUser.session}</div>
                        </div>
                      </div>

                      <div className="space-y-2">
                        <label className="text-sm font-bold text-white/50">Request Information Update</label>
                        <textarea
                          value={updateRequestText}
                          onChange={e => setUpdateRequestText(e.target.value)}
                          className="w-full bg-white/5 border border-white/10 rounded-2xl px-4 py-3 focus:outline-none focus:border-emerald-500/50 resize-none"
                          rows={3}
                          placeholder="What information needs to be updated?"
                        />
                      </div>

                      <button
                        disabled={sendingRequest || !updateRequestText.trim()}
                        onClick={submitUpdateRequest}
                        className="w-full bg-emerald-500 hover:bg-emerald-600 text-white font-bold py-4 rounded-2xl transition-all flex items-center justify-center gap-2"
                      >
                        {sendingRequest ? <Loader2 className="w-5 h-5 animate-spin" /> : <Send className="w-5 h-5" />}
                        Submit Update Request
                      </button>
                    </div>
                  </div>
                </motion.div>
              )}
            </motion.div>
          )}

          {activeTab === 'notices' && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-8">
              <h2 className="text-3xl font-bold mb-6">Club Notices</h2>
              <div className="grid gap-8">
                {notices.map(notice => (
                  <div key={notice.id} className="bg-[#151515] border border-white/5 rounded-3xl overflow-hidden">
                    {notice.imageUrl && (
                      <img src={notice.imageUrl} alt="" className="w-full h-64 object-cover" referrerPolicy="no-referrer" />
                    )}
                    <div className="p-8">
                      <div className="flex items-center gap-3 text-emerald-500 text-sm font-bold mb-4">
                        <Calendar className="w-4 h-4" />
                        {notice.createdAt?.toDate ? format(notice.createdAt.toDate(), 'PPP') : 'Recent'}
                      </div>
                      <h3 className="text-2xl font-bold mb-4">{notice.title}</h3>
                      <p className="text-white/60 leading-relaxed mb-8 whitespace-pre-wrap">{notice.content}</p>
                      
                      <div className="pt-8 border-t border-white/5">
                        <h4 className="font-bold mb-4 flex items-center gap-2">
                          <MessageSquare className="w-4 h-4" /> Comments
                        </h4>
                        <div className="space-y-4 mb-6">
                          {/* Comments would be fetched here per notice */}
                          <CommentSection noticeId={notice.id} user={user} />
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </motion.div>
          )}

          {activeTab === 'groups' && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="h-[calc(100vh-80px)] flex gap-6">
              <div className="w-80 flex flex-col gap-4">
                <button 
                  onClick={() => setShowCreateGroup(true)}
                  className="w-full bg-emerald-500 hover:bg-emerald-600 text-white p-4 rounded-2xl font-bold flex items-center justify-center gap-2 transition-all"
                >
                  <Plus className="w-5 h-5" /> Create New Group
                </button>
                <div className="flex-1 bg-[#111] border border-white/5 rounded-2xl overflow-y-auto p-4 space-y-2">
                  {groups.map(group => (
                    <button
                      key={group.id}
                      onClick={() => setActiveGroup(group)}
                      className={`w-full text-left p-4 rounded-xl transition-all ${activeGroup?.id === group.id ? 'bg-emerald-500/10 border border-emerald-500/20 text-emerald-500' : 'hover:bg-white/5 text-white/50'}`}
                    >
                      <div className="font-bold">{group.name}</div>
                      <div className="text-xs opacity-50">{group.memberIds.length} members</div>
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex-1 bg-[#111] border border-white/5 rounded-3xl flex flex-col overflow-hidden">
                {activeGroup ? (
                  <>
                    <div className="p-6 border-b border-white/5 flex justify-between items-center">
                      <h3 className="text-xl font-bold">{activeGroup.name}</h3>
                      <div className="text-xs text-white/30">{activeGroup.memberIds.length} Members</div>
                    </div>
                    <div className="flex-1 overflow-y-auto p-6 space-y-4">
                      {messages.map(msg => (
                        <div key={msg.id} className={`flex flex-col ${msg.senderId === (user.uid || user.id) ? 'items-end' : 'items-start'}`}>
                          <div className="text-[10px] text-white/30 mb-1 px-2">{msg.senderRoll}</div>
                          <div className={`max-w-[80%] p-4 rounded-2xl ${msg.senderId === (user.uid || user.id) ? 'bg-emerald-500 text-white rounded-tr-none' : 'bg-white/5 text-white/80 rounded-tl-none'}`}>
                            {msg.imageUrl && (
                              <img src={msg.imageUrl} alt="" className="w-full rounded-lg mb-2" referrerPolicy="no-referrer" />
                            )}
                            {msg.videoUrl && (
                              <video src={msg.videoUrl} controls className="w-full rounded-lg mb-2" />
                            )}
                            {msg.content}
                          </div>
                          <div className="text-[10px] text-white/20 mt-1 px-2">
                            {msg.createdAt?.toDate ? format(msg.createdAt.toDate(), 'p') : ''}
                          </div>
                        </div>
                      ))}
                    </div>
                    <form onSubmit={sendMessage} className="p-6 border-t border-white/5 space-y-4">
                      {messageFile && (
                        <div className="flex items-center gap-2 bg-white/5 p-2 rounded-xl text-xs text-emerald-500">
                          <ImageIcon className="w-4 h-4" />
                          {messageFile.name}
                          <button onClick={() => setMessageFile(null)} className="ml-auto text-white/20 hover:text-white"><Plus className="w-4 h-4 rotate-45" /></button>
                        </div>
                      )}
                      <div className="flex gap-3">
                        <div className="relative">
                          <input
                            type="file"
                            accept="image/*,video/*"
                            onChange={e => setMessageFile(e.target.files?.[0] || null)}
                            className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                          />
                          <button type="button" className="bg-white/5 hover:bg-white/10 p-4 rounded-2xl transition-all border border-white/10">
                            <ImageIcon className="w-6 h-6 text-white/40" />
                          </button>
                        </div>
                        <input
                          value={newMessage}
                          onChange={e => setNewMessage(e.target.value)}
                          className="flex-1 bg-white/5 border border-white/10 rounded-2xl px-6 py-4 focus:outline-none focus:border-emerald-500/50"
                          placeholder="Type a message..."
                        />
                        <button 
                          disabled={sendingMessage || (!newMessage.trim() && !messageFile)}
                          className="bg-emerald-500 hover:bg-emerald-600 p-4 rounded-2xl transition-all disabled:opacity-50"
                        >
                          <Send className="w-6 h-6" />
                        </button>
                      </div>
                    </form>
                  </>
                ) : (
                  <div className="flex-1 flex flex-col items-center justify-center text-white/10">
                    <MessageSquare className="w-20 h-20 mb-4" />
                    <p className="text-xl font-bold">Select a group to start chatting</p>
                  </div>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Create Group Modal */}
      {showCreateGroup && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-[#151515] border border-white/10 rounded-3xl p-8 w-full max-w-md shadow-2xl">
            <h3 className="text-2xl font-bold mb-6">Create New Group</h3>
            <div className="space-y-6">
              <div className="space-y-2">
                <label className="text-sm font-bold text-white/50">Group Name</label>
                <input
                  value={newGroupName}
                  onChange={e => setNewGroupName(e.target.value)}
                  className="w-full bg-white/5 border border-white/10 rounded-2xl px-4 py-3 focus:outline-none focus:border-emerald-500/50"
                  placeholder="Enter group name..."
                />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-bold text-white/50">Add Members (Roll Numbers)</label>
                <div className="flex gap-2">
                  <input
                    id="member-input"
                    className="flex-1 bg-white/5 border border-white/10 rounded-2xl px-4 py-3 focus:outline-none focus:border-emerald-500/50"
                    placeholder="Enter Roll..."
                    onKeyDown={async (e) => {
                      if (e.key === 'Enter') {
                        const roll = (e.target as HTMLInputElement).value;
                        if (roll && newGroupMembers.length < 3) {
                          // Verify user exists
                          const q = query(collection(db, 'users'), where('roll', '==', roll), where('status', '==', 'approved'));
                          const snap = await getDocs(q);
                          if (!snap.empty) {
                            setNewGroupMembers(prev => [...prev, snap.docs[0].id]);
                            (e.target as HTMLInputElement).value = '';
                          } else {
                            alert("User not found or not approved.");
                          }
                        } else if (newGroupMembers.length >= 3) {
                          alert("Max 4 members allowed (including you).");
                        }
                      }
                    }}
                  />
                </div>
                <div className="flex flex-wrap gap-2 mt-2">
                  {newGroupMembers.map(m => (
                    <div key={m} className="bg-emerald-500/10 text-emerald-500 px-3 py-1 rounded-lg text-xs font-bold border border-emerald-500/20 flex items-center gap-2">
                      {m.slice(0, 6)}...
                      <button onClick={() => setNewGroupMembers(prev => prev.filter(id => id !== m))}><Plus className="w-3 h-3 rotate-45" /></button>
                    </div>
                  ))}
                </div>
              </div>
              <div className="flex gap-3 pt-4">
                <button onClick={() => setShowCreateGroup(false)} className="flex-1 bg-white/5 hover:bg-white/10 py-4 rounded-2xl font-bold transition-all">Cancel</button>
                <button 
                  disabled={creatingGroup || !newGroupName.trim() || newGroupMembers.length === 0}
                  onClick={handleCreateGroup}
                  className="flex-1 bg-emerald-500 hover:bg-emerald-600 py-4 rounded-2xl font-bold transition-all disabled:opacity-50"
                >
                  Create
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function CommentSection({ noticeId, user }: { noticeId: string, user: any }) {
  const [comments, setComments] = useState<any[]>([]);
  const [newComment, setNewComment] = useState('');

  useEffect(() => {
    const unsub = onSnapshot(query(collection(db, `notices/${noticeId}/comments`), orderBy('createdAt', 'asc')), (snapshot) => {
      setComments(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
    });
    return unsub;
  }, [noticeId]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newComment.trim()) return;
    try {
      await addDoc(collection(db, `notices/${noticeId}/comments`), {
        noticeId,
        userId: user.uid || user.id,
        userRoll: user.roll,
        content: newComment,
        createdAt: serverTimestamp()
      });
      setNewComment('');
    } catch (err) {
      console.error(err);
    }
  };

  return (
    <div className="space-y-4">
      <div className="space-y-3">
        {comments.map(c => (
          <div key={c.id} className="bg-white/[0.02] p-4 rounded-2xl border border-white/5">
            <div className="flex justify-between items-center mb-1">
              <span className="text-xs font-bold text-emerald-500">Roll: {c.userRoll}</span>
              <span className="text-[10px] text-white/20">{c.createdAt?.toDate ? format(c.createdAt.toDate(), 'p') : ''}</span>
            </div>
            <p className="text-sm text-white/70">{c.content}</p>
          </div>
        ))}
      </div>
      <form onSubmit={handleSubmit} className="flex gap-2">
        <input
          value={newComment}
          onChange={e => setNewComment(e.target.value)}
          className="flex-1 bg-white/5 border border-white/10 rounded-xl px-4 py-2 text-sm focus:outline-none focus:border-emerald-500/50"
          placeholder="Add a comment..."
        />
        <button className="bg-emerald-500/10 text-emerald-500 p-2 rounded-xl hover:bg-emerald-500 hover:text-white transition-all border border-emerald-500/20">
          <Send className="w-4 h-4" />
        </button>
      </form>
    </div>
  );
}
