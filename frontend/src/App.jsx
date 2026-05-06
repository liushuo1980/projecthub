import React, { useState, useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, Link, Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from './context/AuthContext';
import Home from './pages/Home';
import Login from './pages/Login';
import CreateProject from './pages/CreateProject';
import ProjectDetail from './pages/ProjectDetail';
import ProjectOperation from './pages/ProjectOperation';
import UserProfile from './pages/UserProfile';
import AdminDashboard from './pages/AdminDashboard';
import MyProjects from './pages/MyProjects';
import Settings from './pages/Settings';
import Notifications from './pages/Notifications';
import CommentManagement from './pages/CommentManagement';
import CustomDialog from './components/CustomDialog';
import { LogOut, Layout, PlusCircle, User, ShieldCheck, Settings as SettingsIcon, Briefcase, Heart, Bell, Rocket, MessageSquare, Menu } from 'lucide-react';
import axios from 'axios';
import { clsx } from 'clsx';

const PrivateRoute = ({ children, roles }) => {
  const { user, loading } = useAuth();
  if (loading) return <div className="p-20 text-center text-slate-400 font-black tracking-widest animate-pulse">创南墙 LOADING...</div>;
  if (!user) return <Navigate to="/login" />;
  if (roles && !roles.includes(user.role)) return <Navigate to="/" />;
  return children;
};

function AppContent() {
  const { user, logout } = useAuth();
  const [notifCount, setNotifCount] = useState(0);
  const [notifications, setNotifications] = useState([]);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const navigate = useNavigate();

  const fetchNotifs = async () => {
    if (!user) return;
    try {
      const [countRes, listRes] = await Promise.all([
        axios.get('/api/projects/notifications/count'),
        axios.get('/api/projects/notifications/list')
      ]);
      const notifs = Array.isArray(listRes.data) ? listRes.data : [];
      const unreadList = notifs.filter(n => !n.is_read).length;
      setNotifCount((countRes.data?.count || 0) + unreadList);
      setNotifications(notifs);
    } catch (e) {}
  };

  const markAsRead = async (id, link) => {
    try {
      await axios.post(`/api/projects/notifications/${id}/read`);
      fetchNotifs();
      if (link) navigate(link);
    } catch (e) {}
  };

  useEffect(() => {
    fetchNotifs();
    const timer = setInterval(fetchNotifs, 30000); // Poll every 30s
    window.addEventListener('notif-update', fetchNotifs);
    return () => {
      clearInterval(timer);
      window.removeEventListener('notif-update', fetchNotifs);
    };
  }, [user]);

  // Header avatar cache busting - removed hourly constraint to be more reactive
  const avatarUrl = user?.avatar_url;

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col font-sans">
      <CustomDialog />
      
      {/* Modern Floating Navigation */}
      <nav className="fixed top-6 inset-x-0 z-50 px-4 pointer-events-none">
        <div className="max-w-7xl mx-auto flex justify-between items-center bg-white/70 backdrop-blur-2xl border border-white/20 shadow-[0_8px_32px_0_rgba(31,38,135,0.07)] rounded-[2.5rem] px-4 lg:px-8 h-20 pointer-events-auto relative">
          <Link to="/" className="flex items-center space-x-3 group mr-2">
            <div className="w-10 h-10 bg-slate-900 rounded-2xl flex items-center justify-center shadow-xl group-hover:scale-110 transition duration-500">
              <Rocket className="w-6 h-6 text-white" />
            </div>
            <span className="text-2xl font-black text-slate-900 tracking-tighter">创南墙</span>
          </Link>

          <div className="flex items-center space-x-1 sm:space-x-4">
            {user ? (
              <>
                <Link to="/my-projects" className="flex items-center space-x-2 text-slate-500 hover:text-slate-900 transition font-black text-sm uppercase tracking-widest px-3 py-2 rounded-xl hover:bg-slate-50">
                  <Briefcase className="w-4 h-4" />
                  <span className="hidden lg:inline">我的项目</span>
                </Link>

                <Link to="/my-favorites" className="hidden lg:flex items-center space-x-2 text-slate-500 hover:text-slate-900 transition font-black text-sm uppercase tracking-widest px-3 py-2 rounded-xl hover:bg-slate-50">
                  <Heart className="w-4 h-4" />
                  <span className="hidden lg:inline">我的收藏</span>
                </Link>

                <Link to="/comments" className="hidden lg:flex items-center space-x-2 text-slate-500 hover:text-slate-900 transition font-black text-sm uppercase tracking-widest px-3 py-2 rounded-xl hover:bg-slate-50">
                  <MessageSquare className="w-4 h-4" />
                  <span className="hidden lg:inline">评论管理</span>
                </Link>
                <Link to="/notifications" className="relative flex items-center space-x-2 text-slate-500 hover:text-slate-900 transition font-black text-sm uppercase tracking-widest px-3 py-2 rounded-xl hover:bg-slate-50">
                  <div className="relative">
                    <Bell className="w-4 h-4" />
                    {notifCount > 0 && (
                      <span className="absolute -top-1.5 -right-1.5 bg-red-500 text-white text-[8px] font-black w-3.5 h-3.5 rounded-full flex items-center justify-center border-2 border-white animate-bounce">
                        {notifCount}
                      </span>
                    )}
                  </div>
                  <span className="hidden lg:inline">消息中心</span>
                </Link>
                
                <div className="flex items-center lg:space-x-4 ml-1 lg:ml-2 border-l border-slate-100 pl-2 lg:pl-4">
                  {(user.role === 'admin' || user.role === 'teacher') && (
                    <Link to="/admin" className="hidden lg:flex items-center space-x-2 text-purple-500 hover:text-purple-700 transition font-black text-sm uppercase tracking-widest px-3 py-2 rounded-xl hover:bg-purple-50">
                      <ShieldCheck className="w-4 h-4" />
                      <span className="hidden lg:inline">管理后台</span>
                    </Link>
                  )}

                  <Link 
                    to="/settings"
                    className="flex items-center group/avatar cursor-pointer"
                  >
                    <div className="p-0.5 rounded-xl transition-colors duration-500 bg-slate-100 group-hover/avatar:bg-slate-900">
                      {avatarUrl ? (
                        <img src={avatarUrl} className="w-8 h-8 rounded-[10px] border-2 border-white object-cover" alt="" />
                      ) : (
                        <div className="w-8 h-8 rounded-[10px] bg-white flex items-center justify-center text-slate-900 font-black border-2 border-white text-xs">
                          {user.real_name?.[0]}
                        </div>
                      )}
                    </div>
                  </Link>

                  <button 
                    onClick={() => setIsMenuOpen(!isMenuOpen)}
                    className="lg:hidden p-2 text-slate-400 hover:text-slate-900 transition"
                  >
                    <Menu className="w-6 h-6" />
                  </button>

                  <button onClick={logout} className="hidden lg:flex items-center space-x-2 text-red-400 hover:text-red-600 transition font-black text-sm uppercase tracking-widest px-3 py-2 rounded-xl hover:bg-red-50">
                    <LogOut className="w-4 h-4" />
                    <span className="hidden lg:inline">安全退出</span>
                  </button>
                </div>
              </>
            ) : (
              <Link 
                to="/login" 
                className="bg-slate-900 text-white px-6 lg:px-10 py-3.5 rounded-[1.5rem] font-black hover:bg-slate-800 transition shadow-2xl shadow-slate-200 text-sm tracking-tight"
              >
                开始创业
              </Link>
            )}
          </div>

          {/* Mobile Glassmorphism Menu */}
          {isMenuOpen && (
            <div className="absolute top-24 right-0 w-64 bg-white/80 backdrop-blur-2xl border border-white/20 shadow-2xl rounded-[2.5rem] p-6 flex flex-col space-y-2 lg:hidden animate-in fade-in zoom-in-95 slide-in-from-top-4">
              <Link 
                to="/settings" 
                onClick={() => setIsMenuOpen(false)}
                className="flex items-center space-x-3 p-4 rounded-2xl hover:bg-slate-50 transition text-slate-600 font-black text-xs uppercase tracking-widest"
              >
                <div className="w-8 h-8 bg-slate-100 rounded-xl flex items-center justify-center"><User className="w-4 h-4" /></div>
                <span>个人设置</span>
              </Link>
              <Link 
                to="/my-favorites" 
                onClick={() => setIsMenuOpen(false)}
                className="flex items-center space-x-3 p-4 rounded-2xl hover:bg-slate-50 transition text-slate-600 font-black text-xs uppercase tracking-widest"
              >
                <div className="w-8 h-8 bg-pink-100 text-pink-500 rounded-xl flex items-center justify-center"><Heart className="w-4 h-4" /></div>
                <span>我的收藏</span>
              </Link>
              <Link 
                to="/comments" 
                onClick={() => setIsMenuOpen(false)}
                className="flex items-center space-x-3 p-4 rounded-2xl hover:bg-slate-50 transition text-slate-600 font-black text-xs uppercase tracking-widest"
              >
                <div className="w-8 h-8 bg-emerald-100 text-emerald-500 rounded-xl flex items-center justify-center"><MessageSquare className="w-4 h-4" /></div>
                <span>评论管理</span>
              </Link>
              {(user.role === 'admin' || user.role === 'teacher') && (
                <Link 
                  to="/admin" 
                  onClick={() => setIsMenuOpen(false)}
                  className="flex items-center space-x-3 p-4 rounded-2xl hover:bg-purple-50 transition text-purple-600 font-black text-xs uppercase tracking-widest"
                >
                  <div className="w-8 h-8 bg-purple-100 rounded-xl flex items-center justify-center"><ShieldCheck className="w-4 h-4" /></div>
                  <span>管理后台</span>
                </Link>
              )}
              <div className="h-px bg-slate-100 my-2 mx-4"></div>
              <button 
                onClick={() => { setIsMenuOpen(false); logout(); }}
                className="flex items-center space-x-3 p-4 rounded-2xl hover:bg-red-50 transition text-red-500 font-black text-xs uppercase tracking-widest text-left w-full"
              >
                <div className="w-8 h-8 bg-red-50 rounded-xl flex items-center justify-center"><LogOut className="w-4 h-4" /></div>
                <span>安全退出</span>
              </button>
            </div>
          )}
        </div>
      </nav>

      <main className="flex-grow max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-32 pb-20 w-full">
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/login" element={<Login />} />
          <Route path="/notifications" element={<PrivateRoute><Notifications /></PrivateRoute>} />
          <Route path="/comments" element={<PrivateRoute><CommentManagement /></PrivateRoute>} />
          <Route path="/projects/:id" element={<ProjectDetail />} />
          <Route path="/user/:userId" element={<UserProfile />} />
          <Route path="/projects/:id/operation" element={<PrivateRoute><ProjectOperation /></PrivateRoute>} />
          <Route path="/create-project" element={<PrivateRoute><CreateProject /></PrivateRoute>} />
          <Route path="/projects/:id/edit" element={<PrivateRoute><CreateProject /></PrivateRoute>} />
          <Route path="/admin" element={<PrivateRoute roles={['admin', 'teacher']}><AdminDashboard /></PrivateRoute>} />
          <Route path="/settings" element={<PrivateRoute><Settings /></PrivateRoute>} />
          <Route path="/my-projects" element={<PrivateRoute><MyProjects /></PrivateRoute>} />
          <Route path="/my-favorites" element={<PrivateRoute><MyProjects type="favorited" /></PrivateRoute>} />
        </Routes>
      </main>

      {/* Footer */}
      <footer className="bg-white border-t border-slate-50 py-12">
        <div className="max-w-7xl mx-auto px-4 text-center">
          <p className="text-slate-400 text-sm font-bold tracking-widest uppercase mb-2">创南墙 &copy; 2026</p>
          <p className="text-slate-300 text-xs font-medium italic">Empowering student entrepreneurs through collaboration.</p>
        </div>
      </footer>
    </div>
  );
}

function App() {
  const basePath = import.meta.env.VITE_APP_BASE_PATH || '/';
  return (
    <Router basename={basePath}>
      <AppContent />
    </Router>
  );
}

export default App;
