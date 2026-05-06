import React, { useState, useEffect, useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import axios from 'axios';
import { useAuth } from '../context/AuthContext';
import { Layout, Rocket, Settings, LogOut, PlusCircle, ArrowRight, User, Clock, Bell, CheckCircle2, XCircle, Heart, ChevronLeft, ChevronRight } from 'lucide-react';
import { showDialog } from '../components/CustomDialog';
import { clsx } from 'clsx';

const MyProjects = ({ type: pageType }) => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [leading, setLeading] = useState([]);
  const [participating, setParticipating] = useState([]);
  const [applied, setApplied] = useState([]);
  const [invitations, setInvitations] = useState([]);
  const [favorited, setFavorited] = useState([]);
  const [totalFavorited, setTotalFavorited] = useState(0);
  const [loading, setLoading] = useState(true);

  // Pagination for favorited projects
  const [favPage, setFavPage] = useState(1);
  const [favPerPage, setFavPerPage] = useState(12);

  const fetchMyProjects = async () => {
    if (pageType === 'favorited') return; // Handled separately
    try {
      const { data } = await axios.get(`/api/projects/user/${user.id}`);
      setLeading(data.leading || []);
      setParticipating(data.participating || []);
      setApplied(data.applied || []);
      setInvitations(data.invitations || []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const fetchFavoritedProjects = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await axios.get(`/api/projects?favoritedOnly=true&page=${favPage}&limit=${favPerPage}`);
      setFavorited(data.projects || []);
      setTotalFavorited(data.total || 0);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [favPage, favPerPage]);

  useEffect(() => {
    if (user) {
      if (pageType === 'favorited') fetchFavoritedProjects();
      else fetchMyProjects();
    }
  }, [user, pageType, fetchFavoritedProjects]);

  const handleExitProject = async (projectId) => {
    const confirmed = await showDialog({ type: 'confirm', message: '确定要退出该项目吗？' });
    if (!confirmed) return;
    try {
      const { data } = await axios.get(`/api/projects/${projectId}`);
      const membership = data.members.find(m => m.user_id === user.id);
      if (membership) {
        await axios.delete(`/api/projects/${projectId}/members/${membership.id}`);
        fetchMyProjects();
      }
    } catch (err) {
      showDialog({ message: '退出失败' });
    }
  };

  const handleJoinProject = async (projectId) => {
    try {
      const res = await axios.post(`/api/projects/${projectId}/join`);
      showDialog({ message: res.data.message });
      fetchMyProjects();
    } catch (err) {
      showDialog({ message: '操作失败' });
    }
  };

  const handleFavorite = async (projectId) => {
    try {
      await axios.post(`/api/projects/${projectId}/favorite`);
      if (pageType === 'favorited') fetchFavoritedProjects();
      else fetchMyProjects();
    } catch (e) {}
  };

  const PaginationControls = ({ currentPage, totalItems, perPage, onPerPageChange, onPageChange }) => {
    const totalPages = Math.ceil(totalItems / perPage) || 1;
    return (
      <div className="px-8 py-6 bg-white rounded-[2.5rem] border border-slate-100 flex flex-col sm:flex-row items-center justify-between gap-4 mt-8 shadow-sm">
        <div className="flex items-center space-x-4">
          <span className="text-xs font-bold text-slate-400 uppercase tracking-widest text-nowrap">每页显示</span>
          <select 
            className="bg-slate-50 border border-slate-100 rounded-lg px-3 py-1 text-sm font-bold text-slate-700 focus:ring-2 focus:ring-blue-500 outline-none"
            value={perPage}
            onChange={(e) => onPerPageChange(parseInt(e.target.value))}
          >
            {[12, 24, 48, 96].map(n => <option key={n} value={n}>{n}</option>)}
          </select>
          <span className="text-xs font-bold text-slate-400 text-nowrap">共 {totalItems} 条记录</span>
        </div>
        <div className="flex items-center space-x-2">
          <button disabled={currentPage === 1} onClick={() => onPageChange(Math.max(1, currentPage - 1))} className="p-2 border border-slate-200 rounded-lg hover:bg-slate-50 disabled:opacity-30 transition"><ChevronLeft className="w-4 h-4 text-slate-600" /></button>
          <div className="text-sm font-black text-slate-900 px-4 whitespace-nowrap">第 {currentPage} / {totalPages} 页</div>
          <button disabled={currentPage === totalPages || totalPages === 0} onClick={() => onPageChange(Math.min(totalPages, currentPage + 1))} className="p-2 border border-slate-200 rounded-lg hover:bg-slate-50 disabled:opacity-30 transition"><ChevronRight className="w-4 h-4 text-slate-600" /></button>
        </div>
      </div>
    );
  };

  if (loading && (leading.length === 0 && favorited.length === 0)) return <div className="p-20 text-center text-slate-400 font-black tracking-widest animate-pulse">创南墙 LOADING...</div>;

  const ProjectCard = ({ project, isOwner, type }) => (
    <div className="bg-white rounded-[2rem] border border-slate-100 p-8 shadow-sm hover:shadow-md transition group flex flex-col h-full relative">
      {/* Upper Area: Clickable for Details */}
      <Link to={`/projects/${project.id}`} className="flex justify-between items-start mb-6 cursor-pointer z-10">
        <div className="flex items-center space-x-4">
          <div className="w-16 h-16 bg-slate-50 rounded-2xl flex items-center justify-center overflow-hidden border border-slate-100 shrink-0">
            {project.image_url ? (
              <img src={project.image_url} className="w-full h-full object-cover" alt="" />
            ) : (
              <div className="text-xl font-black text-blue-500 uppercase">{project.name?.[0]}</div>
            )}
          </div>
          <div className="min-w-0">
            <h3 className="text-xl font-black text-slate-900 group-hover:text-blue-600 transition truncate">{project.name}</h3>
            <p className="text-sm text-slate-500 font-medium mt-1">
              状态: <span className={clsx(
                "font-bold",
                project.status === 'profitable' ? "text-emerald-500" : project.status === 'started' ? "text-blue-500" : "text-amber-500"
              )}>
                {project.status === 'profitable' ? '已盈利' : project.status === 'started' ? '已启动' : '公示中'}
              </span>
            </p>
          </div>
        </div>

        {/* Favorite Button (Needs to stop propagation to prevent parent Link click) */}
        <button 
          onClick={(e) => { 
            e.preventDefault(); 
            e.stopPropagation(); 
            handleFavorite(project.id); 
          }}
          className={clsx(
            "p-3 rounded-xl transition-all duration-300 relative z-20",
            (type === 'favorited' || project.is_favorited) ? "bg-pink-500 text-white shadow-lg shadow-pink-100" : "bg-slate-50 text-slate-300 hover:text-pink-500 hover:bg-white border border-transparent hover:border-pink-100"
          )}
        >
          <Heart className={clsx("w-5 h-5", (type === 'favorited' || project.is_favorited) && "fill-current")} />
        </button>
      </Link>
      
      {/* Middle Description / Content Area (Optional, also clickable) */}
      <Link to={`/projects/${project.id}`} className="flex-1 mb-6 cursor-pointer z-10">
        <p className="text-sm text-slate-400 font-medium line-clamp-2 leading-relaxed">
          {project.description || "暂无项目详情介绍..."}
        </p>
      </Link>

      {/* Action Buttons Area */}
      <div className="relative z-20 flex flex-wrap gap-2 pt-6 border-t border-slate-50 mt-auto">
        {type === 'invitation' ? (
          <>
            <button 
              onClick={(e) => { e.preventDefault(); handleJoinProject(project.id); }}
              className="flex-1 bg-blue-600 text-white px-4 py-3 rounded-xl font-bold text-sm text-center hover:bg-blue-700 transition flex items-center justify-center space-x-2"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>接受邀请</span>
            </button>
          </>
        ) : type === 'applied' ? (
          <div className="w-full flex items-center justify-center space-x-2 text-amber-600 font-bold bg-amber-50 py-3 rounded-xl">
            <Clock className="w-4 h-4" />
            <span>审核中...</span>
          </div>
        ) : (
          <>
            <Link 
              to={`/projects/${project.id}/operation`}
              className="flex-1 bg-slate-900 text-white px-4 py-3 rounded-xl font-bold text-sm text-center hover:bg-slate-800 transition flex items-center justify-center space-x-2"
            >
              <Layout className="w-4 h-4" />
              <span>运营主页</span>
            </Link>
            
            {isOwner ? (
              <Link 
                to={`/projects/${project.id}/edit`}
                className="flex-1 bg-blue-50 text-blue-600 px-4 py-3 rounded-xl font-bold text-sm text-center hover:bg-blue-100 transition flex items-center justify-center space-x-2"
              >
                <Settings className="w-4 h-4" />
                <span>编辑</span>
              </Link>
            ) : (
              <button 
                onClick={(e) => { e.preventDefault(); handleExitProject(project.id); }}
                className="flex-1 bg-red-50 text-red-600 px-4 py-3 rounded-xl font-bold text-sm text-center hover:bg-red-100 transition flex items-center justify-center space-x-2"
              >
                <LogOut className="w-4 h-4" />
                <span>退出</span>
              </button>
            )}
          </>
        )}
      </div>
    </div>
  );

  const Section = ({ title, icon: Icon, color, data, type, emptyMsg, extra }) => (
    <section className="space-y-6">
      <div className="flex items-center justify-between px-4">
        <div className="flex items-center space-x-2">
          <div className={`w-2 h-8 rounded-full ${color}`}></div>
          <Icon className={`w-6 h-6 ${color.replace('bg-', 'text-')}`} />
          <h2 className="text-xl font-medium text-slate-900">{title}</h2>
          <span className={`${color.replace('bg-', 'bg-opacity-10 text-')} px-3 py-1 rounded-xl text-lg font-black`}>{data.length}</span>
        </div>
        {extra}
      </div>
      {data.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
          {data.map(p => <ProjectCard key={p.id} project={p} isOwner={p.owner_id === user.id} type={type} />)}
        </div>
      ) : (
        <div className="p-16 text-center bg-white rounded-[3rem] border-2 border-dashed border-slate-100">
          <p className="text-slate-400 font-bold">{emptyMsg}</p>
        </div>
      )}
    </section>
  );

  if (pageType === 'favorited') {
    return (
      <div className="max-w-6xl mx-auto py-8">
        <Section 
          title="收藏的项目" 
          icon={Heart} 
          color="bg-pink-500" 
          data={favorited} 
          type="favorited" 
          emptyMsg="暂无收藏的项目，去广场逛逛吧" 
        />
        {favorited.length > 0 && (
          <PaginationControls 
            currentPage={favPage} 
            totalItems={totalFavorited} 
            perPage={favPerPage} 
            onPerPageChange={setFavPerPage} 
            onPageChange={setFavPage} 
          />
        )}
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto py-8 space-y-12">
      <div className="space-y-12">
        <Section 
          title="我发起的" 
          icon={Rocket} 
          color="bg-blue-600" 
          data={leading} 
          type="leading" 
          emptyMsg="还没有发起过项目，迈出创业第一步吧！" 
          extra={
            <Link 
              to="/create-project"
              className="bg-blue-600 text-white px-8 py-3 rounded-2xl font-black hover:bg-blue-700 transition shadow-xl shadow-blue-100 flex items-center space-x-2"
            >
              <PlusCircle className="w-5 h-5" />
              <span>新项目</span>
            </Link>
          }
        />
        <Section title="我加入的" icon={Layout} color="bg-emerald-500" data={participating} type="participating" emptyMsg="还没有参与其他人的项目。" />
        <Section title="我申请的" icon={Clock} color="bg-amber-500" data={applied} type="applied" emptyMsg="暂无正在审核中的申请" />
        <Section title="邀请我的" icon={Bell} color="bg-purple-500" data={invitations} type="invitation" emptyMsg="暂无收到项目邀请" />
      </div>
    </div>
);
};

export default MyProjects;