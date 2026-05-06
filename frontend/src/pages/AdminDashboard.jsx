import React, { useState, useEffect, useCallback } from 'react';
import axios from 'axios';
import { useAuth } from '../context/AuthContext';
import { Users, Briefcase, UserPlus, Search, AlertCircle, CheckCircle2, XCircle, FileSpreadsheet, Upload, Edit2, Trash2, X, Plus, Shield, User, ExternalLink, BarChart3, ChevronLeft, ChevronRight, ChevronUp, ChevronDown, Power, Ban } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import * as XLSX from 'xlsx';
import { formatDate } from '../utils/date';

const AdminDashboard = () => {
  const { user: authUser } = useAuth();
  const [users, setUsers] = useState([]);
  const [userTotal, setUserTotal] = useState(0);
  const [projects, setProjects] = useState([]);
  const [projectTotal, setProjectTotal] = useState(0);
  const [activeTab, setActiveTab] = useState('users');
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [projectSearch, setProjectSearch] = useState('');
  const [importText, setImportText] = useState('');
  const [importResult, setImportResult] = useState(null);
  
  // Pagination state
  const [userPage, setUserPage] = useState(1);
  const [userPerPage, setUserPerPage] = useState(20);
  const [projectPage, setProjectPage] = useState(1);
  const [projectPerPage, setProjectPerPage] = useState(20);

  // Sorting state
  const [userSort, setUserSort] = useState({ col: 'created_at', dir: 'DESC' });
  const [projectSort, setProjectSort] = useState({ col: 'created_at', dir: 'DESC' });
  
  // User Modal state
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [currentUser, setCurrentUser] = useState(null); 
  const [formData, setFormData] = useState({
    username: '', real_name: '', student_id: '', class_name: '',
    role: 'student', password: '', email: '', avatar_url: '', bio: ''
  });

  const [selectedUsers, setSelectedUsers] = useState([]);
  const [selectedProjects, setSelectedProjects] = useState([]);

  const fetchUsers = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await axios.get(`/api/users?page=${userPage}&limit=${userPerPage}&search=${searchTerm}&sortCol=${userSort.col}&sortDir=${userSort.dir}`);
      setUsers(data.users || []);
      setUserTotal(data.total || 0);
    } catch (err) {
      console.error('Fetch Users Error:', err);
    } finally {
      setLoading(false);
    }
  }, [userPage, userPerPage, searchTerm, userSort]);

  const fetchProjects = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await axios.get(`/api/projects?page=${projectPage}&limit=${projectPerPage}&sortBy=newest&search=${projectSearch}&sortCol=${projectSort.col}&sortDir=${projectSort.dir}&showAll=true`);
      setProjects(data.projects || []);
      setProjectTotal(data.total || 0);
    } catch (err) {
      console.error('Fetch Projects Error:', err);
    } finally {
      setLoading(false);
    }
  }, [projectPage, projectPerPage, projectSearch, projectSort]);

  const handleToggleProjectStatus = async (id, currentStatus) => {
    const action = currentStatus === 0 ? 'enable' : 'disable';
    const actionText = currentStatus === 0 ? '启用' : '禁用';
    try {
      await axios.post('/api/projects/batch', { ids: [id], action });
      fetchProjects();
    } catch (err) {
      alert(`${actionText}失败: ${err.response?.data?.message || err.message}`);
    }
  };

  const handleSort = (tab, col) => {
    if (tab === 'users') {
      setUserSort(prev => ({
        col,
        dir: prev.col === col && prev.dir === 'DESC' ? 'ASC' : 'DESC'
      }));
    } else {
      setProjectSort(prev => ({
        col,
        dir: prev.col === col && prev.dir === 'DESC' ? 'ASC' : 'DESC'
      }));
    }
  };

  const SortHeader = ({ label, col, currentSort, onSort, className = "" }) => {
    const isActive = currentSort.col === col;
    return (
      <th 
        className={`px-6 py-4 text-xs font-bold text-slate-400 uppercase tracking-wider cursor-pointer hover:bg-slate-100 transition group ${className}`}
        onClick={() => onSort(col)}
      >
        <div className="flex items-center space-x-1">
          <span>{label}</span>
          <div className={`flex flex-col -space-y-1 transition opacity-0 group-hover:opacity-100 ${isActive ? 'opacity-100' : ''}`}>
            <ChevronUp className={`w-3 h-3 ${isActive && currentSort.dir === 'ASC' ? 'text-blue-600' : 'text-slate-300'}`} />
            <ChevronDown className={`w-3 h-3 ${isActive && currentSort.dir === 'DESC' ? 'text-blue-600' : 'text-slate-300'}`} />
          </div>
        </div>
      </th>
    );
  };

  useEffect(() => {
    if (activeTab === 'users') fetchUsers();
    else if (activeTab === 'projects') fetchProjects();
  }, [activeTab, fetchUsers, fetchProjects]);

  useEffect(() => setUserPage(1), [searchTerm, userPerPage]);
  useEffect(() => setProjectPage(1), [projectSearch, projectPerPage]);

  const handleOpenModal = (user = null) => {
    if (user) {
      setCurrentUser(user);
      setFormData({
        username: user.username, real_name: user.real_name,
        student_id: user.student_id || '', class_name: user.class_name || '',
        role: user.role, password: '', email: user.email || '',
        avatar_url: user.avatar_url || '', bio: user.bio || ''
      });
    } else {
      setCurrentUser(null);
      setFormData({
        username: '', real_name: '', student_id: '', class_name: '',
        role: 'student', password: '', email: '', avatar_url: '', bio: ''
      });
    }
    setIsModalOpen(true);
  };

  const handleCloseModal = () => { setIsModalOpen(false); setCurrentUser(null); };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      if (currentUser) await axios.put(`/api/users/${currentUser.id}`, formData);
      else await axios.post('/api/users', formData);
      handleCloseModal();
      fetchUsers();
    } catch (err) {
      alert('操作失败: ' + (err.response?.data?.message || err.message));
    }
  };

  const handleBatchUserAction = async (action) => {
    if (!selectedUsers.length) return;
    if (action === 'delete' && !window.confirm(`确定要批量删除选中的 ${selectedUsers.length} 个用户吗？`)) return;
    try {
      setLoading(true);
      await axios.post('/api/users/batch', { ids: selectedUsers, action });
      setSelectedUsers([]);
      fetchUsers();
    } catch (err) {
      alert('批量操作失败: ' + (err.response?.data?.message || err.message));
    } finally {
      setLoading(false);
    }
  };

  const handleBatchProjectAction = async (action) => {
    if (!selectedProjects.length) return;
    if (action === 'delete' && !window.confirm(`确定要批量删除选中的 ${selectedProjects.length} 个项目吗？`)) return;
    try {
      setLoading(true);
      await axios.post('/api/projects/batch', { ids: selectedProjects, action });
      setSelectedProjects([]);
      fetchProjects();
    } catch (err) {
      alert('批量操作失败: ' + (err.response?.data?.message || err.message));
    } finally {
      setLoading(false);
    }
  };

  const handleSelectAll = (tab, checked) => {
    if (tab === 'users') {
      setSelectedUsers(checked ? users.map(u => u.id) : []);
    } else {
      setSelectedProjects(checked ? projects.map(p => p.id) : []);
    }
  };

  const handleSelectItem = (tab, id, checked) => {
    if (tab === 'users') {
      setSelectedUsers(prev => checked ? [...prev, id] : prev.filter(i => i !== id));
    } else {
      setSelectedProjects(prev => checked ? [...prev, id] : prev.filter(i => i !== id));
    }
  };

  const handleDeleteUser = async (id) => {
    if (!window.confirm('确定要删除该用户吗？')) return;
    try {
      await axios.delete(`/api/users/${id}`);
      fetchUsers();
    } catch (err) {
      alert('删除失败');
    }
  };

  const handleProjectDelete = async (id) => {
    if (!window.confirm('确定要删除该项目吗？')) return;
    try {
      await axios.delete(`/api/projects/${id}`);
      fetchProjects();
    } catch (err) {
      alert('删除失败');
    }
  };

  const PaginationControls = ({ currentPage, totalItems, perPage, onPerPageChange, onPageChange }) => {
    const totalPages = Math.ceil(totalItems / perPage) || 1;
    return (
      <div className="px-6 py-4 bg-slate-50 border-t border-slate-100 flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="flex items-center space-x-4">
          <span className="text-xs font-bold text-slate-400 uppercase tracking-widest text-nowrap">每页显示</span>
          <select 
            className="bg-white border border-slate-200 rounded-lg px-3 py-1 text-sm font-bold text-slate-700 focus:ring-2 focus:ring-blue-500 outline-none"
            value={perPage}
            onChange={(e) => onPerPageChange(parseInt(e.target.value))}
          >
            {[10, 20, 50, 100].map(n => <option key={n} value={n}>{n}</option>)}
          </select>
          <span className="text-xs font-bold text-slate-400 text-nowrap">共 {totalItems} 条记录</span>
        </div>
        <div className="flex items-center space-x-2">
          <button disabled={currentPage === 1} onClick={() => onPageChange(Math.max(1, currentPage - 1))} className="p-2 border border-slate-200 rounded-lg hover:bg-white disabled:opacity-30 transition"><ChevronLeft className="w-4 h-4 text-slate-600" /></button>
          <div className="text-sm font-black text-slate-900 px-4 whitespace-nowrap">第 {currentPage} / {totalPages} 页</div>
          <button disabled={currentPage === totalPages} onClick={() => onPageChange(Math.min(totalPages, currentPage + 1))} className="p-2 border border-slate-200 rounded-lg hover:bg-white disabled:opacity-30 transition"><ChevronRight className="w-4 h-4 text-slate-600" /></button>
        </div>
      </div>
    );
  };

  const canManageProject = (project) => {
    if (!authUser) return false;
    return authUser.role === 'admin' || authUser.role === 'teacher' || project.owner_id === authUser.id;
  };

  const downloadTemplate = () => {
    const templateData = [
      {
        username: 'student001',
        password: 'password123',
        real_name: '张三',
        student_id: '20230001',
        class_name: '计算机2301',
        role: 'student',
        email: 'zhangsan@example.com'
      }
    ];
    const ws = XLSX.utils.json_to_sheet(templateData);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "用户导入模板");
    XLSX.writeFile(wb, "SEPMP_User_Import_Template.xlsx");
  };

  const handleFileUpload = (e) => {
    const file = e.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async (evt) => {
      try {
        setLoading(true);
        const bstr = evt.target.result;
        const wb = XLSX.read(bstr, { type: 'binary' });
        const wsname = wb.SheetNames[0];
        const ws = wb.Sheets[wsname];
        const data = XLSX.utils.sheet_to_json(ws);

        if (data.length === 0) {
          alert('Excel 文件为空');
          return;
        }

        const res = await axios.post('/api/users/import', { users: data });
        setImportResult(res.data);
        fetchUsers();
      } catch (err) {
        console.error('Import Error:', err);
        alert('导入失败: ' + (err.response?.data?.message || err.message));
      } finally {
        setLoading(false);
      }
    };
    reader.readAsBinaryString(file);
  };

  return (
    <div className="space-y-8">
      <div className="flex bg-white p-1 rounded-xl border border-slate-200 shadow-sm w-fit ml-auto">
        <button onClick={() => setActiveTab('users')} className={`flex items-center space-x-2 px-6 py-2 rounded-lg text-sm font-bold transition ${activeTab === 'users' ? 'bg-slate-900 text-white shadow-md' : 'text-slate-500 hover:text-slate-900'}`}><Users className="w-4 h-4" /><span>用户管理</span></button>
        <button onClick={() => setActiveTab('projects')} className={`flex items-center space-x-2 px-6 py-2 rounded-lg text-sm font-bold transition ${activeTab === 'projects' ? 'bg-slate-900 text-white shadow-md' : 'text-slate-500 hover:text-slate-900'}`}><Briefcase className="w-4 h-4" /><span>项目列表</span></button>
        <button onClick={() => setActiveTab('import')} className={`flex items-center space-x-2 px-6 py-2 rounded-lg text-sm font-bold transition ${activeTab === 'import' ? 'bg-slate-900 text-white shadow-md' : 'text-slate-500 hover:text-slate-900'}`}><UserPlus className="w-4 h-4" /><span>批量导入</span></button>
      </div>

      <div className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden relative min-h-[400px]">
        {loading && <div className="absolute inset-0 bg-white/50 backdrop-blur-[1px] z-10 flex items-center justify-center font-black text-slate-400 animate-pulse text-xl">加载中...</div>}
        
        {activeTab === 'users' ? (
          <div className="flex flex-col">
            <div className="p-4 border-b border-slate-100 flex flex-col md:flex-row md:items-center justify-between gap-4">
               <div className="relative flex-1 max-w-md">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                <input type="text" placeholder="搜索用户名、姓名或学号..." className="w-full pl-10 pr-4 py-2 border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 outline-none" value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} />
              </div>
              <div className="flex items-center space-x-2">
                {selectedUsers.length > 0 && (
                  <div className="flex items-center space-x-1 animate-in slide-in-from-right-4 duration-300 mr-2">
                    <span className="text-xs font-black text-slate-400 uppercase mr-2">选中 {selectedUsers.length}</span>
                    <button onClick={() => handleBatchUserAction('delete')} className="px-3 py-1.5 bg-red-50 text-red-600 rounded-lg text-xs font-bold hover:bg-red-100 transition border border-red-100 flex items-center"><Trash2 className="w-3 h-3 mr-1" />批量删除</button>
                    <button onClick={() => handleBatchUserAction('enable')} className="px-3 py-1.5 bg-emerald-50 text-emerald-600 rounded-lg text-xs font-bold hover:bg-emerald-100 transition border border-emerald-100 flex items-center"><CheckCircle2 className="w-3 h-3 mr-1" />批量启用</button>
                    <button onClick={() => handleBatchUserAction('disable')} className="px-3 py-1.5 bg-amber-50 text-amber-600 rounded-lg text-xs font-bold hover:bg-amber-100 transition border border-amber-100 flex items-center"><XCircle className="w-3 h-3 mr-1" />批量禁用</button>
                  </div>
                )}
                <button onClick={() => handleOpenModal()} className="flex items-center space-x-2 bg-slate-900 text-white px-4 py-2 rounded-lg text-sm font-bold hover:bg-slate-800 transition"><Plus className="w-4 h-4" /><span>新建用户</span></button>
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead className="bg-slate-50 border-b border-slate-100">
                  <tr>
                    <th className="px-6 py-4 w-10">
                      <input 
                        type="checkbox" 
                        className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                        checked={users.length > 0 && selectedUsers.length === users.length}
                        onChange={(e) => handleSelectAll('users', e.target.checked)}
                      />
                    </th>
                    <SortHeader label="学号/班级" col="student_id" currentSort={userSort} onSort={(c) => handleSort('users', c)} />
                    <SortHeader label="真实姓名" col="real_name" currentSort={userSort} onSort={(c) => handleSort('users', c)} />
                    <SortHeader label="角色" col="role" currentSort={userSort} onSort={(c) => handleSort('users', c)} />
                    <SortHeader label="注册时间" col="created_at" currentSort={userSort} onSort={(c) => handleSort('users', c)} />
                    <SortHeader label="最后登录" col="last_login_at" currentSort={userSort} onSort={(c) => handleSort('users', c)} />
                    <th className="px-6 py-4 text-xs font-bold text-slate-400 uppercase tracking-wider text-right">操作</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-50">
                  {users.map(u => (
                    <tr key={u.id} className={`hover:bg-slate-50 transition ${selectedUsers.includes(u.id) ? 'bg-blue-50/50' : ''} ${u.is_active === 0 ? 'opacity-60 bg-slate-50/50' : ''}`}>
                      <td className="px-6 py-4">
                        <input 
                          type="checkbox" 
                          className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                          checked={selectedUsers.includes(u.id)}
                          onChange={(e) => handleSelectItem('users', u.id, e.target.checked)}
                        />
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex flex-col">
                          <p className="text-sm font-bold text-slate-900">{u.student_id || 'N/A'}</p>
                          <div className="flex items-center space-x-2 mt-1">
                            <p className="text-xs text-slate-400">{u.class_name || '未分配班级'}</p>
                            {u.is_active === 0 && <span className="px-1.5 py-0.5 bg-red-100 text-red-600 text-[10px] font-black rounded uppercase">已禁用</span>}
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-4"><div className="flex items-center space-x-3">{u.avatar_url ? <img src={u.avatar_url} className="w-8 h-8 rounded-full border border-slate-200 object-cover" alt="" /> : <div className="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center text-slate-400"><User className="w-4 h-4" /></div>}<span className="text-slate-900 font-medium">{u.real_name}</span></div></td>
                      <td className="px-6 py-4"><span className={`px-2 py-1 rounded text-[10px] font-bold uppercase tracking-tight ${u.role === 'admin' ? 'bg-purple-100 text-purple-700' : u.role === 'teacher' ? 'bg-blue-100 text-blue-700' : 'bg-slate-100 text-slate-700'}`}>{u.role === 'admin' ? '总管理员' : u.role === 'teacher' ? '教师' : '学生'}</span></td>
                      <td className="px-6 py-4 text-xs text-slate-500 font-medium">{formatDate(u.created_at, false)}</td>
                      <td className="px-6 py-4 text-xs text-slate-500 font-medium">{u.last_login_at ? formatDate(u.last_login_at) : '从未登录'}</td>
                      <td className="px-6 py-4 text-right"><div className="flex items-center justify-end space-x-2"><button onClick={() => handleOpenModal(u)} className="p-1 hover:bg-blue-50 text-slate-400 hover:text-blue-600 rounded transition"><Edit2 className="w-4 h-4" /></button><button onClick={() => handleDeleteUser(u.id)} className="p-1 hover:bg-red-50 text-slate-400 hover:text-red-600 rounded transition"><Trash2 className="w-4 h-4" /></button></div></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <PaginationControls currentPage={userPage} totalItems={userTotal} perPage={userPerPage} onPerPageChange={setUserPerPage} onPageChange={setUserPage} />
          </div>
        ) : activeTab === 'projects' ? (
          <div className="flex flex-col">
            <div className="p-4 border-b border-slate-100 flex flex-col md:flex-row md:items-center justify-between gap-4">
               <div className="relative flex-1 max-w-md">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                <input type="text" placeholder="搜索项目名称..." className="w-full pl-10 pr-4 py-2 border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 outline-none" value={projectSearch} onChange={(e) => setProjectSearch(e.target.value)} />
              </div>
              {selectedProjects.length > 0 && (
                <div className="flex items-center space-x-1 animate-in slide-in-from-right-4 duration-300">
                  <span className="text-xs font-black text-slate-400 uppercase mr-2">选中 {selectedProjects.length}</span>
                  <button onClick={() => handleBatchProjectAction('delete')} className="px-3 py-1.5 bg-red-50 text-red-600 rounded-lg text-xs font-bold hover:bg-red-100 transition border border-red-100 flex items-center"><Trash2 className="w-3 h-3 mr-1" />批量删除</button>
                  <button onClick={() => handleBatchProjectAction('enable')} className="px-3 py-1.5 bg-emerald-50 text-emerald-600 rounded-lg text-xs font-bold hover:bg-emerald-100 transition border border-emerald-100 flex items-center"><CheckCircle2 className="w-3 h-3 mr-1" />批量启用</button>
                  <button onClick={() => handleBatchProjectAction('disable')} className="px-3 py-1.5 bg-amber-50 text-amber-600 rounded-lg text-xs font-bold hover:bg-amber-100 transition border border-amber-100 flex items-center"><XCircle className="w-3 h-3 mr-1" />批量禁用</button>
                  <button onClick={() => handleBatchProjectAction('status_publicizing')} className="px-3 py-1.5 bg-yellow-50 text-yellow-600 rounded-lg text-xs font-bold hover:bg-yellow-100 transition border border-yellow-100">公示中</button>
                  <button onClick={() => handleBatchProjectAction('status_started')} className="px-3 py-1.5 bg-blue-50 text-blue-600 rounded-lg text-xs font-bold hover:bg-blue-100 transition border border-blue-100">已启动</button>
                  <button onClick={() => handleBatchProjectAction('status_profitable')} className="px-3 py-1.5 bg-green-50 text-green-600 rounded-lg text-xs font-bold hover:bg-green-100 transition border border-green-100">已盈利</button>
                </div>
              )}
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead className="bg-slate-50 border-b border-slate-100">
                  <tr>
                    <th className="px-6 py-4 w-10">
                      <input 
                        type="checkbox" 
                        className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                        checked={projects.length > 0 && selectedProjects.length === projects.length}
                        onChange={(e) => handleSelectAll('projects', e.target.checked)}
                      />
                    </th>
                    <SortHeader label="项目名称" col="name" currentSort={projectSort} onSort={(c) => handleSort('projects', c)} />
                    <SortHeader label="负责人" col="owner_name" currentSort={projectSort} onSort={(c) => handleSort('projects', c)} />
                    <SortHeader label="创建时间" col="created_at" currentSort={projectSort} onSort={(c) => handleSort('projects', c)} />
                    <SortHeader label="阶段" col="status" currentSort={projectSort} onSort={(c) => handleSort('projects', c)} />
                    <SortHeader label="招募进度" col="member_count" currentSort={projectSort} onSort={(c) => handleSort('projects', c)} />
                    <SortHeader label="项目余额" col="balance" currentSort={projectSort} onSort={(c) => handleSort('projects', c)} />
                    <th className="px-6 py-4 text-xs font-bold text-slate-400 uppercase tracking-wider">状态</th>
                    <th className="px-6 py-4 text-xs font-bold text-slate-400 uppercase tracking-wider text-right">管理</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-50">
                  {projects.map(p => (
                    <tr key={p.id} className={`hover:bg-slate-50 transition ${selectedProjects.includes(p.id) ? 'bg-blue-50/50' : ''} ${p.is_active === 0 ? 'opacity-60 bg-slate-50/50' : ''}`}>
                      <td className="px-6 py-4">
                        <input 
                          type="checkbox" 
                          className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                          checked={selectedProjects.includes(p.id)}
                          onChange={(e) => handleSelectItem('projects', p.id, e.target.checked)}
                        />
                      </td>
                      <td className="px-6 py-4">
                        <span className="font-medium text-slate-900">{p.name}</span>
                      </td>
                      <td className="px-6 py-4 text-slate-600">{p.owner_name}</td>
                      <td className="px-6 py-4 text-xs text-slate-500 font-medium">{formatDate(p.created_at, false)}</td>
                      <td className="px-6 py-4">
                        <span className={`px-2 py-1 rounded text-[10px] font-bold uppercase tracking-tight ${
                          p.status === 'profitable' ? 'bg-green-100 text-green-700' : 
                          p.status === 'started' ? 'bg-blue-100 text-blue-700' : 
                          'bg-yellow-100 text-yellow-700'
                        }`}>
                          {p.status === 'profitable' ? '已盈利' : p.status === 'started' ? '已启动' : '公示中'}
                        </span>
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex items-center space-x-2">
                          <span className="text-xs font-bold text-slate-700">{p.member_count} / {p.max_members}</span>
                          <div className="w-16 h-1.5 bg-slate-100 rounded-full overflow-hidden">
                            <div 
                              className="h-full bg-blue-500" 
                              style={{ width: `${Math.min(100, (p.member_count / p.max_members) * 100)}%` }}
                            ></div>
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-4 text-sm font-bold text-emerald-600">¥{p.balance?.toLocaleString() || 0}</td>
                      <td className="px-6 py-4">
                        <span className={`px-2 py-1 rounded text-[10px] font-bold uppercase tracking-tight ${p.is_active === 1 ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'}`}>
                          {p.is_active === 1 ? '正常' : '已禁用'}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-right">
                        <div className="flex items-center justify-end space-x-2">
                          <Link to={`/projects/${p.id}/operation`} className="p-1 hover:bg-slate-100 text-slate-400 hover:text-blue-600 rounded transition"><BarChart3 className="w-4 h-4" /></Link>
                          <Link to={`/projects/${p.id}`} className="p-1 hover:bg-slate-100 text-slate-400 hover:text-slate-600 rounded transition"><ExternalLink className="w-4 h-4" /></Link>
                          {canManageProject(p) && (<>
                            <button onClick={() => handleToggleProjectStatus(p.id, p.is_active)} className={`p-1 hover:bg-slate-100 rounded transition ${p.is_active === 1 ? 'text-slate-400 hover:text-amber-600' : 'text-slate-400 hover:text-green-600'}`} title={p.is_active === 0 ? '启用' : '禁用'}>
                              {p.is_active === 0 ? <Power className="w-4 h-4" /> : <Ban className="w-4 h-4" />}
                            </button>
                            <Link to={`/projects/${p.id}/edit`} className="p-1 hover:bg-blue-50 text-slate-400 hover:text-blue-600 rounded transition"><Edit2 className="w-4 h-4" /></Link>
                            <button onClick={() => handleProjectDelete(p.id)} className="p-1 hover:bg-red-50 text-slate-400 hover:text-red-600 rounded transition"><Trash2 className="w-4 h-4" /></button>
                          </>)}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <PaginationControls currentPage={projectPage} totalItems={projectTotal} perPage={projectPerPage} onPerPageChange={setProjectPerPage} onPageChange={setProjectPage} />
          </div>
        ) : (
          <div className="p-8 max-w-4xl mx-auto space-y-8">
            <div className="bg-white border border-slate-100 p-10 rounded-[2.5rem] text-center shadow-sm">
              <div className="w-20 h-20 bg-blue-50 rounded-3xl flex items-center justify-center mx-auto mb-6">
                <FileSpreadsheet className="w-10 h-10 text-blue-500" />
              </div>
              <h2 className="text-2xl font-black text-slate-900 mb-2">Excel 批量导入用户</h2>
              <p className="text-slate-500 mb-8 font-medium">通过 Excel 文件快速录入多名成员账号</p>
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <button 
                  onClick={downloadTemplate}
                  className="flex items-center justify-center space-x-3 bg-slate-50 text-slate-700 px-8 py-4 rounded-2xl font-bold hover:bg-slate-100 transition border border-slate-200"
                >
                  <CheckCircle2 className="w-5 h-5 text-emerald-500" />
                  <span>下载 Excel 模板</span>
                </button>

                <label className="flex items-center justify-center space-x-3 bg-blue-600 text-white px-8 py-4 rounded-2xl font-bold hover:bg-blue-700 transition shadow-lg shadow-blue-100 cursor-pointer">
                  <Upload className="w-5 h-5" />
                  <span>选择文件并上传</span>
                  <input type="file" className="hidden" accept=".xlsx,.xls" onChange={handleFileUpload} />
                </label>
              </div>

              {importResult && (
                <div className="mt-10 p-6 bg-slate-50 rounded-2xl border border-slate-100 text-left">
                  <h3 className="font-bold text-slate-900 mb-4 flex items-center">
                    <AlertCircle className="w-5 h-5 mr-2 text-blue-500" />
                    导入结果
                  </h3>
                  <div className="grid grid-cols-3 gap-4 mb-4">
                    <div className="bg-white p-4 rounded-xl border border-slate-100 text-center">
                      <p className="text-xs font-bold text-slate-400 uppercase mb-1">成功</p>
                      <p className="text-2xl font-black text-emerald-600">{importResult.success}</p>
                    </div>
                    <div className="bg-white p-4 rounded-xl border border-slate-100 text-center">
                      <p className="text-xs font-bold text-slate-400 uppercase mb-1">跳过</p>
                      <p className="text-2xl font-black text-amber-500">{importResult.skipped}</p>
                    </div>
                    <div className="bg-white p-4 rounded-xl border border-slate-100 text-center">
                      <p className="text-xs font-bold text-slate-400 uppercase mb-1">失败</p>
                      <p className="text-2xl font-black text-red-500">{importResult.errors.length}</p>
                    </div>
                  </div>
                  {importResult.errors.length > 0 && (
                    <div className="max-h-40 overflow-y-auto space-y-2">
                      {importResult.errors.map((err, i) => (
                        <p key={i} className="text-xs text-red-500 bg-red-50 p-2 rounded-lg">{err}</p>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="bg-amber-50 border border-amber-100 p-6 rounded-2xl">
              <h4 className="font-bold text-amber-800 mb-2 flex items-center text-sm">
                <AlertCircle className="w-4 h-4 mr-2" />
                注意事项
              </h4>
              <ul className="text-xs text-amber-700 space-y-1 list-disc list-inside font-medium">
                <li>请务必使用下载的模板进行填写，不要修改表头名称</li>
                <li><b>username</b> 为必填项，且不能与系统中已有账号重复</li>
                <li><b>password</b> 若留空，默认初始密码为 <code className="bg-amber-100 px-1 rounded">student123</code></li>
                <li><b>role</b> 可选值为: <code className="bg-amber-100 px-1 rounded">student</code>, <code className="bg-amber-100 px-1 rounded">teacher</code></li>
              </ul>
            </div>
          </div>
        )}
      </div>

      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg overflow-hidden border border-slate-200">
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50">
              <h3 className="font-bold text-slate-900 text-lg flex items-center">{currentUser ? '编辑用户' : '新建用户'}</h3>
              <button onClick={handleCloseModal} className="p-1 hover:bg-slate-200 rounded-full transition"><X className="w-5 h-5 text-slate-400" /></button>
            </div>
            <form onSubmit={handleSubmit} className="p-6 space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">用户名 (不可更改)</label>
                  <input type="text" placeholder="用户名" required className="w-full px-4 py-2 border border-slate-200 rounded-xl bg-slate-50 text-slate-500" value={formData.username} onChange={(e) => setFormData({...formData, username: e.target.value})} disabled={!!currentUser} />
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">真实姓名</label>
                  <input type="text" placeholder="真实姓名" required className="w-full px-4 py-2 border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none transition" value={formData.real_name} onChange={(e) => setFormData({...formData, real_name: e.target.value})} />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">学号</label>
                  <input type="text" placeholder="学号" className="w-full px-4 py-2 border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none transition" value={formData.student_id} onChange={(e) => setFormData({...formData, student_id: e.target.value})} />
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">班级</label>
                  <input type="text" placeholder="班级" className="w-full px-4 py-2 border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none transition" value={formData.class_name} onChange={(e) => setFormData({...formData, class_name: e.target.value})} />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">用户角色</label>
                  <select className="w-full px-4 py-2 border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none transition" value={formData.role} onChange={(e) => setFormData({...formData, role: e.target.value})}>
                    <option value="student">学生</option><option value="teacher">教师</option><option value="admin">管理员</option>
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">登录密码</label>
                  <input type="password" placeholder={currentUser ? '不修改请留空' : '密码'} className="w-full px-4 py-2 border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none transition" value={formData.password} onChange={(e) => setFormData({...formData, password: e.target.value})} />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">电子邮箱</label>
                <input type="email" placeholder="example@domain.com" className="w-full px-4 py-2 border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none transition" value={formData.email} onChange={(e) => setFormData({...formData, email: e.target.value})} />
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">头像链接 (URL)</label>
                <input type="text" placeholder="https://..." className="w-full px-4 py-2 border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none transition" value={formData.avatar_url} onChange={(e) => setFormData({...formData, avatar_url: e.target.value})} />
              </div>

              <div className="flex justify-end space-x-3 pt-4"><button type="button" onClick={handleCloseModal} className="px-6 py-2 border border-slate-200 rounded-xl font-bold text-slate-500 hover:bg-slate-50 transition">取消</button><button type="submit" className="px-10 py-2 bg-slate-900 text-white rounded-xl font-black shadow-lg shadow-slate-200 hover:bg-slate-800 transition">保存更改</button></div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminDashboard;
