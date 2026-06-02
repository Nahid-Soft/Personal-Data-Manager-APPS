import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Lock, 
  Unlock, 
  Plus, 
  Trash2, 
  LogOut, 
  Eye, 
  EyeOff, 
  Search, 
  FileText, 
  Check, 
  Edit3, 
  Clock, 
  AlertTriangle,
  FilePenLine,
  UserCheck
} from 'lucide-react';
import { encryptData, decryptData } from './lib/crypto.ts';

interface VaultItem {
  id: number;
  title: string;
  content: string; // Encrypted string of combined JSON { title, content }
  created_at: string;
}

interface DecryptedNote {
  id: number;
  title: string;
  content: string;
  created_at: string;
  error?: boolean;
}

export default function App() {
  const [isConfigured, setIsConfigured] = useState<boolean | null>(null);
  const [loadingStatus, setLoadingStatus] = useState(true);
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [token, setToken] = useState<string | null>(localStorage.getItem('vault_token'));
  const [isLoggedOut, setIsLoggedOut] = useState(false); // Helper if needed
  const [userEmail, setUserEmail] = useState('prince6652@gmail.com');
  const [items, setItems] = useState<VaultItem[]>([]);
  
  // Search state
  const [searchQuery, setSearchQuery] = useState('');
  
  // Selected note detail / editing state
  const [selectedItemId, setSelectedItemId] = useState<number | null>(null);
  const [isEditing, setIsEditing] = useState(false); // True when creating/editing notes
  
  // Input Form states
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  
  // Note field states
  const [noteTitle, setNoteTitle] = useState('');
  const [noteContent, setNoteContent] = useState('');
  
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [sessionKey, setSessionKey] = useState<string>('');

  // 1. Initial configuration check
  useEffect(() => {
    const checkAuthStatus = async () => {
      try {
        const res = await fetch('/api/auth/status');
        if (res.ok) {
          const data = await res.json();
          setIsConfigured(data.registered);
          if (data.email) {
            setUserEmail(data.email);
          }
        }
      } catch (err) {
        console.error('System initialization error:', err);
      } finally {
        setLoadingStatus(false);
      }
    };
    
    checkAuthStatus();
  }, []);

  // 2. Load items if token verified
  useEffect(() => {
    if (token) {
      setIsLoggedIn(true);
      fetchItems(token);
    }
  }, [token]);

  const fetchItems = async (activeToken: string) => {
    try {
      const res = await fetch('/api/vault', {
        headers: { 'Authorization': `Bearer ${activeToken}` }
      });
      if (res.ok) {
        const data = await res.json();
        setItems(data);
      } else {
        handleLogout();
      }
    } catch (err) {
      console.error('Failed to load secure database items', err);
    }
  };

  // Setup Master Password
  const handleSetupPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');

    if (password !== confirmPassword) {
      setError('পাসওয়ার্ড দুটি মেলেনি!');
      return;
    }
    if (password.length < 4) {
      setError('পাসওয়ার্ডটি অন্তত ৪ সংখ্যার হতে হবে।');
      return;
    }

    try {
      const res = await fetch('/api/auth/setup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password })
      });
      const data = await res.json();
      if (res.ok) {
        localStorage.setItem('vault_token', data.token);
        setMasterPasswordAndTriggerLogin(password, data.token);
        setIsConfigured(true);
        setSuccessMsg('মাস্টার পাসওয়ার্ড সফলভাবে সেট করা হয়েছে!');
      } else {
        setError(data.error || 'সেটআপ ব্যর্থ হয়েছে');
      }
    } catch (err) {
      setError('সার্ভার কানেকশন ত্রুটি! পুনরায় চেষ্টা করুন।');
    }
  };

  // Authenticate Access
  const handleUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password })
      });
      const data = await res.json();
      if (res.ok) {
        localStorage.setItem('vault_token', data.token);
        setMasterPasswordAndTriggerLogin(password, data.token);
      } else {
        setError(data.error || 'ভুল মাস্টার পাসওয়ার্ড! পুনরায় চেষ্টা করুন।');
      }
    } catch (err) {
      setError('সার্ভার কানেকশন ত্রুটি! পৃষ্ঠাটি রিফ্রেশ করুন।');
    }
  };

  const setMasterPasswordAndTriggerLogin = (pw: string, activeToken: string) => {
    setMasterPassword(pw);
    setToken(activeToken);
    setIsLoggedIn(true);
    setPassword('');
    setConfirmPassword('');
  };

  const setMasterPassword = (pw: string) => {
    setSessionKey(pw);
    sessionStorage.setItem('secure_session_key', pw);
  };
  const getMasterPassword = () => {
    return sessionKey || sessionStorage.getItem('secure_session_key') || '';
  };

  // Client side bulk local decryption mapping
  const decryptedItems: DecryptedNote[] = items.map(item => {
    const pw = getMasterPassword();
    if (!pw) {
      return {
        id: item.id,
        title: '🔒 লকড রেকর্ড (ডিক্রিপশন ব্যর্থ)',
        content: 'সেশন আনলক কি পাওয়া যায়নি।',
        created_at: item.created_at,
        error: true
      };
    }
    const decryptedStr = decryptData(item.content, pw);
    if (!decryptedStr) {
      return {
        id: item.id,
        title: '🔒 লকড রেকর্ড (ভুল পাসওয়ার্ড)',
        content: 'আপনার ইনপুট দেওয়া পাসওয়ার্ডটি এই নোটের জন্য সঠিক নয়।',
        created_at: item.created_at,
        error: true
      };
    }
    try {
      const parsed = JSON.parse(decryptedStr);
      return {
        id: item.id,
        title: parsed.title || 'শিরোনামহীন নোট',
        content: parsed.content || '',
        created_at: item.created_at,
        error: false
      };
    } catch {
      return {
        id: item.id,
        title: '🔒 লকড রেকর্ড (অবজেক্ট ত্রুটি)',
        content: 'ডেটা ডিক্রিপ্ট করা গেছে কিন্তু তথ্যগুলো সঠিক ফরম্যাটে নেই।',
        created_at: item.created_at,
        error: true
      };
    }
  });

  // Filter notes based on local memory search query
  const filteredNotes = decryptedItems.filter(note => {
    const q = searchQuery.toLowerCase();
    return note.title.toLowerCase().includes(q) || note.content.toLowerCase().includes(q);
  });

  // Write/Update Note
  const handleSaveNote = async (e: React.FormEvent) => {
    e.preventDefault();
    const pw = getMasterPassword();
    if (!pw) {
      setError('সেশন ডিক্রিপশন পাসওয়ার্ড পাওয়া যায়নি! অনুগ্রহ করে পুনরায় লগইন করুন।');
      return;
    }

    if (!noteTitle.trim()) {
      alert('অনুগ্রহ করে নোটের একটি টাইটেল বা শিরোনাম দিন।');
      return;
    }

    // Combine Title & Content into standard JSON block
    const payload = JSON.stringify({
      title: noteTitle,
      content: noteContent
    });

    // Client-side Encrypt (Server never witnesses raw input!)
    const encryptedContent = encryptData(payload, pw);

    const isEditMode = selectedItemId !== null;
    const url = isEditMode ? `/api/vault/${selectedItemId}` : '/api/vault';
    const method = isEditMode ? 'PUT' : 'POST';

    try {
      const res = await fetch(url, {
        method,
        headers: { 
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json' 
        },
        body: JSON.stringify({ title: '[Secure-Notepad]', content: encryptedContent })
      });

      if (res.ok) {
        setNoteTitle('');
        setNoteContent('');
        setIsEditing(false);
        const data = await res.json();
        await fetchItems(token!);
        
        if (!isEditMode && data.id) {
          setSelectedItemId(data.id);
        }
      } else {
        alert('তথ্য সংরক্ষণ করা যায়নি। সার্ভার বা সেশন সমস্যা।');
      }
    } catch (err) {
      alert('সংরক্ষণ কানেকশন ত্রুটি!');
    }
  };

  const handleDelete = async (id: number) => {
    if (!confirm('আপনি কি নিশ্চিতভাবে এই নোটটি মুছে ফেলতে চান?')) return;
    try {
      const res = await fetch(`/api/vault/${id}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) {
        fetchItems(token!);
        if (selectedItemId === id) {
          setSelectedItemId(null);
          setIsEditing(false);
        }
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleLogout = () => {
    localStorage.removeItem('vault_token');
    sessionStorage.removeItem('secure_session_key');
    setToken(null);
    setSessionKey('');
    setIsLoggedIn(false);
    setSelectedItemId(null);
    setIsEditing(false);
    setItems([]);
    setSearchQuery('');
    setPassword('');
  };

  const handleEditNote = (note: DecryptedNote) => {
    if (note.error) return;
    setNoteTitle(note.title);
    setNoteContent(note.content);
    setIsEditing(true);
  };

  const handleCreateNewNote = () => {
    setSelectedItemId(null);
    setNoteTitle('');
    setNoteContent('');
    setIsEditing(true);
  };

  const selectedNote = decryptedItems.find(n => n.id === selectedItemId);

  // Loading indicator for starting flow
  if (loadingStatus) {
    return (
      <div className="min-h-screen bg-vault-bg flex items-center justify-center font-sans">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-vault-accent mx-auto"></div>
          <p className="text-xs text-vault-muted mt-4 font-mono">INITIALIZING VAULT...</p>
        </div>
      </div>
    );
  }

  // Auth/Unlock Views
  if (!isLoggedIn) {
    return (
      <div className="min-h-screen bg-vault-bg flex items-center justify-center p-4 font-sans text-vault-text">
        <motion.div 
          initial={{ opacity: 0, y: 15 }}
          animate={{ opacity: 1, y: 0 }}
          className="max-w-md w-full bg-white rounded-2xl border border-vault-border p-8 notepad-shadow"
        >
          {/* Main shield header info */}
          <div className="text-center mb-8">
            <div className="w-14 h-14 bg-amber-50 rounded-2xl border border-amber-200/50 flex items-center justify-center mx-auto mb-4 text-vault-accent">
              <Unlock className="w-6 h-6 stroke-[2]" />
            </div>
            <h1 className="text-2xl font-bold tracking-tight text-[#1E1D1A]">ব্যক্তিগত ভল্ট</h1>
            <p className="text-xs text-vault-muted mt-1.5 flex items-center justify-center gap-1.5 font-medium">
              <span className="w-1.5 h-1.5 rounded-full bg-green-600 animate-pulse"></span> 
              স্বয়ংক্রিয় এক্সেস মোড: Only Myself ({userEmail})
            </p>
          </div>

          <AnimatePresence mode="wait">
            {!isConfigured ? (
              // STEP: First time configuration setup
              <motion.form 
                key="setup"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                onSubmit={handleSetupPassword} 
                className="space-y-4"
              >
                <div className="bg-amber-55 bg-amber-50/60 border border-amber-200/45 rounded-xl p-4 text-xs leading-relaxed text-amber-800 mb-4">
                  🌱 <strong>স্বাগতম!</strong> এটি আপনার প্রথম সেশন। আপনার ডেটা ক্লায়েন্ট-সাইড এনক্রিপ্ট করার জন্য একটি নতুন মাস্টার পাসওয়ার্ড সেট করুন। এই পাসওয়ার্ডটি ব্যাকএন্ডে বা সার্ভারে কখনো সংরক্ষণ করা হবে না।
                </div>

                <div>
                  <label className="text-[11px] font-bold text-[#6B6960] uppercase tracking-wide mb-1.5 block">মাস্টার পাসওয়ার্ড সেট করুন</label>
                  <div className="relative">
                    <input 
                      type={showPassword ? 'text' : 'password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="w-full bg-[#FAF9F6] border border-vault-border rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-1 focus:ring-vault-accent/40 focus:border-vault-accent text-[#2C2A24]"
                      placeholder="••••••••"
                      required
                    />
                    <button 
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3.5 top-1/2 -translate-y-1/2 text-vault-muted hover:text-vault-text"
                    >
                      {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>
                </div>

                <div>
                  <label className="text-[11px] font-bold text-[#6B6960] uppercase tracking-wide mb-1.5 block">পাসওয়ার্ড নিশ্চিত করুন</label>
                  <input 
                    type={showPassword ? 'text' : 'password'}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    className="w-full bg-[#FAF9F6] border border-vault-border rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-1 focus:ring-vault-accent/40 focus:border-vault-accent text-[#2C2A24]"
                    placeholder="••••••••"
                    required
                  />
                </div>

                {error && (
                  <p className="text-xs text-red-600 bg-red-50 border border-red-200 p-2.5 rounded-lg flex items-center gap-1.5">
                    <AlertTriangle size={14} /> {error}
                  </p>
                )}

                <button 
                  type="submit"
                  className="w-full bg-vault-accent text-white font-bold py-3.5 px-4 rounded-xl hover:bg-amber-700 transition-all shadow-sm active:scale-[0.98] cursor-pointer mt-2 text-sm tracking-wide"
                >
                  পাসওয়ার্ড সেট করে প্রবেশ করুন
                </button>
              </motion.form>
            ) : (
              // STEP: Standard log-in vault unlock
              <motion.form 
                key="unlock"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                onSubmit={handleUnlock} 
                className="space-y-4"
              >
                <div>
                  <label className="text-[11px] font-bold text-[#6B6960] uppercase tracking-wide mb-1.5 block">মাস্টার পাসওয়ার্ড লিখুন</label>
                  <div className="relative">
                    <input 
                      type={showPassword ? 'text' : 'password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="w-full bg-[#FAF9F6] border border-vault-border rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-1 focus:ring-vault-accent/40 focus:border-vault-accent text-[#2C2A24]"
                      placeholder="মাস্টার পাসওয়ার্ড লিখুন..."
                      autoFocus
                      required
                    />
                    <button 
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3.5 top-1/2 -translate-y-1/2 text-vault-muted hover:text-vault-text"
                    >
                      {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>
                </div>

                {error && (
                  <p className="text-xs text-red-600 bg-red-50 border border-red-200 p-2.5 rounded-lg flex items-center gap-1.5">
                    <AlertTriangle size={14} /> {error}
                  </p>
                )}

                <button 
                  type="submit"
                  className="w-full bg-vault-accent text-white font-semibold py-3.5 px-4 rounded-xl hover:bg-amber-700 transition-all shadow-sm active:scale-[0.98] cursor-pointer text-sm tracking-wide"
                >
                  ভল্ট আনলক করুন
                </button>
              </motion.form>
            )}
          </AnimatePresence>

          <div className="mt-8 pt-6 border-t border-[#F2F1EC] text-center">
            <span className="text-[10px] text-[#A3A199] font-mono tracking-widest uppercase">AES-256 CLIENT ENCRYPTION</span>
          </div>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-screen bg-vault-bg text-vault-text overflow-hidden font-sans">
      
      {/* Sleek Custom Header for 'Only Myself (ব্যক্তিগত তথ্য)' */}
      <header className="bg-white border-b border-vault-border px-6 py-4 flex items-center justify-between shrink-0 notepad-shadow z-10">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-amber-50 border border-amber-200/50 flex items-center justify-center text-vault-accent">
            <Lock className="w-4 h-4 stroke-[2]" />
          </div>
          <div>
            <h1 className="text-sm sm:text-base font-bold text-[#1E1D1A] tracking-tight">Only Myself (ব্যক্তিগত তথ্য)</h1>
            <p className="text-[10px] text-vault-muted font-medium leading-none mt-0.5">সব ডাটা ব্রাউজারে সম্পূর্ণ এনক্রিপ্ট হয়ে ড্রাইভে প্রেরিত হয় • AES-256</p>
          </div>
        </div>
        <div className="flex items-center gap-4">
          <div className="hidden xs:flex flex-col items-end text-right">
            <div className="text-[9px] text-[#A3A199] font-bold uppercase tracking-wide leading-none">লগইন অ্যাকাউন্ট</div>
            <span className="text-xs font-mono font-bold text-[#1E1D1A] mt-0.5">{userEmail}</span>
          </div>
          <div className="w-2 h-2 rounded-full bg-green-500 animate-pulse shadow-[0_0_8px_rgba(34,197,94,0.6)]" title="সুরক্ষিত সংযোগ"></div>
        </div>
      </header>

      <div className="flex flex-1 overflow-hidden">
        
        {/* 1. Mobile Notepad list Drawer / Sidebar */}
        <aside className="w-80 bg-vault-sidebar border-r border-vault-border flex flex-col shrink-0">
        
        {/* User identification card */}
        <div className="p-5 border-b border-vault-border">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <div className="w-3 h-3 rounded-full bg-green-600 animate-pulse"></div>
              <span className="text-[11px] font-bold text-green-800 uppercase tracking-wider">ভল্ট সেশন চালু</span>
            </div>
            
            <button 
              onClick={handleLogout}
              title="লক সেশন"
              className="p-1 px-2 border border-vault-border rounded-lg bg-white hover:bg-[#FAF9F6] text-red-600 text-xs flex items-center gap-1 transition-all"
            >
              <LogOut size={12} /> লক করুন
            </button>
          </div>

          <div className="bg-white rounded-xl p-3 border border-vault-border notepad-shadow flex items-start gap-2.5">
            <div className="bg-amber-50 p-2 rounded-lg text-vault-accent text-xs">
              <UserCheck size={16} />
            </div>
            <div className="min-w-0 flex-1">
              <span className="text-[10px] text-vault-muted font-bold block uppercase leading-none">মালিক এক্সেস</span>
              <span className="text-xs font-mono font-bold truncate text-[#1E1D1A] block mt-1">{userEmail}</span>
            </div>
          </div>
        </div>

        {/* Create Note & Search controls */}
        <div className="p-4 space-y-3 shrink-0">
          <button 
            onClick={handleCreateNewNote}
            className="w-full bg-vault-accent text-white font-semibold py-3 px-4 rounded-xl hover:bg-amber-700 transition-all shadow-sm flex items-center justify-center gap-2 active:scale-95 cursor-pointer text-sm"
          >
            <Plus size={16} /> নতুন নোট লিখুন
          </button>

          <div className="relative">
            <Search size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-vault-muted" />
            <input 
              type="text" 
              placeholder="নোট খুঁজুন..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-white border border-vault-border rounded-xl pl-9 pr-4 py-2.5 text-xs text-vault-text focus:outline-none focus:ring-1 focus:ring-vault-accent/30 focus:border-vault-accent transition-all placeholder-vault-muted"
            />
          </div>
        </div>

        {/* Notes Items List */}
        <div className="flex-1 overflow-y-auto px-2 pb-4 space-y-1.5">
          {filteredNotes.length === 0 ? (
            <div className="text-center py-12 text-vault-muted text-xs italic px-4">
              কোনো সুরক্ষিত নোট পাওয়া যায়নি।
            </div>
          ) : (
            filteredNotes.map((note) => {
              const isSelected = selectedItemId === note.id;
              return (
                <div 
                  key={note.id}
                  onClick={() => {
                    setSelectedItemId(note.id);
                    setIsEditing(false);
                  }}
                  className={`group mx-2 p-3.5 rounded-xl cursor-pointer transition-all border ${
                    isSelected 
                      ? 'bg-white border-vault-accent ring-1 ring-vault-accent/20 text-[#1E1D1A]' 
                      : 'border-transparent hover:bg-white hover:border-vault-border bg-transparent text-vault-text'
                  }`}
                >
                  <div className="flex justify-between items-start gap-2">
                    <h3 className={`font-bold text-xs truncate flex-1 ${isSelected ? 'text-amber-800' : 'text-[#302F2B]'}`}>
                      {note.title}
                    </h3>
                    
                    {/* Delete actions */}
                    <button 
                      onClick={(e) => { e.stopPropagation(); handleDelete(note.id); }}
                      className="p-1 hover:text-red-600 transition-all text-vault-muted rounded"
                      title="নোট মুছুন"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                  
                  <p className="text-[11px] text-vault-muted line-clamp-2 mt-1 font-medium leading-relaxed">
                    {note.content}
                  </p>

                  <div className="flex items-center justify-between mt-3 pt-2.5 border-t border-[#F2F1EC] text-[10px] text-vault-muted font-mono leading-none">
                    <span className="flex items-center gap-1">
                      <Clock size={10} />
                      {new Date(note.created_at).toLocaleDateString('bn-BD', {
                        day: 'numeric',
                        month: 'short',
                        year: 'numeric'
                      })}
                    </span>
                    
                    {!note.error && (
                      <span className="text-[9px] text-[#2F6B4E] uppercase font-bold tracking-wider">AES-256</span>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Footer status bar */}
        <div className="p-4 bg-white border-t border-vault-border flex items-center justify-between text-[10px] text-vault-muted font-mono">
          <span>মোট: {items.length} টি রেকর্ড</span>
          <span className="flex items-center gap-1 text-green-700 font-bold uppercase tracking-wide">
            <span className="w-1.5 h-1.5 rounded-full bg-green-600 shadow-[0_0_8px_green]"></span> সুরক্ষাবস্থা: সক্রিয়
          </span>
        </div>
      </aside>

      {/* 2. Main Editor/Viewer Notebook Sheet Area */}
      <main className="flex-1 overflow-auto flex flex-col bg-[#FAF9F6] p-6 lg:p-10">
        
        <div className="max-w-3xl w-full mx-auto flex-1 flex flex-col">
          
          <AnimatePresence mode="wait">
            
            {isEditing ? (
              // EDIT / CREATE SECURE NOTE FORM
              <motion.form 
                key="editor"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                onSubmit={handleSaveNote}
                className="flex-1 flex flex-col bg-white rounded-2xl border border-vault-border p-6 lg:p-8 notepad-shadow relative overflow-hidden"
              >
                {/* Lined notebook accent bar */}
                <div className="absolute top-0 left-0 right-0 h-1.5 bg-vault-accent"></div>

                {/* Form header actions */}
                <div className="flex justify-between items-center pb-4 mb-6 border-b border-[#F2F1EC] shrink-0">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-vault-accent uppercase tracking-wider">
                    <FilePenLine size={14} /> 
                    {selectedItemId ? 'সুরক্ষিত নোট সম্পাদনা' : 'নতুন সুরক্ষিত নোট তৈরি'}
                  </div>
                  
                  <div className="flex items-center gap-2">
                    <button 
                      type="button"
                      onClick={() => {
                        setIsEditing(false);
                        if (!selectedItemId) setSelectedItemId(null);
                      }}
                      className="px-4 py-2 text-xs border border-vault-border rounded-xl hover:bg-[#FAF9F6] font-semibold text-[#6B6960] transition-colors"
                    >
                      বাতিল
                    </button>
                    <button 
                      type="submit"
                      className="px-4 py-2 text-xs bg-vault-accent text-white font-bold rounded-xl hover:bg-amber-700 shadow-sm transition-colors flex items-center gap-1.5"
                    >
                      <Check size={14} /> সংরক্ষণ করুন
                    </button>
                  </div>
                </div>

                {/* Title edit field */}
                <div className="mb-4">
                  <input 
                    type="text" 
                    placeholder="নোটের শিরোনাম বা টাইটেল লিখুন..."
                    value={noteTitle}
                    onChange={(e) => setNoteTitle(e.target.value)}
                    className="w-full text-xl lg:text-2xl font-bold border-b border-[#F2F1EC] pb-3 focus:outline-none focus:border-vault-accent text-[#1E1D1A] placeholder-[#BEBCB2]"
                    required
                  />
                </div>

                {/* Body Content area */}
                <div className="flex-1">
                  <textarea 
                    placeholder="আপনার ব্যক্তিগত, সংবেদনশীল তথ্য বা বিবরণ এখানে লিখুন। সেভ হওয়ার আগেই ব্রাউজারের ভেতর এই লেখা ক্লায়েন্ট-সাইড মেমোরিতে সম্পূর্ণরূপে এনক্রিপ্ট হয়ে যাবে..."
                    value={noteContent}
                    onChange={(e) => setNoteContent(e.target.value)}
                    className="w-full h-full min-h-[300px] text-sm lg:text-base leading-relaxed resize-none focus:outline-none text-[#2C2A24] placeholder-vault-muted"
                    required
                  />
                </div>
              </motion.form>
            ) : selectedNote ? (
              // MOBILE NOTEPAD VISUAL READ-ONLY VIEW
              <motion.div 
                key="viewer"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                className="flex-1 flex flex-col bg-white rounded-2xl border border-vault-border p-6 lg:p-10 notepad-shadow relative overflow-hidden"
              >
                {/* Visual binder tabs of clean notepad decoration */}
                <div className="absolute top-0 left-0 right-0 h-1.5 bg-amber-500/20"></div>

                {/* Content Actions */}
                <div className="flex justify-between items-center pb-4 mb-6 border-b border-[#F2F1EC] shrink-0 text-xs">
                  <div className="font-mono text-vault-muted flex items-center gap-1">
                    <Clock size={12} />
                    তৈরি: {new Date(selectedNote.created_at).toLocaleString('bn-BD', {
                      hour12: true,
                      hour: 'numeric',
                      minute: 'numeric',
                      day: 'numeric',
                      month: 'long',
                      year: 'numeric'
                    })}
                  </div>

                  <div className="flex items-center gap-2">
                    {!selectedNote.error && (
                      <button 
                        onClick={() => handleEditNote(selectedNote)}
                        className="px-4 py-2 border border-vault-border rounded-xl hover:bg-[#FAF9F6] text-[#423E37] font-semibold flex items-center gap-1.5 transition-colors"
                      >
                        <Edit3 size={13} /> নোট পরিবর্তন করুন
                      </button>
                    )}
                  </div>
                </div>

                {/* Big bold headlines mobile styling */}
                <div className="select-text">
                  <h1 className="text-2xl lg:text-3xl font-black text-[#1E1D1A] tracking-tight mb-4 leading-tight">
                    {selectedNote.title}
                  </h1>
                </div>

                {/* Horizontal spacer */}
                <div className="h-[1px] bg-vault-accent/20 w-16 mb-6"></div>

                {/* Detailed body view styled notebook papers */}
                <div className="flex-1 overflow-auto select-text">
                  <p className="text-sm lg:text-base leading-relaxed text-[#2E2C28] whitespace-pre-wrap font-medium break-words">
                    {selectedNote.content}
                  </p>
                </div>

                {/* Cryptography notice footer inside notebook sheet */}
                <div className="mt-8 pt-4 border-t border-[#F2F1EC] flex justify-between items-center text-[10px] text-vault-muted">
                  <span>রেকর্ড আইডি: #{selectedNote.id}</span>
                  <span className="font-mono uppercase font-bold text-vault-accent bg-amber-50 px-2 py-0.5 rounded border border-amber-200/50">
                    AES-256 Client Decrypted
                  </span>
                </div>
              </motion.div>
            ) : (
              // DEFAULT EMPTY SCREEN
              <div className="flex-1 flex flex-col items-center justify-center text-center p-8 border-2 border-dashed border-[#E5E3DC] rounded-2xl bg-white/20">
                <div className="w-14 h-14 bg-white border border-vault-border rounded-2xl flex items-center justify-center mb-4 text-vault-muted notepad-shadow">
                  <FileText className="w-6 h-6 stroke-[1.5]" />
                </div>
                <h3 className="text-base font-bold text-[#1E1D1A] mb-1">কোনো নোট সিলেক্ট করা নেই</h3>
                <p className="text-xs text-vault-muted max-w-xs mx-auto leading-relaxed">
                  বামদিকের তালিকা থেকে যেকোনো সুরক্ষিত নোট নির্বাচন করুন অথবা একটি নতুন নোট তৈরি করতে শুরু করুন।
                </p>
                <button 
                  onClick={handleCreateNewNote}
                  className="mt-4 px-4 py-2 text-xs bg-vault-accent text-white font-bold rounded-xl hover:bg-amber-700 transition-colors"
                >
                  ➕ নতুন নোট লিখুন
                </button>
              </div>
            )}
            
          </AnimatePresence>
          
        </div>
      </main>
      </div>
    </div>
  );
}
