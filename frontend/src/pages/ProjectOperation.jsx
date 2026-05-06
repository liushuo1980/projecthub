import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useParams, useNavigate, useSearchParams } from 'react-router-dom';
import axios from 'axios';
import { useAuth } from '../context/AuthContext';
import { 
  BarChart3, Users, DollarSign, Lightbulb, 
  Flag, QrCode, Save, Plus, Trash2, ArrowLeft,
  Calendar, Info, CheckCircle2, XCircle, Shield, Clock, User, Camera, Loader2, Search, Send, Star, History
} from 'lucide-react';
import { clsx } from 'clsx';
import { showDialog } from '../components/CustomDialog';
import { formatDate } from '../utils/date';

const ProjectOperation = () => {
  const { id: projectId } = useParams();
  const [searchParams] = useSearchParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [project, setProject] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState(searchParams.get('tab') || 'overview');
  const [myMembership, setMyMembership] = useState(null);
  
  const [finances, setFinances] = useState([]);
  const [experiences, setExperiences] = useState([]);
  const [milestones, setMilestones] = useState([]);
  const [positions, setPositions] = useState([]);
  const [workLogs, setWorkLogs] = useState([]);
  const [activityLogs, setActivityLogs] = useState([]);
  
  const [wechatQrUrl, setWechatQrUrl] = useState('');
  const [uploadingQr, setUploadingQr] = useState(false);
  const qrInputRef = useRef(null);

  const [inviteQuery, setInviteQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [searching, setSearching] = useState(false);
  const [evaluationModal, setEvaluationModal] = useState({ open: false, member: null, stars: 5, comment: '表现优秀！' });
  const [investmentModal, setInvestmentModal] = useState({ open: false, member: null, amount: 0 });
  const [dividendModal, setDividendModal] = useState({ open: false, member: null, amount: 0 });

  const today = new Date().toISOString().split('T')[0];

  const handleInvestment = async () => {
    if (!investmentModal.member || investmentModal.amount <= 0) return;
    try {
      await axios.post(`/api/projects/${projectId}/investment`, {
        userId: investmentModal.member.user_id,
        amount: investmentModal.amount
      });
      showDialog({ message: '投资记录已更新' });
      fetchData();
      setInvestmentModal({ open: false, member: null, amount: 0 });
    } catch (e) {
      showDialog({ message: '操作失败' });
    }
  };

  const handleDividend = async () => {
    if (!dividendModal.member || dividendModal.amount <= 0) return;
    try {
      await axios.post(`/api/projects/${projectId}/dividend`, {
        userId: dividendModal.member.user_id,
        amount: dividendModal.amount
      });
      showDialog({ message: '分红记录已更新' });
      fetchData();
      setDividendModal({ open: false, member: null, amount: 0 });
    } catch (e) {
      showDialog({ message: '操作失败' });
    }
  };

  const fetchData = useCallback(async () => {
    try {
      const [projRes, opsRes, logsRes] = await Promise.all([
        axios.get(`/api/projects/${projectId}`),
        axios.get(`/api/projects/${projectId}/operations`),
        axios.get(`/api/projects/${projectId}/activity-logs`)
      ]);
      
      setProject(projRes.data);
      setWechatQrUrl(projRes.data.wechat_qr_url || '');
      setActivityLogs(logsRes.data);
      
      const membership = projRes.data.members.find(m => m.user_id === user?.id);
      setMyMembership(membership);

      const { finances, experiences, milestones, positions, work_logs } = opsRes.data;
      setFinances(finances);
      setExperiences(experiences);
      setMilestones(milestones);
      setPositions(positions);
      setWorkLogs(work_logs);
    } catch (err) {
      console.error('Data loading failed:', err);
    } finally {
      setLoading(false);
    }
  }, [projectId, user?.id]);

  useEffect(() => {
    if (user) fetchData();
  }, [fetchData, user]);

  const handleEvaluate = async () => {
    if (!evaluationModal.member) return;
    try {
      await axios.post(`/api/projects/${projectId}/evaluate/${evaluationModal.member.user_id}`, { 
        stars: evaluationModal.stars, 
        comment: evaluationModal.comment 
      });
      showDialog({ message: '评价提交成功' });
      fetchData();
      setEvaluationModal({ open: false, member: null, stars: 5, comment: '' });
    } catch (e) {
      showDialog({ message: '评价失败' });
    }
  };

  const handleQrUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const formData = new FormData();
    formData.append('image', file);
    formData.append('type', 'wechat_qr');
    setUploadingQr(true);
    try {
      await axios.patch(`/api/projects/${projectId}`, formData);
      fetchData();
      showDialog({ message: '二维码上传成功' });
    } catch (err) {
      showDialog({ message: '上传失败' });
    } finally {
      setUploadingQr(false);
    }
  };

  if (!user) return <div className="p-20 text-center">请先登录</div>;
  if (loading) return <div className="p-20 text-center text-slate-400 font-black tracking-widest animate-pulse">创南墙 LOADING...</div>;
  if (!project) return <div className="p-20 text-center text-slate-400">无法加载项目数据</div>;

  const isOwner = project.owner_id === user.id || user.role === 'admin';
  const myPermissions = myMembership ? JSON.parse(myMembership.permissions || '[]') : [];

  const hasPerm = (perm) => {
    if (isOwner) return true;
    if (perm === 'work_logs' && myMembership?.status === 'approved') return true;
    return myPermissions.includes(perm);
  };

  const handleAdd = async (table, data) => {
    try {
      await axios.post(`/api/projects/${projectId}/operations/${table}`, data);
      fetchData();
    } catch (err) {
      showDialog({ message: '添加失败: ' + (err.response?.data?.message || err.message) });
    }
  };

  const handleUpdate = async (table, id, data) => {
    try {
      await axios.put(`/api/projects/${projectId}/operations/${table}/${id}`, data);
      fetchData();
    } catch (err) {
      console.error(err);
    }
  };

  const handleDelete = async (table, id) => {
    const confirmed = await showDialog({ type: 'confirm', message: '确定要删除吗？' });
    if (!confirmed) return;
    try {
      await axios.delete(`/api/projects/${projectId}/operations/${table}/${id}`);
      fetchData();
    } catch (err) {
      showDialog({ message: '删除失败' });
    }
  };

  const handleUpdateMember = async (memberId, data) => {
    try {
      await axios.put(`/api/projects/${projectId}/members/${memberId}`, data);
      fetchData();
    } catch (err) {
      showDialog({ message: '更新成员失败' });
    }
  };

  const handleInvite = async (userId) => {
    try {
      await axios.post(`/api/projects/${projectId}/invite`, { userId });
      showDialog({ message: '邀请已发送' });
      fetchData();
      setInviteQuery('');
      setSearchResults([]);
    } catch (err) {
      showDialog({ message: err.response?.data?.message || '邀请失败' });
    }
  };

  const searchUsers = async () => {
    if (!inviteQuery.trim()) {
      setSearchResults([]);
      return;
    }
    setSearching(true);
    try {
      const { data } = await axios.get(`/api/users/search?query=${encodeURIComponent(inviteQuery)}`);
      setSearchResults(data || []);
    } catch (err) {
      console.error('Search failed:', err);
      showDialog({ message: '搜索失败' });
    } finally {
      setSearching(false);
    }
  };

  const InvestmentModal = () => {
    if (!investmentModal.open) return null;
    return (
      <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-md animate-in fade-in">
        <div className="bg-white w-full max-w-md rounded-[3rem] shadow-2xl overflow-hidden animate-in zoom-in-95">
          <div className="p-10 space-y-8">
            <h3 className="text-2xl font-black text-slate-900">记录成员投资</h3>
            
            <div className="space-y-4">
              <label className="text-xs font-black text-slate-400 uppercase tracking-widest ml-1">选择成员</label>
              <select 
                className="w-full px-6 py-4 bg-slate-50 border-none rounded-2xl focus:ring-2 focus:ring-blue-500 outline-none transition font-bold"
                value={investmentModal.member?.user_id || ''}
                onChange={(e) => {
                  const member = project.members.find(m => m.user_id === parseInt(e.target.value));
                  setInvestmentModal({ ...investmentModal, member });
                }}
              >
                <option value="">请选择成员...</option>
                {project.members.filter(m => m.status === 'approved').map(m => (
                  <option key={m.user_id} value={m.user_id}>{m.real_name} (投入金: {m.amount_paid})</option>
                ))}
              </select>
            </div>

            <div className="space-y-4">
              <label className="text-xs font-black text-slate-400 uppercase tracking-widest ml-1">追加投资金额 (元)</label>
              <input 
                type="number"
                className="w-full px-6 py-4 bg-slate-50 border-none rounded-2xl focus:ring-2 focus:ring-blue-500 outline-none transition font-bold"
                placeholder="请输入金额"
                value={investmentModal.amount}
                onChange={(e) => setInvestmentModal({ ...investmentModal, amount: parseFloat(e.target.value) })}
              />
            </div>

            <div className="flex space-x-3">
              <button 
                onClick={() => setInvestmentModal({ open: false, member: null, amount: 0 })}
                className="flex-1 py-4 bg-slate-100 text-slate-600 rounded-2xl font-black hover:bg-slate-200 transition"
              >
                取消
              </button>
              <button 
                onClick={handleInvestment}
                disabled={!investmentModal.member || investmentModal.amount <= 0}
                className="flex-1 py-4 bg-slate-900 text-white rounded-2xl font-black hover:bg-slate-800 transition shadow-xl disabled:opacity-50"
              >
                确认投资
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  };

  const DividendModal = () => {
    if (!dividendModal.open) return null;
    return (
      <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-md animate-in fade-in">
        <div className="bg-white w-full max-w-md rounded-[3rem] shadow-2xl overflow-hidden animate-in zoom-in-95">
          <div className="p-10 space-y-8">
            <h3 className="text-2xl font-medium text-slate-900">记录成员分红</h3>
            
            <div className="space-y-4">
              <label className="text-xs font-black text-slate-400 uppercase tracking-widest ml-1">选择成员</label>
              <select 
                className="w-full px-6 py-4 bg-slate-50 border-none rounded-2xl focus:ring-2 focus:ring-blue-500 outline-none transition font-bold"
                value={dividendModal.member?.user_id || ''}
                onChange={(e) => {
                  const member = project.members.find(m => m.user_id === parseInt(e.target.value));
                  setDividendModal({ ...dividendModal, member });
                }}
              >
                <option value="">请选择成员...</option>
                {project.members.filter(m => m.status === 'approved').map(m => (
                  <option key={m.user_id} value={m.user_id}>{m.real_name}</option>
                ))}
              </select>
            </div>

            <div className="space-y-4">
              <label className="text-xs font-black text-slate-400 uppercase tracking-widest ml-1">分红金额 (元)</label>
              <input 
                type="number"
                className="w-full px-6 py-4 bg-slate-50 border-none rounded-2xl focus:ring-2 focus:ring-blue-500 outline-none transition font-bold"
                placeholder="请输入金额"
                value={dividendModal.amount}
                onChange={(e) => setDividendModal({ ...dividendModal, amount: parseFloat(e.target.value) })}
              />
            </div>

            <div className="flex space-x-3">
              <button 
                onClick={() => setDividendModal({ open: false, member: null, amount: 0 })}
                className="flex-1 py-4 bg-slate-100 text-slate-600 rounded-2xl font-black hover:bg-slate-200 transition"
              >
                取消
              </button>
              <button 
                onClick={handleDividend}
                disabled={!dividendModal.member || dividendModal.amount <= 0}
                className="flex-1 py-4 bg-red-500 text-white rounded-2xl font-black hover:bg-red-600 transition shadow-xl disabled:opacity-50"
              >
                确认分红
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  };

  const EvaluationModal = () => {
    if (!evaluationModal.open) return null;
    return (
      <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-md animate-in fade-in">
        <div className="bg-white w-full max-w-lg rounded-[3rem] shadow-2xl overflow-hidden animate-in zoom-in-95">
          <div className="p-10 space-y-8">
            <div className="flex justify-between items-start">
              <div className="flex items-center space-x-4">
                <UserAvatar user={evaluationModal.member} size="w-16 h-16" textSize="text-2xl" />
                <div>
                  <h3 className="text-2xl font-black text-slate-900">评价成员</h3>
                  <p className="text-slate-500 font-bold">{evaluationModal.member.real_name}</p>
                </div>
              </div>
              <button onClick={() => setEvaluationModal({ ...evaluationModal, open: false })} className="p-2 text-slate-300 hover:text-slate-500 transition">
                <XCircle className="w-8 h-8" />
              </button>
            </div>

            <div className="space-y-4">
              <label className="text-xs font-black text-slate-400 uppercase tracking-widest ml-1">星级评价</label>
              <div className="flex space-x-3">
                {[1, 2, 3, 4, 5].map(s => (
                  <button 
                    key={s} 
                    onClick={() => setEvaluationModal({ ...evaluationModal, stars: s })}
                    className={clsx(
                      "p-3 rounded-2xl transition",
                      evaluationModal.stars >= s ? "bg-amber-100 text-amber-500" : "bg-slate-50 text-slate-300"
                    )}
                  >
                    <Star className={clsx("w-8 h-8", evaluationModal.stars >= s && "fill-current")} />
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-4">
              <label className="text-xs font-black text-slate-400 uppercase tracking-widest ml-1">主观评价</label>
              <textarea 
                className="w-full p-6 bg-slate-50 border-none rounded-[2rem] focus:ring-2 focus:ring-blue-500 transition resize-none font-medium h-32"
                placeholder="写几句评价的话..."
                value={evaluationModal.comment}
                onChange={(e) => setEvaluationModal({ ...evaluationModal, comment: e.target.value })}
              />
            </div>

            <button 
              onClick={handleEvaluate}
              className="w-full py-5 bg-slate-900 text-white rounded-[2rem] font-black text-lg hover:bg-slate-800 transition shadow-xl"
            >
              提交评价
            </button>
          </div>
        </div>
      </div>
    );
  };

  const AuditInfo = ({ item }) => (
    <div className="flex items-center space-x-4 text-[10px] text-slate-400 mt-2">
      <span className="flex items-center"><User className="w-3 h-3 mr-1" />创建: {item.creator || '未知'} ({formatDate(item.created_at)})</span>
      {item.updater && item.updated_at !== item.created_at && (
        <span className="flex items-center"><Clock className="w-3 h-3 mr-1" />最后编辑: {item.updater} ({formatDate(item.updated_at)})</span>
      )}
    </div>
  );

  const UserAvatar = ({ user, size = "w-10 h-10", textSize = "text-sm" }) => {
    const avatarUrl = user.avatar_url;
    return avatarUrl ? (
      <img src={avatarUrl} className={clsx(size, "rounded-full object-cover border-2 border-white shadow-sm")} alt="" />
    ) : (
      <div className={clsx(size, "rounded-full bg-blue-100 flex items-center justify-center text-blue-600 font-black border-2 border-white shadow-sm", textSize)}>
        {user.real_name?.[0] || user.username?.[0] || '?'}
      </div>
    );
  };

  return (
    <div className="max-w-7xl mx-auto py-8 px-4 space-y-8">
      <EvaluationModal />
      <InvestmentModal />
      <DividendModal />
      <div className="flex items-center justify-between">
        <div className="flex items-center space-x-4">
          <div>
            <h1 className="text-2xl font-black text-slate-900">{project.name}</h1>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-8">
        <div className="lg:col-span-1 space-y-2">
          {[
            { id: 'overview', label: '项目微信', icon: QrCode },
            { id: 'members', label: '成员管理', icon: Shield, ownerOnly: true },
            { id: 'logs', label: '人员日志', icon: History, ownerOnly: true },
            { id: 'positions', label: '团队分工', icon: Users, perm: 'positions' },
            { id: 'finances', label: '收支明细', icon: DollarSign, perm: 'finances' },
            { id: 'experiences', label: '重要经验', icon: Lightbulb, perm: 'experiences' },
            { id: 'milestones', label: '重大节点', icon: Flag, perm: 'milestones' },
            { id: 'work_logs', label: '工作记录', icon: Save, perm: 'work_logs' },
          ].map(tab => {
            if (tab.ownerOnly && !isOwner) return null;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={clsx(
                  "w-full flex items-center justify-between px-4 py-3 rounded-2xl font-bold transition",
                  activeTab === tab.id ? "bg-blue-600 text-white shadow-lg shadow-blue-100" : "text-slate-500 hover:bg-white"
                )}
              >
                <div className="flex items-center space-x-3">
                  <tab.icon className="w-5 h-5" />
                  <span>{tab.label}</span>
                </div>
              </button>
            );
          })}
        </div>

        <div className="lg:col-span-4 bg-white rounded-[2.5rem] border border-slate-100 p-10 shadow-sm min-h-[600px]">
          
          {activeTab === 'overview' && (
            <div className="flex flex-col items-center justify-center space-y-8 py-12 animate-in fade-in">
              <div className="text-center space-y-2">
                <h3 className="text-2xl font-black text-slate-900">项目微信交流群</h3>
                <p className="text-slate-500 font-medium">点击图片上传或更换二维码</p>
              </div>
              
              <div 
                onClick={() => isOwner && qrInputRef.current?.click()}
                className={clsx(
                  "relative group w-64 h-64 rounded-[3rem] border-4 border-white shadow-2xl overflow-hidden bg-slate-50 flex items-center justify-center",
                  isOwner && "cursor-pointer"
                )}
              >
                {wechatQrUrl ? (
                  <img src={wechatQrUrl} className="w-full h-full object-cover" alt="QR" />
                ) : (
                  <div className="flex flex-col items-center text-slate-300">
                    <QrCode className="w-16 h-16 mb-2" />
                    <span className="text-xs font-bold uppercase tracking-widest">未上传</span>
                  </div>
                )}
                {isOwner && (
                  <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition flex items-center justify-center backdrop-blur-sm">
                    {uploadingQr ? <Loader2 className="w-10 h-10 text-white animate-spin" /> : <Camera className="w-10 h-10 text-white" />}
                  </div>
                )}
              </div>
              <input type="file" ref={qrInputRef} className="hidden" accept="image/*" onChange={handleQrUpload} />
            </div>
          )}

          {activeTab === 'members' && isOwner && (
            <div className="space-y-10 animate-in fade-in">
              <div className="bg-slate-900 p-8 rounded-[2.5rem] space-y-6">
                <h3 className="text-xl font-black text-white flex items-center">
                  <Send className="w-5 h-5 mr-3 text-blue-400" />
                  邀请新成员
                </h3>
                <div className="flex space-x-3">
                  <div className="relative flex-1">
                    <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-500" />
                    <input 
                      className="w-full pl-12 pr-4 py-4 bg-slate-800 border-none rounded-2xl text-white placeholder:text-slate-500 focus:ring-2 focus:ring-blue-500" 
                      placeholder="输入用户名或电子邮箱..."
                      value={inviteQuery}
                      onChange={(e) => setInviteQuery(e.target.value)}
                      onKeyDown={(e) => e.key === 'Enter' && searchUsers()}
                    />
                  </div>
                  <button onClick={searchUsers} className="bg-blue-600 text-white px-8 py-4 rounded-2xl font-black hover:bg-blue-700 transition">
                    搜索
                  </button>
                </div>
                {searchResults.length > 0 && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-4 animate-in slide-in-from-top-4">
                    {searchResults.map(u => (
                      <div key={u.id} className="flex items-center justify-between p-4 bg-slate-800/50 rounded-2xl border border-slate-700">
                        <div className="flex items-center space-x-3">
                          <UserAvatar user={u} />
                          <div>
                            <p className="text-white font-bold">{u.real_name}</p>
                            <p className="text-xs text-slate-400">{u.username}</p>
                          </div>
                        </div>
                        <button onClick={() => handleInvite(u.id)} className="p-2 bg-blue-600 text-white rounded-xl hover:bg-blue-700 transition">
                          <Plus className="w-5 h-5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="space-y-6">
                <h3 className="text-xl font-black text-slate-900 flex items-center">
                  <Clock className="w-5 h-5 mr-2 text-amber-500" />
                  待审核申请
                </h3>
                <div className="grid grid-cols-1 gap-4">
                  {project.members.filter(m => m.status === 'pending').map(m => (
                    <div key={m.id} className="flex items-center justify-between p-6 bg-amber-50 rounded-[2rem] border border-amber-100 group">
                      <div className="flex items-center space-x-4">
                        <UserAvatar user={m} size="w-14 h-14" textSize="text-xl" />
                        <div>
                          <p className="font-black text-slate-900 text-lg">{m.real_name}</p>
                          <p className="text-xs text-slate-500">{m.username} · {m.email || '无邮箱'}</p>
                          {m.bio && <p className="text-xs text-amber-700 mt-1 italic line-clamp-1 max-w-md">简介: {m.bio}</p>}
                        </div>
                      </div>
                      <div className="flex space-x-2">
                        <button onClick={() => handleUpdateMember(m.id, { status: 'approved' })} className="bg-green-600 text-white px-6 py-3 rounded-xl font-black text-sm hover:bg-green-700 transition">批准</button>
                        <button onClick={() => handleUpdateMember(m.id, { status: 'rejected' })} className="bg-white text-red-500 px-6 py-3 rounded-xl font-black text-sm border border-red-100 hover:bg-red-50 transition">拒绝</button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="space-y-6">
                <h3 className="text-xl font-black text-slate-900 flex items-center">
                  <Shield className="w-5 h-5 mr-2 text-blue-600" />
                  成员管理与评价
                </h3>
                <div className="space-y-4">
                  {project.members.filter(m => m.status === 'approved' || m.status === 'invited').map(m => {
                    const isMLeader = m.role === 'leader' || m.user_id === project.owner_id;
                    const perms = JSON.parse(m.permissions || '[]');
                    const togglePerm = (p) => {
                      let newPerms = perms.includes(p) ? perms.filter(x => x !== p) : [...perms, p];
                      handleUpdateMember(m.id, { permissions: newPerms });
                    };

                    return (
                      <div key={m.id} className="p-8 bg-slate-50 rounded-[2.5rem] space-y-6 border border-transparent hover:border-slate-200 transition">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center space-x-4">
                            <UserAvatar user={m} size="w-14 h-14" textSize="text-xl" />
                            <div>
                              <p className="font-black text-slate-900 text-lg flex items-center">
                                {m.real_name}
                                {isMLeader && <span className="ml-3 px-3 py-1 bg-blue-600 text-white text-[10px] rounded-full uppercase tracking-widest">负责人</span>}
                                {m.status === 'invited' && <span className="ml-3 px-3 py-1 bg-purple-100 text-purple-600 text-[10px] rounded-full uppercase tracking-widest font-black">已邀请</span>}
                              </p>
                              <div className="flex items-center space-x-2 mt-1">
                                <button 
                                  onClick={() => {
                                    if (!isOwner) return;
                                    showDialog({ type: 'prompt', message: '修改投入金额:', defaultValue: m.amount_paid.toString() })
                                      .then(val => {
                                        if (val !== null) handleUpdateMember(m.id, { amount_paid: parseFloat(val) });
                                      });
                                  }}
                                  className={clsx("text-xs font-bold", isOwner ? "text-blue-600 hover:underline" : "text-slate-500")}
                                >
                                  投入金: ¥{m.amount_paid}
                                </button>
                                {m.evaluation_stars && (
                                  <div className="flex items-center text-amber-500 border-l border-slate-200 pl-2">
                                    <Star className="w-3 h-3 fill-current mr-1" />
                                    <span className="text-xs font-black">{m.evaluation_stars}</span>
                                  </div>
                                )}
                              </div>
                            </div>
                          </div>
                          <div className="flex items-center space-x-2">
                            {!isMLeader && m.status === 'approved' && (
                              <button onClick={() => setEvaluationModal({ open: true, member: m, stars: 5, comment: '表现优秀！' })} className="flex items-center space-x-1 px-4 py-2 bg-amber-100 text-amber-700 rounded-xl text-xs font-black hover:bg-amber-200 transition">
                                <Star className="w-4 h-4" />
                                <span>评价</span>
                              </button>
                            )}
                            {!isMLeader && (
                              <button onClick={async () => {
                                const confirmed = await showDialog({ type: 'confirm', message: '将该成员移出项目？' });
                                if (confirmed) axios.delete(`/api/projects/${projectId}/members/${m.id}`).then(() => fetchData());
                              }} className="p-3 text-slate-300 hover:text-red-500 transition">
                                <Trash2 className="w-6 h-6" />
                              </button>
                            )}
                          </div>
                        </div>
                        
                        {!isMLeader && m.status === 'approved' && (
                          <div className="space-y-3">
                            <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">功能操作权限</p>
                            <div className="flex flex-wrap gap-2">
                              {[
                                { id: 'finances', label: '收支明细' },
                                { id: 'experiences', label: '重要经验' },
                                { id: 'milestones', label: '重大节点' },
                                { id: 'positions', label: '岗位管理' },
                              ].map(p => (
                                <button
                                  key={p.id}
                                  onClick={() => togglePerm(p.id)}
                                  className={clsx(
                                    "px-5 py-2.5 rounded-2xl text-xs font-black transition flex items-center space-x-2 border shadow-sm",
                                    perms.includes(p.id) ? "bg-blue-600 text-white border-blue-600 shadow-blue-100" : "bg-white text-slate-500 border-slate-200 hover:border-blue-400"
                                  )}
                                >
                                  {perms.includes(p.id) ? <CheckCircle2 className="w-4 h-4" /> : <div className="w-4 h-4 rounded-full border-2 border-slate-300" />}
                                  <span>{p.label}</span>
                                </button>
                              ))}
                            </div>
                          </div>
                        )}
                        {m.evaluation_comment && (
                          <div className="bg-amber-50/50 p-4 rounded-2xl border border-amber-100">
                            <p className="text-xs text-amber-800 font-medium leading-relaxed italic">“ {m.evaluation_comment} ”</p>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {activeTab === 'logs' && isOwner && (
            <div className="space-y-8 animate-in fade-in">
              <h3 className="text-2xl font-black text-slate-900 flex items-center">
                <History className="w-6 h-6 mr-2 text-blue-600" />
                人员变化日志
              </h3>
              <div className="space-y-4">
                {activityLogs.length > 0 ? activityLogs.map(log => (
                  <div key={log.id} className="p-6 bg-slate-50 rounded-[2rem] border border-slate-100 flex items-center justify-between">
                    <div className="flex items-center space-x-4">
                      <UserAvatar user={log} size="w-10 h-10" />
                      <div>
                        <p className="font-bold text-slate-900">
                          {log.real_name} 
                          <span className={clsx(
                            "ml-3 px-3 py-1 rounded-full text-[10px] uppercase font-black tracking-widest",
                            log.action === 'join' ? "bg-green-100 text-green-600" : "bg-red-100 text-red-600"
                          )}>
                            {log.action === 'join' ? '加入' : '退出/移除'}
                          </span>
                        </p>
                        <p className="text-xs text-slate-500 mt-1">{log.details}</p>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">
                        {formatDate(log.created_at)}
                      </p>
                    </div>
                  </div>
                )) : (
                  <div className="p-20 text-center bg-slate-50 rounded-[3rem] text-slate-400 font-bold">
                    暂无人员变动记录
                  </div>
                )}
              </div>
            </div>
          )}

          {activeTab === 'positions' && (
            <div className="space-y-8 animate-in fade-in">
              <div className="flex justify-between items-center">
                <h3 className="text-2xl font-black text-slate-900">团队岗位分工</h3>
                {hasPerm('positions') && (
                  <button onClick={() => handleAdd('project_positions', { role: '新岗位', task: '', user_ids: [] })} className="flex items-center space-x-2 bg-slate-900 text-white px-6 py-3 rounded-2xl font-black text-sm hover:bg-slate-800 transition shadow-lg shadow-slate-100">
                    <Plus className="w-5 h-5" />
                    <span>新增岗位</span>
                  </button>
                )}
              </div>
              <div className="grid grid-cols-1 gap-6">
                {positions.map(p => (
                  <div key={p.id} className="p-8 bg-slate-50 rounded-[2.5rem] space-y-6 relative group border border-transparent hover:border-slate-200 transition">
                    <div className="flex flex-col md:flex-row gap-6">
                      <div className="flex-1 space-y-2">
                        <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">岗位名称</label>
                        <input 
                          className="w-full px-5 py-3 bg-white rounded-2xl border-none text-sm font-black shadow-sm focus:ring-2 focus:ring-blue-500 transition" 
                          defaultValue={p.role} 
                          onBlur={(e) => handleUpdate('project_positions', p.id, { role: e.target.value })}
                          disabled={!hasPerm('positions')}
                        />
                      </div>
                      <div className="flex-[2] space-y-2">
                        <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">核心职责</label>
                        <input 
                          className="w-full px-5 py-3 bg-white rounded-2xl border-none text-sm font-medium shadow-sm focus:ring-2 focus:ring-blue-500 transition" 
                          defaultValue={p.task} 
                          onBlur={(e) => handleUpdate('project_positions', p.id, { task: e.target.value })}
                          disabled={!hasPerm('positions')}
                        />
                      </div>
                    </div>
                    <div className="space-y-3">
                      <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">执行成员 (多选)</label>
                      <div className="flex flex-wrap gap-3">
                        {project.members.filter(m => m.status === 'approved').map(member => {
                          const isSelected = (p.user_ids || []).includes(member.user_id);
                          return (
                            <button
                              key={member.id}
                              disabled={!hasPerm('positions')}
                              onClick={() => {
                                let newIds = isSelected ? (p.user_ids || []).filter(uid => uid !== member.user_id) : [...(p.user_ids || []), member.user_id];
                                handleUpdate('project_positions', p.id, { user_ids: newIds });
                              }}
                              className={clsx(
                                "pl-1 pr-4 py-1 rounded-full text-xs font-black transition flex items-center space-x-2 border-2",
                                isSelected ? "bg-blue-600 text-white border-blue-600 shadow-md" : "bg-white text-slate-500 border-slate-100 hover:border-blue-400"
                              )}
                            >
                              <UserAvatar user={member} size="w-6 h-6" textSize="text-[8px]" />
                              <span>{member.real_name}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                    {hasPerm('positions') && (
                      <button onClick={() => handleDelete('project_positions', p.id)} className="absolute top-6 right-6 p-2 text-slate-300 hover:text-red-500 transition">
                        <Trash2 className="w-5 h-5" />
                      </button>
                    )}
                    <AuditInfo item={p} />
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeTab === 'finances' && (
            <div className="space-y-8">
              <div className="flex justify-between items-center">
                <h3 className="text-2xl font-black text-slate-900">收支明细流水</h3>
                <div className="flex space-x-3">
                  {hasPerm('finances') && (
                    <>
                      <button onClick={() => setInvestmentModal({ open: true, member: null, amount: 0 })} className="flex items-center space-x-2 bg-blue-600 text-white px-6 py-3 rounded-2xl font-black text-sm hover:bg-blue-700 transition shadow-lg shadow-blue-100">
                        <Users className="w-4 h-4" />
                        <span>成员投资</span>
                      </button>
                      <button onClick={() => setDividendModal({ open: true, member: null, amount: 0 })} className="flex items-center space-x-2 bg-amber-500 text-white px-6 py-3 rounded-2xl font-black text-sm hover:bg-amber-600 transition shadow-lg shadow-amber-100">
                        <DollarSign className="w-4 h-4" />
                        <span>成员分红</span>
                      </button>                      <button onClick={() => handleAdd('project_finances', { type: 'income', amount: 0, date: today, title: '' })} className="flex items-center space-x-2 bg-green-600 text-white px-6 py-3 rounded-2xl font-black text-sm hover:bg-green-700 transition shadow-lg shadow-green-100">                        <Plus className="w-4 h-4" />
                        <span>记录收入</span>
                      </button>
                      <button onClick={() => handleAdd('project_finances', { type: 'expense', amount: 0, date: today, title: '' })} className="flex items-center space-x-2 bg-red-500 text-white px-6 py-3 rounded-2xl font-black text-sm hover:bg-red-600 transition shadow-lg shadow-red-100">
                        <Plus className="w-4 h-4" />
                        <span>记录支出</span>
                      </button>
                    </>
                  )}
                </div>
              </div>
              <div className="space-y-4">
                {finances.map(f => (
                  <div key={f.id} className="flex flex-col md:flex-row items-center gap-4 p-6 bg-slate-50 rounded-[2rem] group border border-transparent hover:border-slate-200 transition">
                    <input type="date" className="px-4 py-2 bg-white rounded-xl border-none text-xs font-black shadow-sm" defaultValue={f.date} onBlur={(e) => handleUpdate('project_finances', f.id, { date: e.target.value })} disabled={!hasPerm('finances')} />
                    <input className="flex-1 px-5 py-2 bg-white rounded-xl border-none text-sm font-black shadow-sm" placeholder="说明..." defaultValue={f.title} onBlur={(e) => handleUpdate('project_finances', f.id, { title: e.target.value })} disabled={!hasPerm('finances')} />
                    <div className="flex items-center space-x-4">
                      <div className={clsx("px-4 py-1.5 rounded-full text-[10px] font-black uppercase tracking-widest", f.type === 'income' ? "bg-green-100 text-green-600" : "bg-red-100 text-red-600")}>
                        {f.type === 'income' ? '收入' : '支出'}
                      </div>
                      <div className="flex items-center bg-white px-4 py-2 rounded-xl shadow-sm">
                        <span className="text-slate-400 font-bold mr-1 text-xs">¥</span>
                        <input type="number" className="w-24 bg-transparent border-none text-sm font-black p-0 focus:ring-0" defaultValue={f.amount} onBlur={(e) => handleUpdate('project_finances', f.id, { amount: parseFloat(e.target.value || 0) })} disabled={!hasPerm('finances')} />
                      </div>
                    </div>
                    {hasPerm('finances') && (
                      <button onClick={() => handleDelete('project_finances', f.id)} className="p-2 text-slate-300 hover:text-red-500 transition">
                        <Trash2 className="w-5 h-5" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeTab === 'experiences' && (
            <div className="space-y-8">
              <div className="flex justify-between items-center">
                <h3 className="text-2xl font-black text-slate-900">核心经验沉淀</h3>
                {hasPerm('experiences') && (
                  <button onClick={() => handleAdd('project_experiences', { title: '新经验', content: '' })} className="flex items-center space-x-2 bg-amber-500 text-white px-6 py-3 rounded-2xl font-black text-sm hover:bg-amber-600 transition shadow-lg shadow-amber-100">
                    <Plus className="w-5 h-5" />
                    <span>新增记录</span>
                  </button>
                )}
              </div>
              <div className="grid grid-cols-1 gap-8">
                {experiences.map(e => (
                  <div key={e.id} className="p-10 bg-slate-50 rounded-[3rem] space-y-6 relative group border border-transparent hover:border-slate-200 transition">
                    <input 
                      className="w-full bg-transparent border-none text-2xl font-black text-slate-900 p-0 focus:ring-0" 
                      placeholder="标题" 
                      defaultValue={e.title} 
                      onBlur={(val) => handleUpdate('project_experiences', e.id, { title: val.target.value })}
                      disabled={!hasPerm('experiences')} 
                    />
                    <textarea 
                      className="w-full bg-white rounded-3xl border-none text-base text-slate-600 p-6 shadow-sm focus:ring-2 focus:ring-blue-500 resize-none font-medium" 
                      rows="4" 
                      placeholder="内容详情..." 
                      defaultValue={e.content} 
                      onBlur={(val) => handleUpdate('project_experiences', e.id, { content: val.target.value })}
                      disabled={!hasPerm('experiences')}
                    />
                    {hasPerm('experiences') && (
                      <button onClick={() => handleDelete('project_experiences', e.id)} className="absolute top-10 right-10 p-3 text-slate-300 hover:text-red-500 transition">
                        <Trash2 className="w-6 h-6" />
                      </button>
                    )}
                    <AuditInfo item={e} />
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeTab === 'milestones' && (
            <div className="space-y-8">
              <div className="flex justify-between items-center">
                <h3 className="text-2xl font-black text-slate-900">重大项目节点</h3>
                {hasPerm('milestones') && (
                  <button onClick={() => handleAdd('project_milestones', { date: today, event: '新节点' })} className="flex items-center space-x-2 bg-blue-600 text-white px-6 py-3 rounded-2xl font-black text-sm hover:bg-blue-700 transition shadow-lg shadow-blue-100">
                    <Plus className="w-5 h-5" />
                    <span>添加节点</span>
                  </button>
                )}
              </div>
              <div className="relative pl-10 space-y-10 before:absolute before:left-[15px] before:top-2 before:bottom-2 before:w-1 before:bg-slate-100">
                {milestones.map(m => (
                  <div key={m.id} className="relative space-y-4">
                    <div className="absolute -left-[33px] top-1.5 w-5 h-5 rounded-full bg-blue-600 ring-8 ring-white shadow-lg"></div>
                    <div className="flex items-center space-x-4">
                      <input type="date" required className="px-4 py-2 bg-slate-100 rounded-xl text-xs font-black border-none shadow-inner" defaultValue={m.date} onBlur={(e) => {
                        if (e.target.value) handleUpdate('project_milestones', m.id, { date: e.target.value });
                      }} disabled={!hasPerm('milestones')} />
                      {hasPerm('milestones') && (
                        <button onClick={() => handleDelete('project_milestones', m.id)} className="p-2 text-slate-300 hover:text-red-500 transition">
                          <Trash2 className="w-5 h-5" />
                        </button>
                      )}
                    </div>
                    <textarea 
                      className="w-full bg-slate-50 p-6 rounded-[2rem] border-none text-base font-medium focus:ring-2 focus:ring-blue-500 transition shadow-inner resize-none" 
                      rows="2" 
                      placeholder="节点内容..." 
                      defaultValue={m.event} 
                      onBlur={(e) => handleUpdate('project_milestones', m.id, { event: e.target.value })}
                      disabled={!hasPerm('milestones')}
                    />
                    <AuditInfo item={m} />
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeTab === 'work_logs' && (
            <div className="space-y-8 animate-in fade-in">
              <div className="flex justify-between items-center">
                <h3 className="text-2xl font-black text-slate-900">个人工作周报/日报</h3>
                {hasPerm('work_logs') && (
                  <button onClick={() => handleAdd('project_work_logs', { date: today, content: '' })} className="flex items-center space-x-2 bg-slate-900 text-white px-6 py-3 rounded-2xl font-black text-sm hover:bg-slate-800 transition shadow-xl">
                    <Plus className="w-5 h-5" />
                    <span>提交记录</span>
                  </button>
                )}
              </div>
              <div className="grid grid-cols-1 gap-8">
                {workLogs.map(log => {
                  const isMyLog = log.user_id === user.id;
                  const canEdit = isOwner || isMyLog;
                  return (
                    <div key={log.id} className="p-10 bg-white rounded-[3rem] border border-slate-100 shadow-xl space-y-6 relative">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center space-x-4">
                          <UserAvatar user={log} size="w-14 h-14" textSize="text-xl" />
                          <div>
                            <p className="text-lg font-black text-slate-900">{log.real_name}</p>
                            <input 
                              type="date" 
                              className="text-xs font-black text-slate-400 bg-transparent border-none p-0 focus:ring-0" 
                              defaultValue={log.date} 
                              onBlur={(e) => handleUpdate('project_work_logs', log.id, { date: e.target.value })}
                              disabled={!canEdit}
                            />
                          </div>
                        </div>
                        {canEdit && (
                          <button onClick={() => handleDelete('project_work_logs', log.id)} className="p-3 text-slate-300 hover:text-red-500 transition">
                            <Trash2 className="w-6 h-6" />
                          </button>
                        )}
                      </div>
                      <textarea 
                        className="w-full bg-slate-50 p-8 rounded-[2.5rem] border-none text-base font-medium focus:ring-2 focus:ring-blue-500 transition resize-none" 
                        rows="4" 
                        placeholder="工作详情..." 
                        defaultValue={log.content} 
                        onBlur={(e) => handleUpdate('project_work_logs', log.id, { content: e.target.value })}
                        disabled={!canEdit}
                      />
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default ProjectOperation;