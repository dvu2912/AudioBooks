import React, { useState, useRef, useEffect } from 'react';
import { VoiceName, Segment, VoiceDetails, Project, AmbienceConfig } from './types';
import { generateSpeechFromText, transformTextToSouthernStyle } from './services/geminiService';
import { saveProject, loadProjects, deleteProject } from './services/db';
import { readFileContent } from './utils/fileUtils';
import { splitTextByLength } from './utils/textUtils';
import { mergeAudioSegments } from './utils/audioUtils';
import { Button } from './components/Button';
import { Reader } from './components/Reader';
import { SegmentList } from './components/SegmentList';

// Ambience Audio Assets (Public reliable URLs)
const AMBIENCE_URLS = {
  rain: 'https://cdn.pixabay.com/audio/2022/07/04/audio_34d193184f.mp3', // Rain with thunder
  cafe: 'https://cdn.pixabay.com/audio/2021/08/25/audio_73229b1d7d.mp3', // Coffee shop
  night: 'https://cdn.pixabay.com/audio/2021/09/06/audio_0c94662d51.mp3', // Crickets
};

export default function App() {
  // --- STATE ---
  const [view, setView] = useState<'library' | 'editor'>('library');
  const [projects, setProjects] = useState<Project[]>([]);
  const [currentProjectId, setCurrentProjectId] = useState<string | null>(null);

  // Editor State
  const [text, setText] = useState<string>("");
  const [voice, setVoice] = useState<VoiceName>(VoiceName.Kore);
  const [segments, setSegments] = useState<Segment[]>([]);
  const [isProcessMode, setIsProcessMode] = useState<boolean>(false);
  const [isBatchGenerating, setIsBatchGenerating] = useState<boolean>(false);
  
  // Feature States - ENABLE SOUTHERN STYLE BY DEFAULT
  const [useSouthernStyle, setUseSouthernStyle] = useState<boolean>(true);
  const [isMultiSpeaker, setIsMultiSpeaker] = useState<boolean>(false);
  
  // Ambience State
  const [ambience, setAmbience] = useState<AmbienceConfig>({ type: 'none', volume: 0.3 });

  // Player State
  const [currentSegmentId, setCurrentSegmentId] = useState<string | null>(null);
  const [playbackSpeed, setPlaybackSpeed] = useState<number>(1.0);
  const [autoPlay, setAutoPlay] = useState<boolean>(true);
  const [currentTime, setCurrentTime] = useState<number>(0);
  const [duration, setDuration] = useState<number>(0);
  
  // Refs
  const audioPlayerRef = useRef<HTMLAudioElement>(null);
  const bgAudioRef = useRef<HTMLAudioElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const shouldStopGenerationRef = useRef<boolean>(false);

  // --- EFFECTS ---

  // Load Library on Mount
  useEffect(() => {
    loadLibrary();
  }, []);

  // Sync Ambience Playback
  useEffect(() => {
    if (bgAudioRef.current) {
      if (currentSegmentId && ambience.type !== 'none') {
        bgAudioRef.current.play().catch(() => {});
      } else {
        bgAudioRef.current.pause();
      }
    }
  }, [currentSegmentId, ambience.type]);

  // Update Ambience Volume
  useEffect(() => {
    if (bgAudioRef.current) {
      bgAudioRef.current.volume = ambience.volume;
    }
  }, [ambience.volume]);

  // Speed
  useEffect(() => {
    if (audioPlayerRef.current) {
      audioPlayerRef.current.playbackRate = playbackSpeed;
    }
  }, [playbackSpeed]);

  // Auto-Save current project when data changes
  useEffect(() => {
    if (currentProjectId && view === 'editor') {
      const proj: Project = {
        id: currentProjectId,
        title: text.substring(0, 30) + (text.length > 30 ? '...' : '') || 'Dự án mới',
        text,
        segments,
        lastModified: Date.now(),
        voice,
        useSouthernStyle,
        isMultiSpeaker
      };
      saveProject(proj);
    }
  }, [text, segments, voice, useSouthernStyle, isMultiSpeaker]);


  // --- HANDLERS ---

  const loadLibrary = async () => {
    const list = await loadProjects();
    setProjects(list);
  };

  const createNewProject = () => {
    const id = `proj-${Date.now()}`;
    setCurrentProjectId(id);
    setText("");
    setSegments([]);
    setVoice(VoiceName.Kore);
    setUseSouthernStyle(true); // Default True
    setIsMultiSpeaker(false);
    setIsProcessMode(false);
    setView('editor');
  };

  const openProject = (p: Project) => {
    setCurrentProjectId(p.id);
    setText(p.text);
    setSegments(p.segments); 
    setVoice(p.voice);
    setUseSouthernStyle(p.useSouthernStyle);
    setIsMultiSpeaker(p.isMultiSpeaker);
    setIsProcessMode(p.segments.length > 0);
    setView('editor');
  };

  const handleDeleteProject = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (window.confirm("Xóa dự án này?")) {
      await deleteProject(id);
      loadLibrary();
    }
  };

  const handleFileUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    try {
      const content = await readFileContent(file);
      setText(content);
      if (isProcessMode) {
        if(window.confirm("Tải file mới sẽ xóa các đoạn audio hiện tại. Tiếp tục?")) {
           setSegments([]);
           setIsProcessMode(false);
        }
      }
    } catch (e) {
      alert("Lỗi đọc file");
    }
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleSplitText = () => {
    if (!text.trim()) return;
    const chunks = splitTextByLength(text, 3000);
    const newSegments: Segment[] = chunks.map((chunk, index) => ({
      id: `seg-${Date.now()}-${index}`,
      index,
      text: chunk,
      status: 'idle'
    }));
    setSegments(newSegments);
    setIsProcessMode(true);
  };

  const handleReset = () => {
    if (window.confirm("Làm lại sẽ xóa hết các đoạn audio đã tạo. Bạn chắc chứ?")) {
      setSegments([]);
      setIsProcessMode(false);
      setCurrentSegmentId(null);
    }
  };

  const handleUpdateSegmentText = (id: string, newText: string) => {
    setSegments(prev => prev.map(s => {
      if (s.id === id) {
        if (s.audioUrl) URL.revokeObjectURL(s.audioUrl);
        return { ...s, text: newText, status: 'idle', audioUrl: undefined, pcmData: undefined };
      }
      return s;
    }));
  };

  const handleGenerateSegment = async (segmentId: string) => {
    const segment = segments.find(s => s.id === segmentId);
    if (!segment) return;

    try {
      let textToRead = segment.text;

      // Force Style Transformation if enabled (default true now)
      if (useSouthernStyle) {
         setSegments(prev => prev.map(s => s.id === segmentId ? { ...s, status: 'transforming', error: undefined } : s));
         textToRead = await transformTextToSouthernStyle(segment.text);
         // Update the displayed text to the transformed version so user sees "Dìa" instead of "Về"
         setSegments(prev => prev.map(s => s.id === segmentId ? { ...s, text: textToRead } : s));
      }

      setSegments(prev => prev.map(s => s.id === segmentId ? { ...s, status: 'loading', error: undefined } : s));
      
      const { wavBlob, pcmData } = await generateSpeechFromText(textToRead, voice, isMultiSpeaker);
      const url = URL.createObjectURL(wavBlob);
      
      setSegments(prev => prev.map(s => s.id === segmentId ? { 
        ...s, 
        status: 'success', 
        audioUrl: url,
        pcmData: pcmData
      } : s));
      
      return { success: true };
    } catch (err: any) {
      setSegments(prev => prev.map(s => s.id === segmentId ? { 
        ...s, 
        status: 'error', 
        error: err.message || "Lỗi xử lý"
      } : s));
      return { success: false };
    }
  };

  const handleStopGeneration = () => {
    shouldStopGenerationRef.current = true;
    setIsBatchGenerating(false);
  };

  const handleGenerateAll = async () => {
    setIsBatchGenerating(true);
    shouldStopGenerationRef.current = false;
    
    const pendingSegments = segments.filter(s => s.status !== 'success');
    // If southern style is on, we do 2 API calls per segment, so keep concurrency low
    const CONCURRENCY_LIMIT = useSouthernStyle ? 1 : 2; 

    for (let i = 0; i < pendingSegments.length; i += CONCURRENCY_LIMIT) {
      if (shouldStopGenerationRef.current) break;
      const batch = pendingSegments.slice(i, i + CONCURRENCY_LIMIT);
      await Promise.all(batch.map(async (seg) => {
        if (shouldStopGenerationRef.current) return;
        await handleGenerateSegment(seg.id);
      }));
      if (i + CONCURRENCY_LIMIT < pendingSegments.length) {
         await new Promise(resolve => setTimeout(resolve, 300));
      }
    }
    setIsBatchGenerating(false);
  };

  // --- PLAYBACK ---

  const handlePlaySegment = (segment: Segment) => {
    if (audioPlayerRef.current && segment.audioUrl) {
      setCurrentSegmentId(segment.id);
      audioPlayerRef.current.src = segment.audioUrl;
      audioPlayerRef.current.playbackRate = playbackSpeed;
      audioPlayerRef.current.play();
    }
  };

  const handleStopPlayback = () => {
    if (audioPlayerRef.current) {
      audioPlayerRef.current.pause();
      audioPlayerRef.current.currentTime = 0;
    }
    setCurrentSegmentId(null);
  };

  const handleAudioEnded = () => {
    if (!autoPlay || !currentSegmentId) {
      setCurrentSegmentId(null);
      return;
    }
    const currentIndex = segments.findIndex(s => s.id === currentSegmentId);
    if (currentIndex !== -1 && currentIndex < segments.length - 1) {
      const nextSegment = segments[currentIndex + 1];
      if (nextSegment.status === 'success' && nextSegment.audioUrl) {
        handlePlaySegment(nextSegment);
      } else {
        setCurrentSegmentId(null);
      }
    } else {
      setCurrentSegmentId(null);
    }
  };

  const handleSeek = (time: number) => {
    if (audioPlayerRef.current) {
      audioPlayerRef.current.currentTime = time;
      setCurrentTime(time);
    }
  };

  const handleAudioTimeUpdate = () => {
    if (audioPlayerRef.current) {
      setCurrentTime(audioPlayerRef.current.currentTime);
    }
  };

  const handleDownloadFullAudio = () => {
    const successSegments = segments.filter(s => s.status === 'success' && s.pcmData);
    if (successSegments.length === 0) return;
    successSegments.sort((a, b) => a.index - b.index);
    const allPcm = successSegments.map(s => s.pcmData!);
    const mergedBlob = mergeAudioSegments(allPcm);
    const url = URL.createObjectURL(mergedBlob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `sach-noi-nam-bo-${Date.now()}.wav`; 
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const completedCount = segments.filter(s => s.status === 'success').length;
  const progress = segments.length > 0 ? (completedCount / segments.length) * 100 : 0;

  // --- RENDER ---

  if (view === 'library') {
    return (
      <div className="min-h-screen bg-slate-100 flex flex-col items-center pt-10 px-4">
        <div className="max-w-4xl w-full">
           <div className="flex items-center justify-between mb-8">
             <h1 className="text-3xl font-bold text-slate-800 flex items-center gap-3">
               <div className="w-10 h-10 bg-indigo-600 rounded-xl flex items-center justify-center text-white text-xl font-bold shadow-lg">E</div>
               Thư viện Sách nói Nam Bộ
             </h1>
             <Button onClick={createNewProject} className="shadow-indigo-200 shadow-lg">
                <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
                Tạo Dự Án Mới
             </Button>
           </div>
           
           <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {projects.map(p => (
                <div key={p.id} onClick={() => openProject(p)} className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200 hover:shadow-md hover:border-indigo-300 transition-all cursor-pointer group relative">
                   <h3 className="font-bold text-lg text-slate-800 mb-2 line-clamp-2 min-h-[3.5rem]">{p.title || 'Chưa có tiêu đề'}</h3>
                   <div className="text-sm text-slate-500 mb-4 flex flex-col gap-1">
                      <span>{new Date(p.lastModified).toLocaleDateString('vi-VN')}</span>
                      <span className="text-xs bg-slate-100 px-2 py-1 rounded w-fit text-slate-600">{VoiceDetails[p.voice].label}</span>
                   </div>
                   <div className="flex items-center justify-between pt-4 border-t border-slate-100">
                      <span className="text-xs font-medium text-indigo-600 bg-indigo-50 px-2 py-1 rounded-full">{p.segments.length} đoạn</span>
                      <button 
                        onClick={(e) => handleDeleteProject(p.id, e)}
                        className="p-2 text-slate-400 hover:text-red-500 hover:bg-red-50 rounded-full transition-colors opacity-0 group-hover:opacity-100"
                      >
                         <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
                      </button>
                   </div>
                </div>
              ))}
              {projects.length === 0 && (
                <div className="col-span-full text-center py-20 text-slate-400 italic">
                  Chưa có dự án nào. Hãy tạo mới ngay!
                </div>
              )}
           </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-100 flex flex-col">
      <audio 
        ref={audioPlayerRef} 
        onEnded={handleAudioEnded} 
        onTimeUpdate={handleAudioTimeUpdate}
        onLoadedMetadata={(e) => setDuration(e.currentTarget.duration)}
        className="hidden" 
      />
      <audio 
        ref={bgAudioRef} 
        loop 
        src={ambience.type !== 'none' && ambience.type !== 'custom' ? AMBIENCE_URLS[ambience.type as keyof typeof AMBIENCE_URLS] : undefined}
        className="hidden" 
      />

      {/* Header */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-20 shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button onClick={() => { loadLibrary(); setView('library'); }} className="p-2 hover:bg-slate-100 rounded-lg text-slate-600">
               <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M19 12H5"/><path d="M12 19l-7-7 7-7"/></svg>
            </button>
            <h1 className="text-lg font-bold text-slate-800 line-clamp-1 max-w-[200px] sm:max-w-md">{text.substring(0, 30) || 'Dự án mới'}</h1>
          </div>
          <div className="flex items-center gap-3">
             <input
              type="file"
              ref={fileInputRef}
              onChange={handleFileUpload}
              className="hidden"
              accept=".txt,.md,.pdf"
            />
            <Button 
              variant="outline" 
              onClick={() => fileInputRef.current?.click()}
              className="text-sm"
            >
              <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>
              <span className="hidden sm:inline">Nhập PDF/TXT</span>
            </Button>
            {isProcessMode && (
              <Button variant="outline" onClick={handleReset} className="text-sm text-red-600 border-red-200 hover:bg-red-50">
                 <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/></svg>
              </Button>
            )}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-6 gap-6 flex flex-col lg:flex-row h-[calc(100vh-64px)] overflow-hidden">
        
        {/* Left Column: Config */}
        <div className="w-full lg:w-80 flex-shrink-0 flex flex-col gap-6 overflow-y-auto pb-20 lg:pb-6 custom-scrollbar pr-2">
          
          <div className="bg-white p-5 rounded-xl shadow-sm border border-slate-200">
            {/* Voices */}
            <div className="mb-6">
              <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-3">Giọng đọc Nam Bộ</label>
              <div className="space-y-2">
                {Object.values(VoiceName).map((v) => {
                  const detail = VoiceDetails[v];
                  const isSelected = voice === v;
                  return (
                    <label key={v} className={`flex items-start p-3 rounded-lg border cursor-pointer transition-all ${isSelected ? 'border-indigo-600 bg-indigo-50 ring-1 ring-indigo-600' : 'border-slate-200 hover:border-indigo-300'}`}>
                      <div className="flex items-center h-5 mt-0.5">
                        <input 
                          type="radio" 
                          name="voice" 
                          value={v} 
                          checked={isSelected} 
                          onChange={() => setVoice(v)}
                          disabled={isBatchGenerating}
                          className="h-4 w-4 text-indigo-600 focus:ring-indigo-500 border-gray-300"
                        />
                      </div>
                      <div className="ml-3 w-full">
                        <div className="font-medium text-slate-800 text-sm flex items-center justify-between">
                          <span>{detail.label}</span>
                          <span className={`text-[10px] px-1.5 py-0.5 rounded font-bold uppercase tracking-wide border bg-orange-50 text-orange-700 border-orange-100`}>
                            {detail.region}
                          </span>
                        </div>
                        <div className="text-xs text-slate-500 mt-1 leading-snug">{detail.description}</div>
                      </div>
                    </label>
                  );
                })}
              </div>
            </div>

            {/* Features */}
            <div className="space-y-3 mb-6">
               <label className="flex items-start gap-3 p-3 rounded-lg border border-indigo-200 bg-indigo-50 cursor-pointer transition-colors">
                  <input type="checkbox" checked={useSouthernStyle} onChange={(e) => setUseSouthernStyle(e.target.checked)} disabled={isBatchGenerating} className="mt-1 h-4 w-4 text-indigo-600 rounded border-gray-300" />
                  <div>
                    <span className="font-semibold text-sm text-indigo-900">Chuyển Ngữ Nam Bộ (Khuyên dùng)</span>
                    <p className="text-xs text-indigo-700">Tự động sửa từ vựng và cách phát âm (về → dìa) để giọng đọc giống miền Nam nhất.</p>
                  </div>
               </label>
               
               <label className="flex items-start gap-3 p-3 rounded-lg border border-slate-200 cursor-pointer hover:border-indigo-300 transition-colors bg-slate-50">
                  <input type="checkbox" checked={isMultiSpeaker} onChange={(e) => setIsMultiSpeaker(e.target.checked)} disabled={isBatchGenerating} className="mt-1 h-4 w-4 text-indigo-600 rounded border-gray-300" />
                  <div>
                    <span className="font-semibold text-sm text-slate-800">Đọc Phân Vai (Beta)</span>
                    <p className="text-xs text-slate-500">Tự động đổi giọng cho lời thoại nhân vật.</p>
                  </div>
               </label>
            </div>

            {/* Ambience Controls */}
            {isProcessMode && (
              <div className="mb-6 border-t border-slate-100 pt-4">
                 <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-3">Nhạc nền (Ambience)</label>
                 <select 
                    value={ambience.type} 
                    onChange={(e) => setAmbience({...ambience, type: e.target.value as any})}
                    className="w-full text-sm p-2 border border-slate-300 rounded-lg mb-2 focus:ring-2 focus:ring-indigo-200 outline-none"
                 >
                    <option value="none">Không có</option>
                    <option value="rain">Tiếng Mưa (Rain)</option>
                    <option value="cafe">Quán Cafe (Cafe)</option>
                    <option value="night">Đêm Hè (Night)</option>
                 </select>
                 {ambience.type !== 'none' && (
                   <input 
                      type="range" 
                      min="0" max="1" step="0.1" 
                      value={ambience.volume} 
                      onChange={(e) => setAmbience({...ambience, volume: parseFloat(e.target.value)})}
                      className="w-full h-2 bg-slate-200 rounded-lg appearance-none cursor-pointer" 
                   />
                 )}
              </div>
            )}

            {!isProcessMode ? (
              <Button onClick={handleSplitText} className="w-full justify-center" disabled={!text.trim()}>
                Phân tích & Chia đoạn
              </Button>
            ) : (
              <div className="space-y-3">
                 <div className="flex items-center justify-between text-sm text-slate-600 mb-1">
                   <span>Tiến độ</span>
                   <span className="font-bold">{Math.round(progress)}%</span>
                 </div>
                 <div className="w-full bg-slate-100 rounded-full h-2.5 overflow-hidden">
                    <div className="bg-indigo-600 h-2.5 rounded-full transition-all duration-500" style={{ width: `${progress}%` }}></div>
                 </div>
                 
                 {isBatchGenerating ? (
                   <Button variant="danger" onClick={handleStopGeneration} className="w-full justify-center mt-4">Dừng tạo</Button>
                 ) : (
                   <Button 
                     onClick={handleGenerateAll} 
                     className="w-full justify-center mt-4"
                     disabled={completedCount === segments.length}
                   >
                     {completedCount === segments.length ? 'Đã hoàn tất' : 'Tạo Audio Tất Cả'}
                   </Button>
                 )}

                 {completedCount > 0 && !isBatchGenerating && (
                   <Button variant="secondary" onClick={handleDownloadFullAudio} className="w-full justify-center">
                     <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="mr-2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
                     Tải Audio Trọn Bộ
                   </Button>
                 )}
              </div>
            )}
          </div>
        </div>

        {/* Right Column: Content */}
        <div className="flex-1 flex flex-col h-full pb-6 overflow-hidden">
          {isProcessMode ? (
             <div className="bg-white rounded-xl shadow-sm border border-slate-200 flex flex-col h-full overflow-hidden">
                <div className="bg-slate-50 border-b border-slate-200 px-4 py-3 flex items-center justify-between">
                  <h2 className="font-semibold text-slate-700">Danh sách phân đoạn</h2>
                  <div className="flex items-center gap-3">
                     <label className="flex items-center cursor-pointer select-none text-xs text-slate-600">
                        <input type="checkbox" checked={autoPlay} onChange={(e) => setAutoPlay(e.target.checked)} className="mr-2" />
                        Tự động phát tiếp
                     </label>
                  </div>
                </div>
                <div className="flex-1 overflow-y-auto p-4 bg-slate-50/50 custom-scrollbar">
                  <SegmentList 
                    segments={segments} 
                    onGenerate={handleGenerateSegment}
                    onPlay={handlePlaySegment}
                    onStop={handleStopPlayback}
                    onUpdateText={handleUpdateSegmentText}
                    currentlyPlayingId={currentSegmentId}
                    currentTime={currentTime}
                    duration={duration}
                    onSeek={handleSeek}
                  />
                </div>
             </div>
          ) : (
            <Reader text={text} onChange={setText} />
          )}
        </div>

      </main>
    </div>
  );
}