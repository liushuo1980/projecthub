import React, { useState, useEffect } from 'react';
import { X, AlertCircle, HelpCircle, CheckCircle2 } from 'lucide-react';
import { clsx } from 'clsx';

let dialogRef = {
  show: () => {}
};

export const showDialog = (options) => {
  return dialogRef.show(options);
};

const CustomDialog = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [config, setConfig] = useState({
    title: '',
    message: '',
    type: 'alert', // alert, confirm, prompt
    confirmText: '确定',
    cancelText: '取消',
    onConfirm: () => {},
    onCancel: () => {},
    defaultValue: ''
  });
  const [inputValue, setInputValue] = useState('');

  useEffect(() => {
    dialogRef.show = (options) => {
      setIsOpen(true);
      setConfig({
        title: options.title || (options.type === 'confirm' ? '请确认' : '提示'),
        message: options.message || '',
        type: options.type || 'alert',
        confirmText: options.confirmText || '确定',
        cancelText: options.cancelText || '取消',
        onConfirm: options.onConfirm || (() => {}),
        onCancel: options.onCancel || (() => {}),
        defaultValue: options.defaultValue || ''
      });
      setInputValue(options.defaultValue || '');
      
      return new Promise((resolve) => {
        const originalOnConfirm = options.onConfirm;
        const originalOnCancel = options.onCancel;
        
        const wrapConfirm = (val) => {
          setIsOpen(false);
          if (originalOnConfirm) originalOnConfirm(val);
          resolve(options.type === 'prompt' ? val : true);
        };
        
        const wrapCancel = () => {
          setIsOpen(false);
          if (originalOnCancel) originalOnCancel();
          resolve(options.type === 'prompt' ? null : false);
        };
        
        setConfig(prev => ({
          ...prev,
          onConfirm: wrapConfirm,
          onCancel: wrapCancel
        }));
      });
    };
  }, []);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="bg-white w-full max-w-md rounded-[2.5rem] shadow-2xl border border-slate-100 overflow-hidden animate-in zoom-in-95 duration-200">
        <div className="p-8 space-y-6">
          <div className="flex items-start justify-between">
            <div className={clsx(
              "p-3 rounded-2xl",
              config.type === 'confirm' ? "bg-blue-50 text-blue-600" : 
              config.type === 'prompt' ? "bg-purple-50 text-purple-600" : "bg-slate-50 text-slate-600"
            )}>
              {config.type === 'confirm' ? <HelpCircle className="w-6 h-6" /> : 
               config.type === 'prompt' ? <AlertCircle className="w-6 h-6" /> : <CheckCircle2 className="w-6 h-6" />}
            </div>
            <button onClick={() => config.onCancel()} className="p-2 text-slate-300 hover:text-slate-500 transition">
              <X className="w-6 h-6" />
            </button>
          </div>

          <div className="space-y-2">
            <h3 className="text-2xl font-black text-slate-900">{config.title}</h3>
            <p className="text-slate-500 font-medium leading-relaxed">{config.message}</p>
          </div>

          {config.type === 'prompt' && (
            <input 
              autoFocus
              className="w-full px-5 py-4 bg-slate-50 border-none rounded-2xl focus:ring-2 focus:ring-blue-500 outline-none transition font-bold"
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && config.onConfirm(inputValue)}
            />
          )}

          <div className="flex space-x-3 pt-2">
            {config.type !== 'alert' && (
              <button 
                onClick={() => config.onCancel()}
                className="flex-1 px-6 py-4 rounded-2xl font-black text-slate-500 hover:bg-slate-50 transition border border-slate-100"
              >
                {config.cancelText}
              </button>
            )}
            <button 
              onClick={() => config.onConfirm(inputValue)}
              className={clsx(
                "flex-1 px-6 py-4 rounded-2xl font-black text-white transition shadow-lg",
                config.type === 'confirm' ? "bg-blue-600 hover:bg-blue-700 shadow-blue-100" : 
                config.type === 'prompt' ? "bg-purple-600 hover:bg-purple-700 shadow-purple-100" : "bg-slate-900 hover:bg-slate-800 shadow-slate-100"
              )}
            >
              {config.confirmText}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default CustomDialog;