import React, { useState, useEffect, useRef } from 'react';
import axios from 'axios';
import { useAuth } from '../context/AuthContext';
import { User, Mail, Shield, Save, CheckCircle, Camera, Loader2, AlignLeft, ArrowLeft } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

const Settings = () => {
  const { user, setUser, checkUser } = useAuth();
  const navigate = useNavigate();
  const [formData, setFormData] = useState({
    real_name: '',
    email: '',
    password: '',
    bio: '',
  });
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [message, setMessage] = useState('');
  const fileInputRef = useRef(null);

  useEffect(() => {
    if (user) {
      setFormData({
        real_name: user.real_name || '',
        email: user.email || '',
        password: '',
        bio: user.bio || '',
      });
    }
  }, [user]);

  const handleInputChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleAvatarClick = () => {
    fileInputRef.current.click();
  };

  const handleFileChange = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    const data = new FormData();
    data.append('avatar', file);

    setUploading(true);
    try {
      const res = await axios.post('/api/users/avatar', data);
      const updatedUser = { ...user, avatar_url: `${res.data.avatar_url}?t=${Date.now()}` };
      setUser(updatedUser);
      setMessage('头像上传成功');
      setTimeout(() => setMessage(''), 3000);
    } catch (err) {
      console.error(err);
      alert('上传失败');
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setMessage('');

    try {
      await axios.put('/api/users/profile/me', {
        ...formData,
        avatar_url: user.avatar_url
      });
      setMessage('个人资料已成功更新');
      await checkUser(); // Refresh global auth state
    } catch (err) {
      setMessage('更新失败，请重试');
    } finally {
      setLoading(false);
      setTimeout(() => setMessage(''), 3000);
    }
  };

  if (!user) return <div className="p-20 text-center">请先登录</div>;

  return (
    <div className="max-w-4xl mx-auto">
      <div className="flex items-center space-x-4 mb-8">
        <button onClick={() => navigate(-1)} className="p-2 bg-white rounded-full shadow-sm border border-slate-100 text-slate-400 hover:text-slate-900 transition">
          <ArrowLeft className="w-6 h-6" />
        </button>
        <h1 className="text-2xl font-medium text-slate-900 tracking-tight">账户设置</h1>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Profile Card */}
        <div className="lg:col-span-1">
          <div className="bg-white rounded-[2.5rem] overflow-hidden shadow-sm border border-slate-100 flex flex-col items-center text-center">
            <div className="w-full h-24 bg-slate-900"></div>
            <div className="px-8 pb-8 -mt-12 space-y-6 flex flex-col items-center">
              <div className="relative group cursor-pointer" onClick={handleAvatarClick}>
                <div className="w-32 h-32 rounded-[2.5rem] overflow-hidden shadow-2xl border-4 border-white relative bg-white">
                  {user.avatar_url ? (
                    <img src={user.avatar_url} className="w-full h-full object-cover" alt="" />
                  ) : (
                    <div className="w-full h-full bg-slate-50 flex items-center justify-center text-slate-400 text-4xl font-black">
                      {user.real_name?.[0]}
                    </div>
                  )}
                  <div className="absolute inset-0 bg-slate-900/40 opacity-0 group-hover:opacity-100 transition flex items-center justify-center backdrop-blur-sm">
                    {uploading ? <Loader2 className="w-6 h-6 text-white animate-spin" /> : <Camera className="w-6 h-6 text-white" />}
                  </div>
                </div>
                <input type="file" ref={fileInputRef} className="hidden" accept="image/*" onChange={handleFileChange} />
              </div>
              <div>
                <h2 className="text-lg font-medium text-slate-900">{user.real_name}</h2>
                <p className="text-slate-400 font-bold text-xs uppercase tracking-widest mt-1">@{user.username}</p>
              </div>
              <div className="w-full pt-6 border-t border-slate-50">
                <p className="text-xs text-slate-400 font-medium leading-relaxed italic">
                  {user.bio || "你还没有填写个人简介..."}
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Edit Form */}
        <div className="lg:col-span-2">
          <div className="bg-white rounded-[2.5rem] p-10 shadow-sm border border-slate-100">
            <form onSubmit={handleSubmit} className="space-y-8">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-2">
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1 flex items-center">
                    <User className="w-3 h-3 mr-2" /> 真实姓名
                  </label>
                  <input id="real_name" name="real_name" required className="w-full px-6 py-4 bg-slate-50 border-none rounded-2xl focus:ring-2 focus:ring-blue-500 outline-none transition font-bold" value={formData.real_name} onChange={handleInputChange} />
                </div>
                <div className="space-y-2">
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1 flex items-center">
                    <Mail className="w-3 h-3 mr-2" /> 电子邮箱
                  </label>
                  <input id="email" name="email" type="email" autoComplete="email" className="w-full px-6 py-4 bg-slate-50 border-none rounded-2xl focus:ring-2 focus:ring-blue-500 outline-none transition font-bold" placeholder="name@example.com" value={formData.email} onChange={handleInputChange} />
                </div>
              </div>

              <div className="space-y-2">
                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1 flex items-center">
                  <AlignLeft className="w-3 h-3 mr-2" /> 个人简介
                </label>
                <textarea name="bio" rows="4" className="w-full px-6 py-4 bg-slate-50 border-none rounded-2xl focus:ring-2 focus:ring-blue-500 outline-none transition font-medium resize-none" placeholder="简单介绍一下你自己..." value={formData.bio} onChange={handleInputChange} />
              </div>

              <div className="pt-4 border-t border-slate-50 flex items-center justify-between">
                <div className="space-y-2 max-w-xs">
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1 flex items-center">
                    <Shield className="w-3 h-3 mr-2" /> 修改密码
                  </label>
                  <input name="password" type="password" className="w-full px-6 py-3 bg-slate-50 border-none rounded-xl focus:ring-2 focus:ring-blue-500 outline-none transition text-sm" placeholder="留空保持不变" value={formData.password} onChange={handleInputChange} />
                </div>
                
                <div className="flex flex-col items-end space-y-4">
                  {message && <div className="flex items-center text-emerald-600 font-bold text-sm animate-pulse"><CheckCircle className="w-4 h-4 mr-2" />{message}</div>}
                  <button type="submit" disabled={loading || uploading} className="bg-slate-900 text-white px-10 py-4 rounded-2xl font-black hover:bg-slate-800 transition shadow-xl shadow-slate-200 disabled:opacity-50 flex items-center space-x-2">
                    {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : <Save className="w-5 h-5" />}
                    <span>保存更改</span>
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Settings;