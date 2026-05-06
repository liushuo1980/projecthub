import React from 'react';
import { AlertTriangle, RefreshCcw, Home } from 'lucide-react';

class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, errorInfo) {
    console.error("Uncaught error:", error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6 font-sans">
          <div className="max-w-md w-full bg-white rounded-[3rem] shadow-2xl border border-slate-100 p-12 text-center space-y-8 animate-in zoom-in-95 duration-500">
            <div className="w-20 h-20 bg-red-50 text-red-500 rounded-3xl flex items-center justify-center mx-auto shadow-inner">
              <AlertTriangle className="w-10 h-10" />
            </div>
            
            <div className="space-y-2">
              <h1 className="text-3xl font-black text-slate-900 tracking-tight">糟了，系统开小差了</h1>
              <p className="text-slate-500 font-medium leading-relaxed">
                页面渲染时遇到了意外错误。别担心，你的数据是安全的。
              </p>
            </div>

            <div className="pt-4 flex flex-col space-y-3">
              <button 
                onClick={() => window.location.reload()}
                className="w-full flex items-center justify-center space-x-2 bg-slate-900 text-white py-4 rounded-2xl font-black hover:bg-slate-800 transition shadow-xl shadow-slate-200"
              >
                <RefreshCcw className="w-5 h-5" />
                <span>尝试刷新页面</span>
              </button>
              
              <a 
                href="/"
                className="w-full flex items-center justify-center space-x-2 bg-white text-slate-600 py-4 rounded-2xl font-black border border-slate-100 hover:bg-slate-50 transition"
              >
                <Home className="w-5 h-5" />
                <span>返回首页</span>
              </a>
            </div>

            {process.env.NODE_ENV === 'development' && (
              <div className="mt-8 p-4 bg-slate-50 rounded-2xl text-left overflow-auto max-h-40">
                <p className="text-[10px] font-mono text-slate-400 leading-tight">
                  {this.state.error?.toString()}
                </p>
              </div>
            )}
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

export default ErrorBoundary;
