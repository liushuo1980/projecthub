import React, { useState, useEffect, useCallback, useRef } from 'react';
import axios from 'axios';
import { Link, useNavigate } from 'react-router-dom';
import { Users, Eye, TrendingUp, Clock, CreditCard, ChevronDown, ThumbsUp, ThumbsDown, CheckCircle2, Heart, ListFilter, ArrowDownWideNarrow, ArrowUpWideNarrow } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

const STATUS_MAP = {
  publicizing: { label: '公示中', color: 'bg-yellow-100 text-yellow-800' },
  started: { label: '已启动', color: 'bg-blue-100 text-blue-800' },
  profitable: { label: '已盈利', color: 'bg-green-100 text-green-800' },
};

const ProjectCard = ({ project, onFavoriteToggle }) => {
  const imageUrl = project.image_url ? project.image_url : null;
  const { user } = useAuth();
  const navigate = useNavigate();

  // Local state for immediate feedback
  const [localLikes, setLocalLikes] = useState(project.likes || 0);
  const [localIsLiked, setLocalIsLiked] = useState(!!project.is_liked);

  // Sync with project prop changes from parent
  useEffect(() => {
    setLocalLikes(project.likes || 0);
    setLocalIsLiked(!!project.is_liked);
  }, [project.likes, project.is_liked]);

  const handleFavorite = async (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (!user) return navigate('/login');
    try {
      await axios.post(`/api/projects/${project.id}/favorite`);
      if (onFavoriteToggle) onFavoriteToggle();
    } catch (e) {
      console.error(e);
    }
  };

  const handleLike = async (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (!user) return navigate('/login');
    
    // Optimistic update
    const newIsLiked = !localIsLiked;
    setLocalIsLiked(newIsLiked);
    setLocalLikes(prev => newIsLiked ? prev + 1 : prev - 1);

    try {
      await axios.post(`/api/projects/${project.id}/interact`, { type: 'like' });
      // We don't call a global refresh here to prevent layout shift/flickering
    } catch (err) {
      console.error('Like error:', err);
      // Rollback on error
      setLocalIsLiked(!!project.is_liked);
      setLocalLikes(project.likes || 0);
    }
  };

  return (
    <div className="bg-white rounded-[2rem] shadow-sm border border-slate-100 overflow-hidden hover:shadow-xl transition duration-500 group relative flex flex-col h-full">
      <div className="relative block h-48 overflow-hidden bg-slate-100">
        <Link to={`/projects/${project.id}`} className="block w-full h-full">
          {imageUrl ? (
            <img 
              src={imageUrl} 
              alt={project.name}
              className="w-full h-full object-cover group-hover:scale-110 transition duration-700"
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center text-slate-300 text-4xl font-black">
              {project.name?.[0]}
            </div>
          )}
        </Link>
        {/* Status Badge - Top Left */}
        <div className="absolute top-4 left-4 pointer-events-none">
          <span className={`px-3 py-1 rounded-lg text-[10px] font-black shadow-lg backdrop-blur-md ${STATUS_MAP[project.status]?.color}`}>
            {STATUS_MAP[project.status]?.label}
          </span>
        </div>
        {/* Heart Button - Top Right */}
        <div className="absolute top-4 right-4 z-10">
          <button 
            onClick={handleFavorite}
            type="button"
            className={`p-2 rounded-xl backdrop-blur-md transition ${project.is_favorited ? 'bg-pink-500 text-white shadow-pink-200' : 'bg-white/80 text-slate-400 hover:text-pink-500 shadow-sm'}`}
          >
            <Heart className={`w-4 h-4 ${project.is_favorited ? 'fill-current' : ''}`} />
          </button>
        </div>
      </div>

      <div className="p-6 flex flex-col flex-grow">
        <div className="mb-3">
          <Link to={`/projects/${project.id}`} className="hover:text-blue-600 transition">
            <h3 className="text-xl font-black text-slate-900 line-clamp-1 tracking-tight">{project.name}</h3>
          </Link>
        </div>

        <p className="text-slate-500 line-clamp-2 h-10 mb-6 text-sm font-medium leading-relaxed">{project.description}</p>

        <div className="mt-auto pt-6 border-t border-slate-50 grid grid-cols-3 gap-2">
          <div className="flex flex-col items-center">
            <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">招募人数</span>
            <div className="font-black text-blue-600 leading-none flex items-baseline">
              <span className="text-2xl">{project.member_count}</span>
              <span className="text-slate-300 mx-1 text-sm">/</span>
              <span className="text-slate-400 text-sm">{project.max_members}</span>
            </div>
          </div>
          
          <div className="flex flex-col items-center border-x border-slate-100 px-2">
            <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">参与门槛</span>
            <div className="font-black text-emerald-600 leading-none flex items-baseline">
              <span className="text-sm mr-0.5">¥</span>
              <span className="text-2xl">{project.min_entry_fee}</span>
            </div>
          </div>

          <div className="flex flex-col items-center">
            <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">项目人气</span>
            <button 
              key={`like-${project.id}-${localIsLiked}`}
              onClick={handleLike}
              type="button"
              className={`flex items-center font-black transition-colors z-20 relative px-2 py-1 rounded-xl hover:bg-blue-50/50 cursor-pointer ${localIsLiked ? 'text-blue-600' : 'text-blue-500 hover:text-blue-600'}`}
            >
              <ThumbsUp className={`w-5 h-5 mr-1.5 ${localIsLiked ? 'fill-current' : ''}`} />
              <span className="text-2xl leading-none">{localLikes}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

const Home = () => {
  const [projects, setProjects] = useState([]);
  const [sortBy, setSortBy] = useState('updated');
  const [sortDir, setSortDir] = useState('DESC');
  const [onlyJoinable, setOnlyJoinable] = useState(false);
  const [loading, setLoading] = useState(false);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [hasMore, setHasMore] = useState(true);
  const observer = useRef();

  const lastProjectElementRef = useCallback(node => {
    if (loading) return;
    if (observer.current) observer.current.disconnect();
    observer.current = new IntersectionObserver(entries => {
      if (entries[0].isIntersecting && hasMore) {
        setPage(prevPage => prevPage + 1);
      }
    });
    if (node) observer.current.observe(node);
  }, [loading, hasMore]);

  const fetchProjects = async (pageNum, reset = false) => {
    if (loading && !reset) return;
    setLoading(true);
    try {
      const { data } = await axios.get(`/api/projects?sortBy=${sortBy}&sortDir=${sortDir}&onlyJoinable=${onlyJoinable}&page=${pageNum}&limit=12`);
      const newProjects = data.projects || [];
      if (reset) {
        setProjects(newProjects);
      } else {
        setProjects(prev => [...prev, ...newProjects]);
      }
      setTotal(data.total || 0);
      setHasMore(newProjects.length === 12);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  // Reset when filters change
  useEffect(() => {
    setPage(1);
    fetchProjects(1, true);
  }, [sortBy, sortDir, onlyJoinable]);

  // Fetch more when page changes
  useEffect(() => {
    if (page > 1) {
      fetchProjects(page);
    }
  }, [page]);

  const handleRefresh = () => {
    fetchProjects(1, true);
    setPage(1);
  };

  return (
    <div className="space-y-10">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 px-4">
        <div>
          <h1 className="text-3xl font-medium text-slate-900 tracking-tight hidden">项目广场</h1>
          <p className="text-slate-500 mt-3 text-lg font-medium">发现属于你的机会，开启协同创业之旅 <span className="text-xs text-slate-300 font-bold ml-2">共 {total} 个项目</span></p>
        </div>

        <div className="flex flex-wrap items-center gap-4">
          <button 
            onClick={() => setOnlyJoinable(!onlyJoinable)}
            className={`flex items-center space-x-2 px-6 py-3 rounded-2xl font-black transition text-sm shadow-sm ${onlyJoinable ? 'bg-blue-600 text-white shadow-blue-100' : 'bg-white text-slate-500 border border-slate-100'}`}
          >
            <CheckCircle2 className={`w-4 h-4 ${onlyJoinable ? 'text-white' : 'text-slate-300'}`} />
            <span>仍可参与</span>
          </button>

          <div className="flex items-center space-x-2 bg-white p-1 rounded-2xl border border-slate-100 shadow-sm">
            <button 
              onClick={() => setSortDir(prev => prev === 'DESC' ? 'ASC' : 'DESC')}
              className="pl-4 py-2 hover:opacity-70 transition-opacity"
              title={sortDir === 'DESC' ? '从大到小排序' : '从小到大排序'}
            >
              {sortDir === 'DESC' ? (
                <ArrowDownWideNarrow className="w-4 h-4 text-blue-600" />
              ) : (
                <ArrowUpWideNarrow className="w-4 h-4 text-blue-600" />
              )}
            </button>
            <div className="relative inline-block text-left">
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                className="appearance-none bg-slate-50 pl-4 pr-10 py-2.5 rounded-xl text-sm font-black text-slate-700 focus:outline-none cursor-pointer border-none"
              >
                <option value="updated">更新时间</option>
                <option value="newest">创建时间</option>
                <option value="views">浏览数量</option>
                <option value="likes">点赞数量</option>
                <option value="threshold">参与门槛</option>
                <option value="members">成员数量</option>
                <option value="profit">预期盈利</option>
              </select>
              <ChevronDown className="absolute right-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-10">
        {projects.map((project, index) => {
          if (projects.length === index + 1) {
            return (
              <div ref={lastProjectElementRef} key={project.id}>
                <ProjectCard project={project} onFavoriteToggle={handleRefresh} />
              </div>
            );
          } else {
            return <ProjectCard key={project.id} project={project} onFavoriteToggle={handleRefresh} />;
          }
        })}
      </div>

      {loading && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-10">
          {[1, 2, 3].map((n) => (
            <div key={n} className="h-96 bg-white rounded-[2.5rem] border border-slate-50 animate-pulse"></div>
          ))}
        </div>
      )}

      {!loading && projects.length === 0 && (
        <div className="text-center py-32 bg-white rounded-[3rem] border-2 border-dashed border-slate-100">
          <Users className="w-16 h-16 text-slate-200 mx-auto mb-6" />
          <h3 className="text-2xl font-black text-slate-900">暂无符合条件的项目</h3>
          <p className="text-slate-500 mt-2 font-medium">调整筛选条件或发布第一个创业项目吧！</p>
          <Link 
            to="/create-project" 
            className="mt-8 inline-block bg-slate-900 text-white px-10 py-4 rounded-2xl font-black hover:bg-slate-800 transition shadow-xl shadow-slate-100"
          >
            开启新项目
          </Link>
        </div>
      )}

      {!hasMore && projects.length > 0 && (
        <div className="text-center py-10 text-slate-400 font-bold">
          已经到底啦，没有更多项目了
        </div>
      )}
    </div>
  );
};

export default Home;
