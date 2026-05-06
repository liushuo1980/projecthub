import React, { useState, useEffect, useRef } from 'react';
import { useNavigate, useParams, Link } from 'react-router-dom';
import axios from 'axios';
import { 
  Rocket, Target, Users, Layout, 
  HelpCircle, AlertTriangle, Key, 
  DollarSign, FileText, Camera, Save, ArrowLeft, PlusCircle, TrendingUp, BarChart3, Trash2, X
} from 'lucide-react';

const AutoHeightTextarea = ({ name, value, onChange, placeholder, icon: Icon, colorClass }) => {
  const textareaRef = useRef(null);

  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
      textareaRef.current.style.height = `${textareaRef.current.scrollHeight}px`;
    }
  }, [value]);

  return (
    <div className="space-y-4 h-full flex flex-col">
      <label className="text-2xl font-black text-slate-900 flex items-center">
        <Icon className={`w-7 h-7 mr-3 ${colorClass}`} /> {placeholder}
      </label>
      <textarea 
        ref={textareaRef}
        name={name}
        className={`w-full px-8 py-6 bg-slate-50 border-none rounded-[2.5rem] focus:ring-2 focus:ring-opacity-50 outline-none transition resize-none text-base leading-relaxed font-medium flex-grow`}
        style={{ minHeight: '200px' }}
        placeholder={`详细描述${placeholder}...`}
        value={value}
        onChange={onChange}
      />
    </div>
  );
};

const CreateProject = () => {
  const { id } = useParams();
  const isEdit = !!id;
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [imagePreview, setImagePreview] = useState(null);
  
  const [formData, setFormData] = useState({
    name: '',
    scenario: '',
    description: '',
    monetization: '',
    min_entry_fee: 100,
    max_members: 6,
    expected_profit: '0',
    feasibility_analysis: '',
    risks: '',
    key_success_factors: '',
    image: null
  });

  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deleteConfirmName, setDeleteConfirmName] = useState('');

  useEffect(() => {
    if (isEdit) {
      const fetchProject = async () => {
        try {
          const { data } = await axios.get(`/api/projects/${id}`);
          setFormData({
            ...data,
            image: null,
            expected_profit: data.expected_profit || '0'
          });
          if (data.image_url) setImagePreview(data.image_url);
        } catch (err) {
          alert('获取项目详情失败');
        }
      };
      fetchProject();
    }
  }, [id, isEdit]);

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    if (name === 'description' && value.length > 1000) return;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleImageChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      setFormData(prev => ({ ...prev, image: file }));
      setImagePreview(URL.createObjectURL(file));
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    if (parseFloat(formData.min_entry_fee) < 50 || parseFloat(formData.min_entry_fee) > 500) {
      alert('参与门槛必须在 50 到 500 元之间');
      return;
    }

    if (parseInt(formData.max_members) < 4 || parseInt(formData.max_members) > 12) {
      alert('招募人数必须在 4 到 12 人之间');
      return;
    }

    setLoading(true);

    const data = new FormData();
    Object.keys(formData).forEach(key => {
      if (formData[key] !== null) {
        data.append(key, formData[key]);
      }
    });

    try {
      if (isEdit) {
        await axios.patch(`/api/projects/${id}`, data);
        alert('项目更新成功');
      } else {
        await axios.post('/api/projects', data);
        alert('项目创建成功');
      }
      navigate(isEdit ? `/projects/${id}` : '/');
    } catch (err) {
      alert(err.response?.data?.message || '操作失败');
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteProject = async () => {
    if (deleteConfirmName !== formData.name) {
      alert('输入的项目名称不匹配，无法删除');
      return;
    }

    setLoading(true);
    try {
      await axios.delete(`/api/projects/${id}`);
      alert('项目已成功删除');
      navigate('/');
    } catch (err) {
      alert(err.response?.data?.message || '删除失败');
    } finally {
      setLoading(false);
      setShowDeleteModal(false);
    }
  };

  return (
    <div className="max-w-6xl mx-auto py-12 px-4">
      <div className="mb-10 hidden">
        <div>
          <h1 className="text-3xl font-medium text-slate-900 tracking-tight">
            {isEdit ? '完善创业计划' : '开启创业征途'}
          </h1>
          <p className="text-slate-500 mt-2 font-medium">用清晰的逻辑和数据，感召志同道合的合伙人</p>
        </div>
        <div className="flex items-center space-x-4">
          {isEdit && (
            <Link 
              to={`/projects/${id}/operation`}
              className="flex items-center space-x-2 bg-blue-50 text-blue-600 px-6 py-3 rounded-2xl font-black hover:bg-blue-100 transition shadow-sm"
            >
              <BarChart3 className="w-5 h-5" />
              <span>运营管理</span>
            </Link>
          )}
          <button 
            onClick={() => navigate(-1)}
            className="flex items-center space-x-2 text-slate-400 hover:text-slate-900 transition font-bold"
          >
            <ArrowLeft className="w-5 h-5" />
            <span>返回</span>
          </button>
        </div>
      </div>

      <div className="flex justify-end mb-8 space-x-4 hidden">
          {isEdit && (
            <Link 
              to={`/projects/${id}/operation`}
              className="flex items-center space-x-2 bg-blue-50 text-blue-600 px-6 py-3 rounded-2xl font-black hover:bg-blue-100 transition shadow-sm"
            >
              <BarChart3 className="w-5 h-5" />
              <span>运营管理</span>
            </Link>
          )}
          <button 
            onClick={() => navigate(-1)}
            className="flex items-center space-x-2 text-slate-400 hover:text-slate-900 transition font-bold px-4"
          >
            <ArrowLeft className="w-5 h-5" />
            <span>返回</span>
          </button>
      </div>

      <form onSubmit={handleSubmit} className="space-y-10">
        {/* Top Section */}
        <div className="bg-white p-10 rounded-[3rem] shadow-sm border border-slate-100">
          <div className="flex flex-col md:flex-row gap-12">
            {/* Left: Image */}
            <div className="md:w-1/2 space-y-4">
              <label className="text-sm font-black text-slate-400 uppercase tracking-widest flex items-center">
                <Camera className="w-4 h-4 mr-2" /> 项目视觉封面
              </label>
              <div 
                className="aspect-square bg-slate-50 rounded-[2.5rem] border-2 border-dashed border-slate-200 overflow-hidden relative group cursor-pointer transition-all hover:border-blue-400"
                onClick={() => document.getElementById('image-upload').click()}
              >
                {imagePreview ? (
                  <img src={imagePreview} className="w-full h-full object-cover" alt="Preview" />
                ) : (
                  <div className="absolute inset-0 flex flex-col items-center justify-center text-slate-400">
                    <div className="w-20 h-20 bg-white rounded-3xl shadow-sm flex items-center justify-center mb-4 transition-transform group-hover:scale-110">
                      <PlusCircle className="w-10 h-10 text-blue-500" />
                    </div>
                    <span className="text-xs font-black uppercase tracking-widest">点击上传高清封面</span>
                  </div>
                )}
                <div className="absolute inset-0 bg-blue-600/20 opacity-0 group-hover:opacity-100 transition flex items-center justify-center backdrop-blur-sm">
                  <span className="bg-white text-blue-600 px-6 py-3 rounded-2xl text-sm font-black shadow-xl">更换项目图片</span>
                </div>
              </div>
              <input id="image-upload" type="file" className="hidden" accept="image/*" onChange={handleImageChange} />
            </div>

            {/* Right: Title & Desc */}
            <div className="md:w-1/2 flex flex-col justify-between py-2">
              <div className="space-y-8">
                <div className="space-y-3">
                  <label className="text-sm font-black text-slate-400 uppercase tracking-widest">项目核心名称 *</label>
                  <input 
                    name="name" required
                    className="w-full px-6 py-5 bg-slate-50 border-none rounded-[1.5rem] focus:ring-2 focus:ring-blue-500 outline-none transition font-black text-2xl placeholder:text-slate-300"
                    placeholder="输入令人振奋的项目名"
                    value={formData.name} onChange={handleInputChange}
                  />
                </div>
                <div className="space-y-3 flex-grow">
                  <label className="text-sm font-black text-slate-400 uppercase tracking-widest flex justify-between">
                    <span>项目简介 *</span>
                    <span className="text-[10px]">{formData.description.length}/1000</span>
                  </label>
                  <textarea 
                    name="description" required rows="10"
                    className="w-full px-6 py-5 bg-slate-50 border-none rounded-[1.5rem] focus:ring-2 focus:ring-blue-500 outline-none transition resize-none leading-relaxed font-medium placeholder:text-slate-300"
                    placeholder="在这里描述你的创意，支持回车换行来保持排版清晰..."
                    value={formData.description} onChange={handleInputChange}
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Core Stats Row */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-8 mt-4 pt-6 border-t border-slate-50">
            <div className="space-y-2">
              <label className="text-[13px] font-black text-slate-500 uppercase tracking-widest flex items-center">
                <Layout className="w-4 h-4 mr-2 text-slate-400" /> 应用场景
              </label>
              <input 
                name="scenario" required 
                className="w-full px-5 py-4 bg-slate-50 border-none rounded-2xl text-xl font-black text-slate-800 focus:ring-2 focus:ring-blue-500 transition" 
                placeholder="针对什么场景？"
                value={formData.scenario} onChange={handleInputChange} 
              />
            </div>
            <div className="space-y-2">
              <label className="text-[13px] font-black text-slate-500 uppercase tracking-widest flex items-center">
                <DollarSign className="w-4 h-4 mr-2 text-emerald-500" /> 参与门槛 (¥)
              </label>
              <input 
                name="min_entry_fee" type="number" 
                min="50" max="500"
                className={`w-full px-5 py-4 bg-slate-50 border-none rounded-2xl text-xl font-black text-emerald-600 focus:ring-2 focus:ring-emerald-500 transition ${(parseFloat(formData.min_entry_fee) < 50 || parseFloat(formData.min_entry_fee) > 500) ? 'ring-2 ring-red-500 bg-red-50' : ''}`} 
                value={formData.min_entry_fee} onChange={handleInputChange} 
              />
              {(parseFloat(formData.min_entry_fee) < 50 || parseFloat(formData.min_entry_fee) > 500) && (
                <p className="text-[10px] text-red-500 font-bold px-1 animate-pulse">范围: 50 - 500 元</p>
              )}
            </div>
            <div className="space-y-2">
              <label className="text-[13px] font-black text-slate-500 uppercase tracking-widest flex items-center">
                <Users className="w-4 h-4 mr-2 text-blue-500" /> 招募人数
              </label>
              <input 
                name="max_members" type="number" 
                min="4" max="12"
                className={`w-full px-5 py-4 bg-slate-50 border-none rounded-2xl text-xl font-black text-blue-600 focus:ring-2 focus:ring-blue-500 transition ${(parseInt(formData.max_members) < 4 || parseInt(formData.max_members) > 12) ? 'ring-2 ring-red-500 bg-red-50' : ''}`} 
                value={formData.max_members} onChange={handleInputChange} 
              />
              {(parseInt(formData.max_members) < 4 || parseInt(formData.max_members) > 12) && (
                <p className="text-[10px] text-red-500 font-bold px-1 animate-pulse">范围: 4 - 12 人</p>
              )}
            </div>
            <div className="space-y-2">
              <label className="text-[13px] font-black text-slate-500 uppercase tracking-widest flex items-center">
                <Target className="w-4 h-4 mr-2 text-purple-500" /> 预期盈利
              </label>
              <div className="relative">
                <select 
                  name="expected_profit"
                  className="w-full px-5 py-4 bg-slate-50 border-none rounded-2xl text-xl font-black text-purple-600 appearance-none cursor-pointer focus:ring-2 focus:ring-purple-500 transition"
                  value={formData.expected_profit} onChange={handleInputChange}
                >
                  <option value="0">0元/年</option>
                  <option value="500">500元/年</option>
                  <option value="1000">1000元/年</option>
                  <option value="2000">2000元/年</option>
                  <option value="5000">5000元/年</option>
                </select>
                <div className="absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none text-purple-300">
                  <PlusCircle className="w-5 h-5 rotate-45" />
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Detailed Logic Section: Row heights synchronized via flex-grow */}
        <div className="bg-white p-12 rounded-[3rem] shadow-sm border border-slate-100">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-x-12 gap-y-16">
            <AutoHeightTextarea 
              name="feasibility_analysis" 
              value={formData.feasibility_analysis} 
              onChange={handleInputChange} 
              placeholder="可行性分析" 
              icon={HelpCircle} 
              colorClass="text-blue-500" 
            />
            <AutoHeightTextarea 
              name="risks" 
              value={formData.risks} 
              onChange={handleInputChange} 
              placeholder="困难与风险" 
              icon={AlertTriangle} 
              colorClass="text-orange-500" 
            />
            <AutoHeightTextarea 
              name="key_success_factors" 
              value={formData.key_success_factors} 
              onChange={handleInputChange} 
              placeholder="成败关键点" 
              icon={Key} 
              colorClass="text-purple-500" 
            />
            <AutoHeightTextarea 
              name="monetization" 
              value={formData.monetization} 
              onChange={handleInputChange} 
              placeholder="盈利模式" 
              icon={TrendingUp} 
              colorClass="text-emerald-500" 
            />
          </div>
        </div>

        {/* Submit Actions */}
        <div className="flex flex-col md:flex-row items-center justify-between gap-6">
          {isEdit ? (
            <button 
              type="button"
              onClick={() => setShowDeleteModal(true)}
              className="flex items-center space-x-2 text-red-500 font-black hover:text-red-700 transition text-lg bg-red-50 px-8 py-4 rounded-[2rem] border border-red-100"
            >
              <Trash2 className="w-5 h-5" />
              <span>删除该项目</span>
            </button>
          ) : <div></div>}
          
          <div className="flex items-center space-x-6 w-full md:w-auto">
            <button 
              type="button"
              onClick={() => navigate(-1)}
              className="flex-1 md:flex-none px-12 py-5 text-slate-400 font-black hover:text-slate-900 transition text-xl"
            >
              放弃修改
            </button>
            <button 
              type="submit"
              disabled={loading}
              className="flex-1 md:flex-none bg-slate-900 text-white px-16 py-6 rounded-[2.5rem] font-black hover:bg-slate-800 transition shadow-2xl shadow-slate-200 disabled:opacity-50 flex items-center justify-center space-x-3 text-xl"
            >
              {loading ? <div className="w-7 h-7 border-2 border-white/30 border-t-white rounded-full animate-spin"></div> : <Save className="w-7 h-7" />}
              <span>{isEdit ? '保存所有更改' : '正式发布计划'}</span>
            </button>
          </div>
        </div>
      </form>

      {/* Delete Confirmation Modal */}
      {showDeleteModal && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-md">
          <div className="bg-white w-full max-w-md rounded-[3rem] shadow-2xl border border-slate-100 overflow-hidden animate-in zoom-in-95 duration-200">
            <div className="p-10 space-y-8">
              <div className="flex items-start justify-between">
                <div className="p-4 bg-red-50 text-red-600 rounded-[1.5rem]">
                  <AlertTriangle className="w-8 h-8" />
                </div>
                <button onClick={() => setShowDeleteModal(false)} className="p-2 text-slate-300 hover:text-slate-500 transition">
                  <X className="w-6 h-6" />
                </button>
              </div>

              <div className="space-y-3">
                <h3 className="text-3xl font-black text-slate-900">危险操作确认</h3>
                <p className="text-slate-500 font-medium leading-relaxed">
                  删除操作不可恢复，该项目的所有数据将被永久清除。请输入项目名称 <span className="text-red-600 font-black">"{formData.name}"</span> 以确认删除。
                </p>
              </div>

              <input 
                autoFocus
                type="text"
                placeholder="在此输入项目名称"
                className="w-full px-8 py-5 bg-slate-50 border-2 border-slate-100 rounded-[1.5rem] focus:ring-4 focus:ring-red-500/10 focus:border-red-500 outline-none transition font-black text-lg"
                value={deleteConfirmName}
                onChange={(e) => setDeleteConfirmName(e.target.value)}
              />

              <div className="flex flex-col space-y-3 pt-4">
                <button 
                  onClick={handleDeleteProject}
                  disabled={deleteConfirmName !== formData.name || loading}
                  className="w-full px-8 py-5 bg-red-600 hover:bg-red-700 disabled:opacity-30 disabled:cursor-not-allowed text-white rounded-[1.5rem] font-black transition shadow-xl shadow-red-100 text-lg flex items-center justify-center space-x-2"
                >
                  <Trash2 className="w-5 h-5" />
                  <span>{loading ? '正在删除...' : '确认并永久删除'}</span>
                </button>
                <button 
                  onClick={() => setShowDeleteModal(false)}
                  className="w-full px-8 py-5 text-slate-400 font-black hover:text-slate-900 transition text-lg"
                >
                  取消操作
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default CreateProject;