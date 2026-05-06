import React, { useState } from 'react';
import axios from 'axios';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { Lock, User, Key, ShieldCheck, ChevronLeft } from 'lucide-react';

const Login = () => {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [isResetting, setIsResetting] = useState(false);
  const [resetStep, setResetStep] = useState(1); // 1: Request Code, 2: Reset Password
  const [studentId, setStudentId] = useState('');
  const [verificationCode, setVerificationCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const { login } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    const result = await login(username, password);
    if (result.success) {
      navigate('/');
    } else {
      setError(result.message);
    }
  };

  const handleRequestCode = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    try {
      await axios.post('/api/auth/forgot-password', {
        username: username?.trim(),
        student_id: studentId?.trim()
      });
      setSuccess('验证码已发送至您的绑定邮箱，请注意查收');
      setResetStep(2);
    } catch (err) {
      setError(err.response?.data?.message || '发送失败，请检查用户名和学号');
    }
  };

  const handleResetPassword = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    
    if (newPassword !== confirmPassword) {
      return setError('两次输入的密码不一致');
    }

    try {
      await axios.post('/api/auth/reset-password', {
        username: username?.trim(),
        code: verificationCode?.trim(),
        new_password: newPassword,
        confirm_password: confirmPassword
      });
      setSuccess('密码已成功重置！请使用新密码登录。');
      setIsResetting(false);
      setResetStep(1);
      setPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setVerificationCode('');
    } catch (err) {
      setError(err.response?.data?.message || '重置失败，请检查验证码');
    }
  };

  if (isResetting) {
    return (
      <div className="max-w-md mx-auto mt-16 bg-white p-8 rounded-[2.5rem] shadow-sm border border-slate-100 animate-in fade-in slide-in-from-bottom-4 duration-300">
        <button 
          onClick={() => { setIsResetting(false); setResetStep(1); setError(''); setSuccess(''); }}
          className="mb-6 flex items-center text-slate-400 hover:text-slate-900 transition font-bold text-sm"
        >
          <ChevronLeft className="w-4 h-4 mr-1" /> 返回登录
        </button>

        <div className="text-center mb-8">
          <div className="w-16 h-16 bg-blue-50 rounded-2xl flex items-center justify-center mx-auto mb-4">
            <Key className="w-8 h-8 text-blue-500" />
          </div>
          <h1 className="text-2xl font-black text-slate-900 tracking-tight">找回密码</h1>
          <p className="text-slate-500 mt-2 font-medium">
            {resetStep === 1 ? '第一步：验证身份' : '第二步：重置密码'}
          </p>
        </div>

        {success && <div className="mb-6 text-emerald-600 text-sm font-bold bg-emerald-50 p-4 rounded-2xl border border-emerald-100">{success}</div>}
        {error && <div className="mb-6 text-red-500 text-sm font-bold bg-red-50 p-4 rounded-2xl border border-red-100 animate-in shake duration-300">{error}</div>}

        {resetStep === 1 ? (
          <form onSubmit={handleRequestCode} className="space-y-6">
            <div>
              <label className="block text-xs font-black text-slate-400 uppercase tracking-widest mb-2">用户名</label>
              <div className="relative">
                <span className="absolute inset-y-0 left-0 pl-4 flex items-center text-slate-400">
                  <User className="w-5 h-5" />
                </span>
                <input
                  type="text" required
                  className="block w-full pl-12 pr-4 py-4 bg-slate-50 border-none rounded-2xl text-slate-900 font-bold focus:ring-2 focus:ring-blue-500 outline-none transition"
                  placeholder="请输入您的用户名"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-black text-slate-400 uppercase tracking-widest mb-2">学号</label>
              <div className="relative">
                <span className="absolute inset-y-0 left-0 pl-4 flex items-center text-slate-400">
                  <ShieldCheck className="w-5 h-5" />
                </span>
                <input
                  type="text" required
                  className="block w-full pl-12 pr-4 py-4 bg-slate-50 border-none rounded-2xl text-slate-900 font-bold focus:ring-2 focus:ring-blue-500 outline-none transition"
                  placeholder="请输入您的学号进行身份确认"
                  value={studentId}
                  onChange={(e) => setStudentId(e.target.value)}
                />
              </div>
            </div>

            <button
              type="submit"
              className="w-full bg-slate-900 text-white py-4 rounded-2xl font-black shadow-lg shadow-slate-100 hover:bg-slate-800 hover:-translate-y-0.5 transition duration-200"
            >
              获取验证码
            </button>
          </form>
        ) : (
          <form onSubmit={handleResetPassword} className="space-y-6">
            <div>
              <label className="block text-xs font-black text-slate-400 uppercase tracking-widest mb-2">验证码</label>
              <div className="relative">
                <span className="absolute inset-y-0 left-0 pl-4 flex items-center text-slate-400">
                  <ShieldCheck className="w-5 h-5" />
                </span>
                <input
                  type="text" required
                  className="block w-full pl-12 pr-4 py-4 bg-slate-50 border-none rounded-2xl text-slate-900 font-bold focus:ring-2 focus:ring-blue-500 outline-none transition"
                  placeholder="请输入邮箱收到的验证码"
                  value={verificationCode}
                  onChange={(e) => setVerificationCode(e.target.value)}
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-black text-slate-400 uppercase tracking-widest mb-2">设置新密码</label>
              <div className="relative">
                <span className="absolute inset-y-0 left-0 pl-4 flex items-center text-slate-400">
                  <Lock className="w-5 h-5" />
                </span>
                <input
                  type="password" required
                  className="block w-full pl-12 pr-4 py-4 bg-slate-50 border-none rounded-2xl text-slate-900 font-bold focus:ring-2 focus:ring-blue-500 outline-none transition"
                  placeholder="请设置新密码"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-black text-slate-400 uppercase tracking-widest mb-2">确认新密码</label>
              <div className="relative">
                <span className="absolute inset-y-0 left-0 pl-4 flex items-center text-slate-400">
                  <Lock className="w-5 h-5" />
                </span>
                <input
                  type="password" required
                  className="block w-full pl-12 pr-4 py-4 bg-slate-50 border-none rounded-2xl text-slate-900 font-bold focus:ring-2 focus:ring-blue-500 outline-none transition"
                  placeholder="请再次输入新密码"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                />
              </div>
            </div>

            <button
              type="submit"
              className="w-full bg-slate-900 text-white py-4 rounded-2xl font-black shadow-lg shadow-slate-100 hover:bg-slate-800 hover:-translate-y-0.5 transition duration-200"
            >
              完成重置
            </button>
            <button
              type="button"
              onClick={() => setResetStep(1)}
              className="w-full text-slate-400 py-2 font-bold text-sm hover:text-slate-600 transition"
            >
              重新获取验证码
            </button>
          </form>
        )}
      </div>
    );
  }

  return (
    <div className="max-w-md mx-auto mt-16 bg-white p-8 rounded-[2.5rem] shadow-sm border border-slate-100 animate-in fade-in duration-500">
      <div className="text-center mb-10">
        <div className="w-16 h-16 bg-blue-50 rounded-2xl flex items-center justify-center mx-auto mb-4">
          <User className="w-8 h-8 text-blue-500" />
        </div>
        <h1 className="text-3xl font-black text-slate-900 tracking-tight">欢迎回来</h1>
        <p className="text-slate-500 mt-2 font-medium">登录您的账号以管理项目或参与创业</p>
      </div>

      {success && (
        <div className="mb-6 text-emerald-600 text-sm font-bold bg-emerald-50 p-4 rounded-2xl border border-emerald-100">
          {success}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-6">
        <div>
          <label className="block text-xs font-black text-slate-400 uppercase tracking-widest mb-2">用户名</label>
          <div className="relative">
            <span className="absolute inset-y-0 left-0 pl-4 flex items-center text-slate-400">
              <User className="w-5 h-5" />
            </span>
            <input
              type="text"
              className="block w-full pl-12 pr-4 py-4 bg-slate-50 border-none rounded-2xl text-slate-900 font-bold focus:ring-2 focus:ring-blue-500 outline-none transition"
              placeholder="请输入用户名"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              required
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-black text-slate-400 uppercase tracking-widest mb-2">密码</label>
          <div className="relative">
            <span className="absolute inset-y-0 left-0 pl-4 flex items-center text-slate-400">
              <Lock className="w-5 h-5" />
            </span>
            <input
              type="password"
              className="block w-full pl-12 pr-4 py-4 bg-slate-50 border-none rounded-2xl text-slate-900 font-bold focus:ring-2 focus:ring-blue-500 outline-none transition"
              placeholder="请输入密码"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </div>
        </div>

        {error && (
          <div className="text-red-500 text-sm font-bold bg-red-50 p-4 rounded-2xl border border-red-100">
            {error}
          </div>
        )}

        <button
          type="submit"
          className="w-full bg-slate-900 text-white py-4 rounded-2xl font-black shadow-lg shadow-slate-100 hover:bg-slate-800 hover:-translate-y-0.5 transition duration-200"
        >
          登录
        </button>
      </form>

      <div className="mt-8 pt-6 border-t border-slate-50 text-center">
        <button 
          type="button"
          onClick={() => { setIsResetting(true); setError(''); setSuccess(''); }}
          className="text-sm font-black text-blue-600 hover:text-blue-700 transition flex items-center justify-center mx-auto"
        >
          <Key className="w-4 h-4 mr-2" /> 忘记密码？点击找回
        </button>
      </div>
    </div>
  );
};

export default Login;
