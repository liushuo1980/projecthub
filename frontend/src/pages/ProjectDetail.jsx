import React, { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import axios from 'axios';
import { useAuth, getAssetUrl } from '../context/AuthContext';
import { 
  Users, Eye, TrendingUp, CreditCard, Calendar, 
  MessageSquare, ThumbsUp, ThumbsDown, UserPlus, 
  CheckCircle, Shield, AlertCircle, Trash2, XCircle,
  Edit3, HelpCircle, AlertTriangle, Key, Target, User, Layout, Rocket, Reply, Heart, Send
} from 'lucide-react';
import { showDialog } from '../components/CustomDialog';
import { clsx } from 'clsx';
import { formatDate } from '../utils/date';

const STATUS_MAP = {
  publicizing: { label: '公示中', color: 'bg-yellow-100 text-yellow-800' },
  started: { label: '已启动', color: 'bg-blue-100 text-blue-800' },
  profitable: { label: '已盈利', color: 'bg-green-100 text-green-800' },
};

const ProjectDetail = () => {
  const { id } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [project, setProject] = useState(null);
  const [loading, setLoading] = useState(true);
  const [comment, setComment] = useState('');
  const [isOwner, setIsOwner] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);

  const fetchProject = async () => {
    try {
      const { data } = await axios.get(`/api/projects/${id}`);
      setProject(data);
      setIsOwner(user && data.owner_id === user.id);
      setIsAdmin(user && (user.role === 'admin' || user.role === 'teacher'));
    } catch (err) {
      showDialog({ message: '无法获取项目信息', title: '错误' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchProject();
  }, [id, user]);

  const handleInteract = async (type, content = null) => {
    if (!user) return navigate('/login');
    
    if (type === 'comment' && (!content || content.trim().length < 2)) {
      return showDialog({ message: '评论内容太短了', title: '提示' });
    }

    try {
      await axios.post(`/api/projects/${id}/interact`, { type, content });
      fetchProject();
      if (type === 'comment') setComment('');
    } catch (err) {
      showDialog({ message: err.response?.data?.message || '操作失败' });
    }
  };

  const handleFavorite = async () => {
    if (!user) return navigate('/login');
    try {
      await axios.post(`/api/projects/${id}/favorite`);
      fetchProject();
    } catch (e) {}
  };

  const handleJoin = async () => {
    if (!user) return navigate('/login');
    try {
      const res = await axios.post(`/api/projects/${id}/join`);
      showDialog({ message: res.data.message, title: '提示' });
      fetchProject();
    } catch (err) {
      showDialog({ message: err.response?.data?.message || '申请失败' });
    }
  };

  const handleDeleteComment = async (interactionId) => {
    const confirmed = await showDialog({
      type: 'confirm',
      message: '确定要删除这条评论吗？',
      confirmText: '删除',
      cancelText: '取消'
    });
    if (!confirmed) return;

    try {
      await axios.delete(`/api/projects/interactions/${interactionId}`);
      fetchProject();
    } catch (err) {
      showDialog({ message: '删除失败' });
    }
  };

  const handleUpdateMember = async (memberId, status, amount_paid) => {
    try {
      await axios.put(`/api/projects/${id}/members/${memberId}`, { status, amount_paid });
      fetchProject();
    } catch (err) {
      showDialog({ message: '更新失败' });
    }
  };

  const handleRemoveMember = async (memberId) => {
    const confirmed = await showDialog({ 
      type: 'confirm', 
      message: '确定要执行此操作吗？',
      confirmText: '确定执行',
      cancelText: '取消'
    });
    if (!confirmed) return;

    try {
      await axios.delete(`/api/projects/${id}/members/${memberId}`);
      fetchProject();
    } catch (err) {
      showDialog({ message: '操作失败' });
    }
  };

  if (loading) return <div className="text-center py-20 text-slate-400 font-black tracking-widest animate-pulse">创南墙 LOADING...</div>;
  if (!project) return <div className="text-center py-20 text-slate-400">项目已消失在星辰大海</div>;

  const likes = project.interactions.filter(i => i.type === 'like').length;
  const dislikes = project.interactions.filter(i => i.type === 'dislike').length;
  const comments = project.interactions.filter(i => i.type === 'comment');
  
  const approvedMembers = project.members
    .filter(m => m.status === 'approved')
    .sort((a, b) => new Date(a.joined_at) - new Date(b.joined_at));

  const pendingMembers = project.members.filter(m => m.status === 'pending');
  const isMember = project.members.some(m => m.user_id === user?.id && m.status === 'approved');
  const isApplied = project.members.some(m => m.user_id === user?.id && m.status === 'pending');

  const UserAvatar = ({ member, size = "w-12 h-12", textSize = "text-sm" }) => {
    const avatarUrl = member.avatar_url;
    return avatarUrl ? (
      <img src={avatarUrl} title={member.real_name} className={clsx(size, "rounded-full object-cover border-2 border-white shadow-lg ring-2 ring-slate-100 transition group-hover:scale-110")} alt={member.real_name} />
    ) : (
      <div className={clsx(size, "rounded-full bg-blue-100 flex items-center justify-center text-blue-600 font-black border-2 border-white shadow-lg ring-2 ring-slate-100 transition group-hover:scale-110", textSize)} title={member.real_name}>
        {member.real_name?.[0] || '?'}
      </div>
    );
  };

  const MemberAvatar = ({ member }) => (
    <Link to={`/user/${member.user_id}`} className="flex flex-col items-center group relative">
      <div className="relative">
        <UserAvatar member={member} />
        {member.role === 'leader' && (
          <div className="absolute -top-1 -right-1 bg-yellow-400 text-white p-0.5 rounded-full shadow-sm z-10">
            <Shield className="w-3 h-3" />
          </div>
        )}
      </div>
      <div className="absolute bottom-full mb-2 left-1/2 -translate-x-1/2 px-2 py-1 bg-slate-800 text-white text-[10px] rounded opacity-0 group-hover:opacity-100 pointer-events-none transition whitespace-nowrap z-20">
        {member.real_name}
      </div>
      {(isOwner || isAdmin) && member.role !== 'leader' && (
        <button 
          onClick={(e) => { e.preventDefault(); handleRemoveMember(member.id); }}
          className="absolute -top-2 -left-2 bg-red-500 text-white rounded-full p-0.5 opacity-0 group-hover:opacity-100 transition shadow-sm z-10"
        >
          <XCircle className="w-3 h-3" />
        </button>
      )}
    </Link>
  );

  return (
    <div className="max-w-6xl mx-auto space-y-12 pb-20">
      <div className="bg-white rounded-[3rem] shadow-sm border border-slate-100 overflow-hidden">
        <div className="flex flex-col lg:flex-row">
          <div className="lg:w-1/2 aspect-square relative bg-slate-100 border-r border-slate-50">
            {project.image_url ? (
              <img src={getAssetUrl(project.image_url)} alt={project.name} className="w-full h-full object-cover" />
            ) : (
              <div className="w-full h-full flex items-center justify-center text-slate-300">
                <Rocket className="w-20 h-20" />
              </div>
            )}
            <div className="absolute top-8 left-8 flex items-center space-x-3">
              <span className={`px-5 py-2 rounded-full text-xs font-black shadow-xl backdrop-blur-md ${STATUS_MAP[project.status]?.color}`}>
                {STATUS_MAP[project.status]?.label}
              </span>
            </div>
          </div>

          <div className="lg:w-1/2 p-10 lg:p-14 flex flex-col justify-between">
            <div className="space-y-8">
              <div className="flex justify-end -mt-4 mb-2">
                <div className="flex space-x-2">
                  <button 
                    onClick={handleFavorite}
                    className={clsx(
                      "p-2.5 rounded-xl transition shadow-sm border",
                      project.is_favorited ? "bg-pink-500 text-white border-pink-500 shadow-pink-100" : "bg-white text-slate-400 hover:text-pink-500 border-slate-100"
                    )}
                  >
                    <Heart className={clsx("w-5 h-5", project.is_favorited && "fill-current")} />
                  </button>
                  {isMember && (
                    <Link to={`/projects/${id}/operation`} className="p-2.5 bg-slate-50 hover:bg-blue-50 rounded-xl transition text-slate-400 hover:text-blue-600 shadow-sm border border-transparent hover:border-blue-100" title="运营主页">
                      <Layout className="w-5 h-5" />
                    </Link>
                  )}
                  {(isOwner || isAdmin) && (
                    <Link to={`/projects/${id}/edit`} className="p-2.5 bg-slate-50 hover:bg-blue-50 rounded-xl transition text-slate-400 hover:text-blue-600 shadow-sm border border-transparent hover:border-blue-100" title="编辑项目">
                      <Edit3 className="w-5 h-5" />
                    </Link>
                  )}
                </div>
              </div>

              <div>
                <h1 className="text-3xl font-medium text-slate-900 tracking-tight leading-tight mb-6">{project.name}</h1>
                <p className="text-slate-500 text-lg leading-relaxed font-medium whitespace-pre-wrap">{project.description}</p>
              </div>

              <div className="grid grid-cols-3 gap-4 border-t border-slate-50">
                <div className="py-6 flex flex-col items-center justify-center space-y-2">
                  <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">参与门槛</p>
                  <p className="text-3xl font-black text-emerald-600 flex items-baseline">
                    <span className="text-sm mr-0.5">¥</span>
                    {project.min_entry_fee}
                  </p>
                </div>
                <div className="py-6 flex flex-col items-center justify-center space-y-2 border-x border-slate-50">
                  <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">招募进度</p>
                  <p className="text-3xl font-black text-blue-600 flex items-baseline">
                    {approvedMembers.length}
                    <span className="text-slate-300 mx-1 text-sm">/</span>
                    <span className="text-slate-400 text-sm font-medium">{project.max_members}</span>
                  </p>
                </div>
                <div className="py-6 flex flex-col items-center justify-center space-y-2">
                  <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">预期盈利</p>
                  <p className="text-3xl font-black text-purple-600 flex items-baseline">
                    <span className="text-sm mr-0.5">¥</span>
                    {project.expected_profit?.toLocaleString() || '0'}
                  </p>
                </div>
              </div>
            </div>

            <div className="pt-8 pb-2">
              <div className="flex items-center justify-between bg-slate-50 rounded-2xl p-4">
                <div className="flex items-center space-x-2">
                  <button onClick={() => handleInteract('like')} className="flex items-center space-x-2 px-4 py-2 rounded-xl hover:bg-white text-slate-500 hover:text-blue-600 transition font-bold cursor-pointer">
                    <ThumbsUp className="w-5 h-5" />
                    <span className="text-lg">{likes}</span>
                  </button>
                  <button onClick={() => handleInteract('dislike')} className="flex items-center space-x-2 px-4 py-2 rounded-xl hover:bg-white text-slate-500 hover:text-red-600 transition font-bold cursor-pointer">
                    <ThumbsDown className="w-5 h-5" />
                    <span className="text-lg">{dislikes}</span>
                  </button>
                </div>
                <div className="flex items-center space-x-2 text-slate-500">
                  <Eye className="w-5 h-5" />
                  <span className="font-bold">{project.views}</span>
                </div>
              </div>
              {!isMember && !isOwner && approvedMembers.length < project.max_members && (
                <button
                  disabled={isApplied}
                  onClick={async () => {
                    const confirmed = await showDialog({
                      type: 'confirm',
                      message: `确认申请加入该项目？\n需要缴纳参与金：¥${project.min_entry_fee}`,
                      confirmText: '申请加入',
                      cancelText: '取消'
                    });
                    if (confirmed) {
                      handleJoin();
                    }
                  }}
                  className={clsx(
                    "w-full py-6 rounded-[2rem] font-black transition shadow-2xl flex items-center justify-center space-x-3 text-xl",
                    isApplied ? "bg-slate-100 text-slate-400 cursor-not-allowed" : "bg-blue-600 text-white hover:bg-blue-700 shadow-blue-100 cursor-pointer"
                  )}
                >
                  <UserPlus className="w-7 h-7" />
                  <span>{isApplied ? '正在申请中...' : '我要加入'}</span>
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Analysis Section */}
      <div className="space-y-12">
        <div className="relative grid grid-cols-1 md:grid-cols-2 gap-12 bg-white p-12 rounded-[3.5rem] shadow-sm border border-slate-100">
          <div className="space-y-6">
            <h3 className="text-2xl font-black text-slate-900 flex items-center">
              <HelpCircle className="w-8 h-8 mr-4 text-blue-500" />
              可行性分析
            </h3>
            <div className="text-slate-600 leading-relaxed whitespace-pre-wrap font-medium pl-12 text-lg">
              {project.feasibility_analysis || '负责人尚未填写。'}
            </div>
          </div>
          <div className="hidden md:flex absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-16 h-16 bg-slate-900 text-white rounded-full items-center justify-center font-black text-2xl border-8 border-slate-50 shadow-xl z-10 italic">
            VS
          </div>
          <div className="space-y-6 md:pl-6 border-t md:border-t-0 md:border-l border-slate-50 pt-8 md:pt-0">
            <h3 className="text-2xl font-black text-slate-900 flex items-center">
              <AlertTriangle className="w-8 h-8 mr-4 text-orange-500" />
              困难与风险
            </h3>
            <div className="text-slate-600 leading-relaxed whitespace-pre-wrap font-medium pl-12 text-lg">
              {project.risks || '暂未识别到风险。'}
            </div>
          </div>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-12">
          <div className="bg-white p-12 rounded-[3.5rem] shadow-sm border border-slate-100 space-y-6">
            <h3 className="text-2xl font-black text-slate-900 flex items-center">
              <TrendingUp className="w-8 h-8 mr-4 text-emerald-500" />
              盈利模式
            </h3>
            <div className="text-slate-600 leading-relaxed whitespace-pre-wrap font-medium pl-12 text-lg">
              {project.monetization || '尚未定义。'}
            </div>
          </div>
          <div className="bg-white p-12 rounded-[3.5rem] shadow-sm border border-slate-100 space-y-6">
            <h3 className="text-2xl font-black text-slate-900 flex items-center">
              <Key className="w-8 h-8 mr-4 text-purple-500" />
              成败关键点
            </h3>
            <div className="text-slate-600 leading-relaxed whitespace-pre-wrap font-medium pl-12 text-lg">
              {project.key_success_factors || '尚未定义核心指标。'}
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-12 items-start">
        {/* Interactions */}
        <div className="lg:col-span-2 bg-white p-12 rounded-[3.5rem] shadow-sm border border-slate-100 space-y-10">
          <h2 className="text-xl font-medium text-slate-900 flex items-center">
            <MessageSquare className="w-8 h-8 mr-4 text-slate-400" />
            互动交流
          </h2>
          <div className="space-y-10">
            {user && (
              <div className="space-y-4">
                <textarea 
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  placeholder="对项目有什么建议？（不少于2个字）"
                  className="w-full p-6 bg-slate-50 border-none rounded-3xl focus:ring-2 focus:ring-blue-500 transition resize-none font-medium text-lg"
                  rows="4"
                ></textarea>
                <div className="flex justify-end">
                  <button 
                    onClick={() => handleInteract('comment', comment)}
                    disabled={!comment.trim() || comment.trim().length < 2}
                    className="bg-slate-900 text-white p-4 rounded-2xl font-black hover:bg-slate-800 transition disabled:opacity-50 shadow-lg shadow-slate-100 flex items-center justify-center"
                    title="发表评价"
                  >
                    <Send className="w-6 h-6" />
                  </button>
                </div>
              </div>
            )}
            <div className="space-y-8">
              {comments.map((c) => (
                <div key={c.id} className="p-8 bg-slate-50/50 rounded-[2rem] border border-slate-100 group">
                  <div className="flex justify-between items-center mb-4">
                    <div className="flex items-center space-x-3">
                      <UserAvatar member={c} size="w-8 h-8" textSize="text-[10px]" />
                      <span className="font-black text-slate-900 text-lg">{c.real_name}</span>
                      <span className="text-xs font-bold text-slate-400">{formatDate(c.created_at)}</span>
                    </div>
                    {user && (
                      <button 
                        onClick={() => setComment(`@${c.real_name} ` + comment)}
                        className="p-2 text-slate-300 hover:text-blue-500 transition opacity-0 group-hover:opacity-100"
                        title="回复"
                      >
                        <Reply className="w-5 h-5" />
                      </button>
                    )}
                    {(isAdmin || isOwner || (user && user.id === c.user_id)) && (
                      <button 
                        onClick={() => handleDeleteComment(c.id)}
                        className="p-2 text-slate-300 hover:text-red-500 transition opacity-0 group-hover:opacity-100"
                        title="删除评论"
                      >
                        <Trash2 className="w-5 h-5" />
                      </button>
                    )}
                  </div>
                  <p className="text-slate-600 leading-relaxed font-medium text-lg">{c.content}</p>
                </div>
              ))}
              {comments.length === 0 && <p className="text-center text-slate-400 font-medium py-10">暂无互动，期待你的见解</p>}
            </div>
          </div>
        </div>

        {/* Sidebar */}
        <div className="space-y-10">
          <div className="bg-white p-10 rounded-[3rem] shadow-sm border border-slate-100">
            <h2 className="text-lg font-medium text-slate-900 mb-8 flex items-center justify-between">
              <span>成员</span>
              <span className="text-xs bg-blue-50 text-blue-600 px-4 py-1.5 rounded-full font-black uppercase">{approvedMembers.length} 人</span>
            </h2>
            <div className="space-y-10">
              <div>
                <p className="text-[10px] font-black text-slate-300 uppercase tracking-widest mb-6">正式合伙人 (加入顺序)</p>
                <div className="grid grid-cols-4 gap-6">
                  {approvedMembers.map(m => (
                    <MemberAvatar key={m.id} member={m} />
                  ))}
                </div>
              </div>
              {(isOwner || isAdmin) && pendingMembers.length > 0 && (
                <div className="pt-8 border-t border-slate-50">
                  <p className="text-[10px] font-black text-orange-400 uppercase tracking-widest mb-6">待审核申请</p>
                  <div className="space-y-4">
                    {pendingMembers.map(m => (
                      <div key={m.id} className="flex flex-col p-6 bg-amber-50/50 rounded-[2rem] border border-amber-100 space-y-4">
                        <div className="flex items-center space-x-3">
                          <UserAvatar member={m} size="w-10 h-10" textSize="text-xs" />
                          <div className="flex-1 min-w-0">
                            <span className="text-sm font-black text-slate-700 block truncate">{m.real_name}</span>
                            <span className="text-[10px] text-slate-400 block truncate">{m.username}</span>
                          </div>
                        </div>
                        {m.bio && <p className="text-[10px] text-amber-700 italic bg-white/50 p-2 rounded-lg line-clamp-2">简介: {m.bio}</p>}
                        <div className="flex space-x-2">
                          <button 
                            onClick={async () => {
                              const amtStr = await showDialog({
                                type: 'prompt',
                                message: '确认已收到的参与金:',
                                defaultValue: project.min_entry_fee.toString()
                              });
                              if (amtStr !== null) handleUpdateMember(m.id, 'approved', parseFloat(amtStr));
                            }}
                            className="flex-1 bg-emerald-500 text-white p-2 rounded-xl hover:bg-emerald-600 transition flex items-center justify-center"
                          >
                            <CheckCircle className="w-4 h-4" />
                          </button>
                          <button onClick={() => handleRemoveMember(m.id)} className="flex-1 bg-red-100 text-red-500 p-2 rounded-xl hover:bg-red-200 transition flex items-center justify-center">
                            <XCircle className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ProjectDetail;