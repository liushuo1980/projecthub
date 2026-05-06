import React, { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import axios from 'axios';
import { User, Rocket, Users, Briefcase, ShieldCheck, Quote } from 'lucide-react';

const UserProfile = () => {
  const { userId } = useParams();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchUser = async () => {
      try {
        const { data } = await axios.get(`/api/projects/user/${userId}`);
        setData(data);
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    };
    fetchUser();
  }, [userId]);

  if (loading) return <div className="p-20 text-center text-slate-400">正在加载资料...</div>;
  if (!data) return <div className="p-20 text-center text-slate-400">未找到该用户</div>;

  const { userInfo, leading, participating } = data;

  const ProjectSmallCard = ({ project }) => (
    <Link to={`/projects/${project.id}`} className="block group">
      <div className="bg-white p-8 rounded-[2rem] border border-slate-100 shadow-sm hover:shadow-xl transition-all duration-300">
        <div className="flex justify-between items-start mb-4">
          <h4 className="text-lg font-black text-slate-900 group-hover:text-blue-600 transition">{project.name}</h4>
          <span className="text-[10px] px-3 py-1 bg-slate-100 rounded-full font-black text-slate-500 uppercase tracking-widest">{project.status}</span>
        </div>
        <p className="text-sm text-slate-500 line-clamp-2 leading-relaxed font-medium">{project.description}</p>
        <div className="mt-6 flex items-center text-[10px] font-black text-emerald-600 bg-emerald-50 w-fit px-3 py-1 rounded-full">
          <Briefcase className="w-3 h-3 mr-1" />
          <span>¥{project.profit?.toLocaleString() || '0'} 累计盈利</span>
        </div>
      </div>
    </Link>
  );

  return (
    <div className="max-w-5xl mx-auto py-12 px-4 space-y-16">
      {/* User Header */}
      <div className="bg-white rounded-[3rem] p-12 shadow-sm border border-slate-100 relative overflow-hidden">
        <div className="absolute top-0 right-0 p-12 opacity-5 pointer-events-none">
          <User className="w-64 h-64" />
        </div>
        
        <div className="flex flex-col md:flex-row items-center gap-10 relative z-10">
          <div className="relative">
            {userInfo.avatar_url ? (
              <img src={userInfo.avatar_url} className="w-40 h-40 rounded-[3.5rem] object-cover shadow-2xl border-4 border-white" alt="" />
            ) : (
              <div className="w-40 h-40 rounded-[3.5rem] bg-blue-100 flex items-center justify-center text-blue-600 shadow-2xl border-4 border-white">
                <span className="text-5xl font-black">{userInfo.real_name?.[0]}</span>
              </div>
            )}
            {(userInfo.role === 'admin' || userInfo.role === 'teacher') && (
              <div className="absolute -bottom-2 -right-2 bg-blue-600 text-white p-3 rounded-2xl shadow-xl border-2 border-white">
                <ShieldCheck className="w-6 h-6" />
              </div>
            )}
          </div>
          
          <div className="text-center md:text-left space-y-4 flex-1">
            <div>
              <h1 className="text-3xl font-medium text-slate-900 tracking-tight">{userInfo.real_name}</h1>
              <p className="text-slate-400 font-bold mt-1">@{userInfo.username}</p>
            </div>
            
            <div className="bg-slate-50/80 rounded-[2rem] p-6 border border-slate-100 relative">
              <Quote className="absolute -top-3 -left-3 w-8 h-8 text-slate-200 fill-current" />
              <p className="text-slate-600 text-sm font-medium leading-relaxed italic">
                {userInfo.bio || "该合伙人很神秘，还没有填写个人简介。"}
              </p>
            </div>

            <div className="flex flex-wrap justify-center md:justify-start gap-4 mt-6">
              <span className="px-5 py-2 bg-slate-900 text-white rounded-2xl text-[10px] font-black uppercase tracking-widest">{userInfo.role}</span>
              <div className="flex items-center text-slate-500 text-sm font-black bg-white px-4 py-2 rounded-2xl border border-slate-100 shadow-sm">
                <Rocket className="w-4 h-4 mr-2 text-blue-500" />
                {leading.length} 负责
              </div>
              <div className="flex items-center text-slate-500 text-sm font-black bg-white px-4 py-2 rounded-2xl border border-slate-100 shadow-sm">
                <Users className="w-4 h-4 mr-2 text-emerald-500" />
                {participating.length} 参与
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-16">
        {/* Leading */}
        <div className="space-y-8">
          <div className="flex items-center space-x-3 px-2">
            <div className="w-2 h-8 bg-blue-600 rounded-full"></div>
            <h2 className="text-xl font-medium text-slate-900">负责的项目</h2>
          </div>
          <div className="space-y-6">
            {leading.length > 0 ? leading.map(p => <ProjectSmallCard key={p.id} project={p} />) : <div className="p-12 text-center bg-slate-50 rounded-[2rem] text-slate-400 font-bold">暂无负责的项目</div>}
          </div>
        </div>

        {/* Participating */}
        <div className="space-y-8">
          <div className="flex items-center space-x-3 px-2">
            <div className="w-2 h-8 bg-emerald-500 rounded-full"></div>
            <h2 className="text-xl font-medium text-slate-900">参与的合伙</h2>
          </div>
          <div className="space-y-6">
            {participating.length > 0 ? participating.map(p => <ProjectSmallCard key={p.id} project={p} />) : <div className="p-12 text-center bg-slate-50 rounded-[2rem] text-slate-400 font-bold">暂无参与的合伙</div>}
          </div>
        </div>
      </div>
    </div>
  );
};

export default UserProfile;