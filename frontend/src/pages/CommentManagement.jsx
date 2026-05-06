import React, { useState, useEffect, useMemo, useCallback } from 'react';
import axios from 'axios';
import { MessageSquare, ArrowLeft, User, Link as LinkIcon, Clock, Reply, Trash2, X, Send, ChevronLeft, ChevronRight } from 'lucide-react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { formatDate } from '../utils/date';

const CommentManagement = () => {
  const { user: authUser } = useAuth();
  const [comments, setComments] = useState([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [filterProject, setFilterProject] = useState('');
  const [replyTarget, setReplyTarget] = useState(null);
  const [replyContent, setReplyContent] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [perPage, setPerPage] = useState(20);
  const [selectedIds, setSelectedIds] = useState(new Set());
  const [deleting, setDeleting] = useState(false);
  const navigate = useNavigate();

  const fetchComments = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await axios.get(`/api/projects/comments/me?page=${currentPage}&limit=${perPage}`);
      setComments(data.comments || []);
      setTotal(data.total || 0);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  }, [currentPage, perPage]);

  useEffect(() => {
    fetchComments();
  }, [fetchComments]);

  useEffect(() => {
    setCurrentPage(1);
  }, [filterProject, perPage]);

  const handleReply = async () => {
    if (!replyContent.trim() || !replyTarget) return;
    try {
      await axios.post(`/api/projects/${replyTarget.project_id}/interact`, {
        type: 'comment',
        content: `@${replyTarget.real_name} ${replyContent}`
      });
      setReplyTarget(null);
      setReplyContent('');
      fetchComments();
    } catch (err) {
      console.error(err);
      alert('回复失败');
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('确定要删除这条评论吗？')) return;
    try {
      await axios.delete(`/api/projects/interactions/${id}`);
      fetchComments();
    } catch (err) {
      console.error(err);
      alert('删除失败');
    }
  };

  const deleteSelected = async () => {
    if (selectedIds.size === 0) return;
    if (!window.confirm(`确定要删除选中的 ${selectedIds.size} 条评论吗？`)) return;
    setDeleting(true);
    try {
      await axios.post('/api/projects/comments/batch-delete', { ids: Array.from(selectedIds) });
      setSelectedIds(new Set());
      fetchComments();
    } catch (err) {
      console.error(err);
      alert('删除失败');
    } finally {
      setDeleting(false);
    }
  };

  const toggleSelect = (id) => {
    const newSet = new Set(selectedIds);
    if (newSet.has(id)) newSet.delete(id);
    else newSet.add(id);
    setSelectedIds(newSet);
  };

  const toggleSelectAll = () => {
    if (selectedIds.size === filteredComments.length) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(filteredComments.map(c => c.id)));
    }
  };

  const projectNames = useMemo(() => [...new Set(comments.map(c => c.project_name))], [comments]);
  
  const filteredComments = useMemo(() => {
    // Note: Backend currently doesn't filter by project in the paginated query, 
    // we do it here but ideally backend should handle it if dataset is huge.
    return filterProject 
      ? comments.filter(c => c.project_name === filterProject)
      : comments;
  }, [comments, filterProject]);

  const totalPages = Math.ceil(total / perPage);

  if (loading && comments.length === 0) return <div className="p-20 text-center text-slate-400 font-black tracking-widest animate-pulse">创南墙 LOADING...</div>;

  return (
    <div className="max-w-5xl mx-auto space-y-8 pb-20">
      <div className="flex justify-between items-center px-4">
        <div className="flex items-center bg-white p-1 rounded-2xl border border-slate-100 shadow-sm">
          <select
            className="px-6 py-2 bg-transparent border-none text-sm font-bold text-slate-600 focus:ring-0 outline-none appearance-none cursor-pointer"
            value={filterProject}
            onChange={(e) => setFilterProject(e.target.value)}
          >
            <option value="">全部项目</option>
            {projectNames.map(name => (
              <option key={name} value={name}>{name}</option>
            ))}
          </select>
        </div>
        {selectedIds.size > 0 && (
          <button
            onClick={deleteSelected}
            disabled={deleting}
            className="px-4 py-2 bg-red-500 hover:bg-red-600 text-white text-sm font-bold rounded-xl transition flex items-center space-x-2 disabled:opacity-50"
          >
            <Trash2 className="w-4 h-4" />
            <span>删除 ({selectedIds.size})</span>
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 gap-6 px-4 relative min-h-[400px]">
        {loading && (
          <div className="absolute inset-0 bg-white/50 backdrop-blur-[1px] z-10 flex items-center justify-center font-black text-slate-400 animate-pulse">
            加载中...
          </div>
        )}
        {filteredComments.length > 0 ? (
          <>
            <div className="space-y-6">
              {filteredComments.map((c) => (
                <div key={c.id} className="bg-white rounded-[2.5rem] border border-slate-100 p-8 shadow-sm hover:shadow-md transition group relative overflow-hidden">
                  <div className="flex flex-col md:flex-row md:items-start justify-between gap-6">
                    <div className="flex items-center space-x-4">
                      <input
                        type="checkbox"
                        checked={selectedIds.has(c.id)}
                        onChange={() => toggleSelect(c.id)}
                        className="w-5 h-5 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                      />
                      <div className="w-12 h-12 rounded-2xl bg-slate-50 flex items-center justify-center border border-slate-100 overflow-hidden">
                        {c.avatar_url ? <img src={c.avatar_url} className="w-full h-full object-cover" alt="" /> : <User className="w-6 h-6 text-slate-300" />}
                      </div>
                      <div>
                        <div className="flex items-center space-x-2">
                          <p className="font-black text-slate-900">{c.real_name}</p>
                          {c.content.includes('@') && <span className="px-2 py-0.5 bg-blue-50 text-blue-500 text-[8px] font-black rounded-full uppercase tracking-tighter">MENTION</span>}
                        </div>
                        <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest flex items-center mt-0.5">
                          <Clock className="w-3 h-3 mr-1" />
                          {formatDate(c.created_at)}
                        </p>
                      </div>
                    </div>
                    
                    <div className="flex items-center space-x-2">
                      <button 
                        onClick={() => setReplyTarget(c)}
                        className="p-3 bg-slate-900 text-white rounded-xl hover:bg-slate-700 transition-colors duration-200 shadow-lg shadow-slate-100 flex items-center justify-center cursor-pointer"
                        title="快捷回复"
                      >
                        <Reply className="w-4 h-4" />
                      </button>
                      {authUser && (authUser.id === c.user_id || authUser.role === 'admin') && (
                        <button 
                          onClick={() => handleDelete(c.id)}
                          className="p-3 bg-red-50 text-red-500 rounded-xl hover:bg-red-500 hover:text-white transition-colors duration-200 flex items-center justify-center cursor-pointer"
                          title="删除评论"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                      <Link to={`/projects/${c.project_id}`} className="flex items-center space-x-2 px-4 py-2 bg-slate-50 text-slate-500 rounded-xl text-xs font-black hover:bg-blue-50 hover:text-blue-600 transition border border-transparent hover:border-blue-100">
                        <LinkIcon className="w-3.5 h-3.5" />
                        <span className="max-w-[120px] truncate">{c.project_name}</span>
                      </Link>
                    </div>
                  </div>

                  <div className="mt-6 bg-slate-50/50 rounded-2xl p-6 relative border border-slate-100/50">
                    <div className="absolute top-0 left-8 -translate-y-1/2 w-4 h-4 bg-slate-50 rotate-45 border-l border-t border-slate-50"></div>
                    <p className="text-slate-700 font-medium leading-relaxed italic">"{c.content}"</p>
                  </div>
                </div>
              ))}
            </div>

            <div className="px-8 py-4 bg-white rounded-[2.5rem] border border-slate-100 flex flex-col sm:flex-row items-center justify-between gap-4 shadow-sm">
              <div className="flex items-center space-x-4">
                <span className="text-xs font-bold text-slate-400 uppercase tracking-widest text-nowrap">每页显示</span>
                <select 
                  className="bg-slate-50 border border-slate-100 rounded-lg px-3 py-1 text-sm font-bold text-slate-700 focus:ring-2 focus:ring-blue-500 outline-none"
                  value={perPage}
                  onChange={(e) => setPerPage(parseInt(e.target.value))}
                >
                  {[10, 20, 50, 100].map(n => <option key={n} value={n}>{n}</option>)}
                </select>
                <span className="text-xs font-bold text-slate-400 text-nowrap">共 {total} 条记录</span>
              </div>

              <div className="flex items-center space-x-2">
                <button 
                  disabled={currentPage === 1}
                  onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
                  className="p-2 border border-slate-200 rounded-lg hover:bg-slate-50 disabled:opacity-30 transition"
                >
                  <ChevronLeft className="w-4 h-4 text-slate-600" />
                </button>
                <div className="text-sm font-black text-slate-900 px-4 whitespace-nowrap">
                  第 {currentPage} / {totalPages || 1} 页
                </div>
                <button 
                  disabled={currentPage === totalPages || totalPages === 0}
                  onClick={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))}
                  className="p-2 border border-slate-200 rounded-lg hover:bg-slate-50 disabled:opacity-30 transition"
                >
                  <ChevronRight className="w-4 h-4 text-slate-600" />
                </button>
              </div>
            </div>
          </>
        ) : (
          <div className="p-32 text-center bg-white rounded-[3rem] border-2 border-dashed border-slate-100">
            <p className="text-slate-400 font-bold text-lg">还没有收到相关评论</p>
          </div>
        )}
      </div>

      {/* Reply Modal */}
      {replyTarget && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-md animate-in fade-in">
          <div className="bg-white w-full max-w-lg rounded-[3rem] shadow-2xl overflow-hidden animate-in zoom-in-95">
            <div className="p-10 space-y-8">
              <div>
                <h3 className="text-2xl font-black text-slate-900">快捷回复</h3>
                <p className="text-slate-500 font-bold text-sm mt-1">回复 @{replyTarget.real_name} · {replyTarget.project_name}</p>
              </div>

              <div className="bg-slate-50 p-6 rounded-2xl border border-slate-100">
                <p className="text-xs text-slate-400 italic">"{replyTarget.content}"</p>
              </div>

              <textarea 
                className="w-full p-6 bg-slate-50 border-none rounded-3xl focus:ring-2 focus:ring-blue-500 transition resize-none font-medium h-32"
                placeholder="输入回复内容..."
                autoFocus
                value={replyContent}
                onChange={(e) => setReplyContent(e.target.value)}
              />

              <div className="flex space-x-3">
                <button 
                  onClick={() => setReplyTarget(null)}
                  className="flex-1 py-4 bg-slate-100 text-slate-600 rounded-2xl font-black hover:bg-slate-200 transition flex items-center justify-center"
                  title="取消"
                >
                  <X className="w-6 h-6" />
                </button>
                <button 
                  onClick={handleReply}
                  disabled={!replyContent.trim()}
                  className="flex-1 py-4 bg-slate-900 text-white rounded-2xl font-black hover:bg-slate-800 transition shadow-xl disabled:opacity-50 flex items-center justify-center"
                  title="确认回复"
                >
                  <Send className="w-6 h-6" />
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default CommentManagement;
