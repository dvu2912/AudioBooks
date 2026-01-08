import React from 'react';

interface ReaderProps {
  text: string;
  onChange: (text: string) => void;
}

export const Reader: React.FC<ReaderProps> = ({ text, onChange }) => {
  return (
    <div className="flex flex-col h-full bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
      <div className="bg-slate-50 border-b border-slate-200 px-4 py-3 flex items-center justify-between">
        <h2 className="font-semibold text-slate-700 flex items-center gap-2">
          <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-indigo-600"><path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20"/></svg>
          Nội dung sách
        </h2>
        <span className="text-xs text-slate-500 font-medium bg-slate-200 px-2 py-1 rounded">
          {text.length} ký tự
        </span>
      </div>
      <textarea
        className="flex-1 w-full p-6 font-serif text-lg leading-loose text-slate-800 focus:outline-none resize-none bg-white"
        placeholder="Dán nội dung ebook của bạn vào đây hoặc tải lên file .txt..."
        value={text}
        onChange={(e) => onChange(e.target.value)}
        spellCheck={false}
      />
    </div>
  );
};
