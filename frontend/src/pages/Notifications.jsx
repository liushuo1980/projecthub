import React, { useState, useEffect, useCallback } from 'react';
import axios from 'axios';
import { Bell, CheckCircle2, Clock, ArrowLeft, Trash2, ChevronLeft, ChevronRight } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { clsx } from 'clsx';
import { formatDate } from '../utils/date';

const Notifications = () => {
  const [notifications, setNotifications] = useState([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [currentPage, setCurrentPage] = useState(1);
  const [perPage, setPerPage] = useState(20);
  const [selectedIds, setSelectedIds] = useState(new Set());
  const [deleting, setDeleting] = useState(false);
  const navigate = useNavigate();

  const fetchNotifications = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await axios.get(`/api/projects/notifications/list?page=${currentPage}&limit=${perPage}`);
      setNotifications(data.notifications || []);
      setTotal(data.total || 0);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  }, [currentPage, perPage]);

  useEffect(() => {
    fetchNotifications();
  }, [fetchNotifications]);

  useEffect(() => {
    setCurrentPage(1);
  }, [perPage]);

  const totalPages = Math.ceil(total / perPage);

  const markRead = async (id, link) => {
    try {
      await axios.post(`/api/projects/notifications/${id}/read`);
      window.dispatchEvent(new CustomEvent('notif-update'));
      if (link) navigate(link);
      else fetchNotifications();
    } catch (e) {
      console.error(e);
    }
  };

  const deleteNotification = async (id, e) => {
    e?.stopPropagation();
    try {
      await axios.delete(`/api/projects/notifications/${id}`);
      window.dispatchEvent(new CustomEvent('notif-update'));
      fetchNotifications();
    } catch (e) {
      console.error(e);
    }
  };

  const deleteSelected = async () => {
    if (selectedIds.size === 0) return;
    setDeleting(true);
    try {
      await axios.post('/api/projects/notifications/batch-delete', { ids: Array.from(selectedIds) });
      setSelectedIds(new Set());
      window.dispatchEvent(new CustomEvent('notif-update'));
      fetchNotifications();
    } catch (e) {
      console.error(e);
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
    if (selectedIds.size === notifications.length) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(notifications.map(n => n.id)));
    }
  };

  if (loading && notifications.length === 0) return <div className="p-20 text-center text-slate-400 font-black tracking-widest animate-pulse">创南墙 LOADING MESSAGES...</div>;

  return (
    <div className="max-w-4xl mx-auto py-8">
      <div className="bg-white rounded-[3rem] border border-slate-100 shadow-sm overflow-hidden flex flex-col min-h-[400px]">
        {notifications.length > 0 ? (
          <>
            <div className="px-8 py-4 bg-slate-50 border-b border-slate-100 flex items-center justify-between">
              <div className="flex items-center space-x-3">
                <input
                  type="checkbox"
                  checked={selectedIds.size === notifications.length && notifications.length > 0}
                  onChange={toggleSelectAll}
                  className="w-5 h-5 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                />
                <span className="text-sm font-bold text-slate-600">
                  {selectedIds.size > 0 ? `已选择 ${selectedIds.size} 项` : '全选'}
                </span>
              </div>
              {selectedIds.size > 0 && (
                <button
                  onClick={deleteSelected}
                  disabled={deleting}
                  className="px-4 py-2 bg-red-500 hover:bg-red-600 text-white text-sm font-bold rounded-lg transition flex items-center space-x-2 disabled:opacity-50"
                >
                  <Trash2 className="w-4 h-4" />
                  <span>删除 ({selectedIds.size})</span>
                </button>
              )}
            </div>

            <div className="divide-y divide-slate-50 flex-grow relative">
              {loading && (
                <div className="absolute inset-0 bg-white/50 backdrop-blur-[1px] z-10 flex items-center justify-center font-black text-slate-400 animate-pulse">
                  刷新中...
                </div>
              )}
              {notifications.map((n) => (
                <div
                  key={n.id}
                  className={clsx(
                    "p-8 transition flex items-start space-x-6 hover:bg-slate-50",
                    !n.is_read ? "bg-blue-50/30" : "bg-transparent"
                  )}
                >
                  <input
                    type="checkbox"
                    checked={selectedIds.has(n.id)}
                    onChange={() => toggleSelect(n.id)}
                    onClick={(e) => e.stopPropagation()}
                    className="w-5 h-5 rounded border-slate-300 text-blue-600 focus:ring-blue-500 mt-4 shrink-0"
                  />
                  <div
                    onClick={() => markRead(n.id, n.link)}
                    className="flex-1 min-w-0 cursor-pointer"
                  >
                    <div className="flex items-start justify-between">
                      <div className="flex-1">
                        <h3 className="font-black text-slate-900 text-lg">{n.title}</h3>
                        <p className="text-slate-500 font-medium leading-relaxed mt-1">{n.content}</p>
                        {!n.is_read && (
                          <span className="inline-block mt-3 px-3 py-1 bg-blue-100 text-blue-600 text-[10px] font-black rounded-full uppercase tracking-widest">
                            未读
                          </span>
                        )}
                      </div>
                      <div className="flex items-center space-x-4 ml-4">
                        <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest whitespace-nowrap">
                          {formatDate(n.created_at)}
                        </span>
                        <button
                          onClick={(e) => deleteNotification(n.id, e)}
                          className="p-2 text-slate-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition"
                          title="删除"
                        >
                          <Trash2 className="w-5 h-5" />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <div className="px-8 py-4 bg-slate-50 border-t border-slate-100 flex flex-col sm:flex-row items-center justify-between gap-4">
              <div className="flex items-center space-x-4">
                <span className="text-xs font-bold text-slate-400 uppercase tracking-widest text-nowrap">每页显示</span>
                <select 
                  className="bg-white border border-slate-200 rounded-lg px-3 py-1 text-sm font-bold text-slate-700 focus:ring-2 focus:ring-blue-500 outline-none"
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
                  className="p-2 border border-slate-200 rounded-lg hover:bg-white disabled:opacity-30 transition"
                >
                  <ChevronLeft className="w-4 h-4 text-slate-600" />
                </button>
                <div className="text-sm font-black text-slate-900 px-4 whitespace-nowrap">
                  第 {currentPage} / {totalPages || 1} 页
                </div>
                <button 
                  disabled={currentPage === totalPages || totalPages === 0}
                  onClick={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))}
                  className="p-2 border border-slate-200 rounded-lg hover:bg-white disabled:opacity-30 transition"
                >
                  <ChevronRight className="w-4 h-4 text-slate-600" />
                </button>
              </div>
            </div>
          </>
        ) : (
          <div className="p-32 text-center space-y-4">
            <div className="w-20 h-20 bg-slate-50 rounded-[2rem] flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-10 h-10 text-slate-200" />
            </div>
            <p className="text-slate-400 font-bold">暂无任何消息通知</p>
          </div>
        )}
      </div>
    </div>
  );
};

export default Notifications;
