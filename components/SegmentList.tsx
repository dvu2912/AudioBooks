import React, { useRef, useEffect } from 'react';
import { Segment } from '../types';
import { Button } from './Button';

interface SegmentListProps {
  segments: Segment[];
  onGenerate: (id: string) => void;
  onPlay: (segment: Segment) => void;
  onStop: () => void;
  onUpdateText: (id: string, newText: string) => void;
  currentlyPlayingId: string | null;
  currentTime?: number;
  duration?: number;
  onSeek?: (time: number) => void;
}

export const SegmentList: React.FC<SegmentListProps> = ({ 
  segments, 
  onGenerate, 
  onPlay,
  onStop,
  onUpdateText,
  currentlyPlayingId,
  currentTime = 0,
  duration = 0,
  onSeek
}) => {
  const playingRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (playingRef.current) {
      playingRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [currentlyPlayingId]);

  const handleDownloadSingle = (segment: Segment, e: React.MouseEvent) => {
    e.stopPropagation();
    if (segment.audioUrl) {
      const a = document.createElement('a');
      a.href = segment.audioUrl;
      a.download = `phan-${segment.index + 1}.wav`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    }
  };

  return (
    <div className="flex flex-col gap-4">
      {segments.map((segment) => {
        const isPlaying = currentlyPlayingId === segment.id;
        
        return (
          <div 
            key={segment.id} 
            ref={isPlaying ? playingRef : null}
            className={`p-4 rounded-lg border transition-all duration-300 relative overflow-hidden ${
              isPlaying 
                ? 'bg-indigo-50 border-indigo-500 shadow-md ring-1 ring-indigo-500 scale-[1.01] z-10' 
                : segment.status === 'success' 
                  ? 'bg-white border-green-200 shadow-sm hover:shadow-md' 
                  : segment.status === 'error' 
                    ? 'bg-red-50 border-red-200' 
                    : 'bg-white border-slate-200 hover:border-indigo-200'
            }`}
          >
            {isPlaying && (
              <div className="absolute bottom-0 left-0 w-full h-2 group cursor-pointer z-20">
                <input
                  type="range"
                  min={0}
                  max={duration || 100}
                  value={currentTime}
                  onChange={(e) => onSeek && onSeek(Number(e.target.value))}
                  className="w-full h-full absolute inset-0 opacity-0 cursor-pointer z-30"
                />
                <div className="absolute inset-0 bg-indigo-200/50">
                   <div 
                      className="h-full bg-indigo-600 transition-all duration-100 ease-linear"
                      style={{ width: `${duration > 0 ? (currentTime / duration) * 100 : 0}%` }}
                    />
                </div>
              </div>
            )}

            <div className="flex items-center justify-between mb-2">
              <span className={`text-xs font-bold uppercase tracking-wider transition-colors ${
                  isPlaying ? 'text-indigo-700' : 
                  segment.status === 'success' ? 'text-green-700' : 'text-slate-500'
              }`}>
                Phần {segment.index + 1}
              </span>
              <div className="flex items-center gap-2">
                 {segment.status === 'transforming' && (
                   <div className="flex items-center gap-2">
                      <div className="w-2 h-2 bg-purple-500 rounded-full animate-pulse"></div>
                      <span className="text-xs text-purple-600 font-medium italic">Đang chuyển ngữ...</span>
                   </div>
                 )}
                 {segment.status === 'loading' && (
                   <div className="flex items-center gap-2">
                      <div className="flex gap-1">
                          <div className="w-1 h-1 bg-indigo-500 rounded-full animate-bounce [animation-delay:-0.3s]"></div>
                          <div className="w-1 h-1 bg-indigo-500 rounded-full animate-bounce [animation-delay:-0.15s]"></div>
                          <div className="w-1 h-1 bg-indigo-500 rounded-full animate-bounce"></div>
                      </div>
                      <span className="text-xs text-indigo-600 font-medium">Đang tạo audio</span>
                   </div>
                 )}
                 {segment.status === 'error' && (
                   <span className="text-xs text-red-600 font-medium flex items-center gap-1">
                      <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
                      Lỗi
                   </span>
                 )}
                 {segment.status === 'success' && !segment.audioUrl && (
                     <span className="text-xs text-green-600 font-medium animate-pulse">Đang tải...</span>
                 )}
              </div>
            </div>
            
            <textarea
              className={`w-full text-sm font-serif leading-relaxed resize-y min-h-[80px] p-2 rounded bg-transparent focus:bg-white focus:ring-2 focus:ring-indigo-100 outline-none border border-transparent focus:border-indigo-200 transition-colors ${
                  segment.status === 'success' ? 'text-slate-700' : 'text-slate-800'
              } ${segment.status === 'transforming' ? 'opacity-50' : ''}`}
              value={segment.text}
              onChange={(e) => onUpdateText(segment.id, e.target.value)}
              disabled={segment.status === 'loading' || segment.status === 'transforming'}
            />
            
            <div className="flex items-center justify-between mt-3 mb-1">
              <div className="flex items-center gap-2">
                  {segment.status !== 'success' && (
                  <Button 
                      variant="outline" 
                      onClick={() => onGenerate(segment.id)}
                      isLoading={segment.status === 'loading' || segment.status === 'transforming'}
                      className="text-xs py-1.5 px-3 h-8"
                  >
                      {segment.status === 'error' ? 'Thử lại' : 'Tạo Audio'}
                  </Button>
                  )}

                  {segment.status === 'success' && segment.audioUrl && (
                  <>
                      {isPlaying ? (
                        <div className="flex gap-2">
                           <button
                             className="flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-medium bg-red-50 text-red-600 hover:bg-red-100 transition-colors"
                             onClick={(e) => { e.stopPropagation(); onStop(); }}
                           >
                             <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="currentColor" stroke="none"><rect x="6" y="6" width="12" height="12" rx="1"/></svg>
                             Dừng
                           </button>
                           <button
                              disabled
                              className="flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-medium bg-indigo-600 text-white shadow-md"
                            >
                                <div className="flex items-end gap-0.5 h-3 mr-0.5">
                                    <div className="w-0.5 bg-white/90 rounded-full animate-[pulse_0.6s_infinite] h-2"></div>
                                    <div className="w-0.5 bg-white/90 rounded-full animate-[pulse_0.8s_infinite] h-3"></div>
                                    <div className="w-0.5 bg-white/90 rounded-full animate-[pulse_1.0s_infinite] h-1.5"></div>
                                </div>
                                Đang phát
                           </button>
                        </div>
                      ) : (
                        <button
                          onClick={() => onPlay(segment)}
                          className="flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-medium bg-indigo-50 text-indigo-700 hover:bg-indigo-100 hover:shadow-sm transition-all"
                        >
                          <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><polygon points="5 3 19 12 5 21 5 3"/></svg>
                          Nghe
                        </button>
                      )}

                      <button 
                        onClick={(e) => handleDownloadSingle(segment, e)}
                        className="p-1.5 rounded-full text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 transition-colors"
                        title="Tải đoạn này"
                      >
                        <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
                      </button>
                  </>
                  )}
              </div>
              
              <div className="flex items-center gap-3">
                 {isPlaying && (
                    <span className="text-xs font-mono text-indigo-600">
                       {formatTime(currentTime)} / {formatTime(duration)}
                    </span>
                 )}
                 <span className="text-xs text-slate-400">
                    {segment.text.length} ký tự
                 </span>
              </div>
            </div>

            {segment.error && (
              <div className="mt-2 text-xs text-red-500 bg-red-50 p-2 rounded">{segment.error}</div>
            )}
          </div>
        );
      })}
    </div>
  );
};

// Helper for formatting time (mm:ss)
const formatTime = (seconds: number) => {
  if (!seconds || isNaN(seconds)) return "00:00";
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
};