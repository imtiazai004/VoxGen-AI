import { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Play, 
  Square, 
  Volume2, 
  Settings2, 
  Mic2, 
  Info,
  Waves,
  Zap,
  Globe,
  Sparkles,
  Download,
  XCircle
} from 'lucide-react';
import { generateSpeech, VoiceName } from './lib/gemini';
import { playPcmAudio, playBlobAudio, stopAllAudio, pcmToWav } from './lib/audio';

type Engine = 'gemini' | 'elevenlabs';

const GEMINI_VOICES: { name: VoiceName; label: string; description: string }[] = [
  { name: 'Puck', label: 'Puck', description: 'Energetic & Youthful' },
  { name: 'Charon', label: 'Charon', description: 'Deep & Authoritative' },
  { name: 'Kore', label: 'Kore', description: 'Direct & Clear' },
  { name: 'Fenrir', label: 'Fenrir', description: 'Narrative & Warm' },
  { name: 'Zephyr', label: 'Zephyr', description: 'Soft & Ethereal' },
];

const ELEVEN_VOICES = [
  { id: '21m00Tcm4lP38LNo39H5', label: 'Rachel', description: 'Soft & Professional' },
  { id: 'EXAV7i8R3U06shvX6xnY', label: 'Bella', description: 'Soft & Content' },
  { id: 'ErXwS77S2737S0Z7mP7J', label: 'Antoni', description: 'Well-rounded & Deep' },
  { id: 'nPczCjzI2devNBz1zWp9', label: 'Josh', description: 'Deep & Narrative' },
];

export default function App() {
  const [text, setText] = useState('Welcome to VoxGen. Experience natural sounding speech powered by neural networks.');
  const [engine, setEngine] = useState<Engine>('gemini');
  const [selectedVoice, setSelectedVoice] = useState<string>('Fenrir');
  const [status, setStatus] = useState<'idle' | 'generating' | 'playing'>('idle');
  const [error, setError] = useState<string | null>(null);
  const [generatedAudio, setGeneratedAudio] = useState<Blob | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  
  const handleGenerate = async () => {
    if (!text.trim() || status !== 'idle') return;

    try {
      setError(null);
      setGeneratedAudio(null);
      setStatus('generating');
      abortControllerRef.current = new AbortController();
      
      let finalBlob: Blob | null = null;

      if (engine === 'gemini') {
        const audioData = await generateSpeech(text, selectedVoice as VoiceName);
        finalBlob = pcmToWav(audioData);
        setGeneratedAudio(finalBlob);
        setStatus('playing');
        await playPcmAudio(audioData);
      } else {
        const response = await fetch('/api/tts/elevenlabs', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ text, voiceId: selectedVoice }),
          signal: abortControllerRef.current.signal
        });

        if (!response.ok) {
          const data = await response.json();
          throw new Error(data.error || 'ElevenLabs synthesis failed');
        }

        finalBlob = await response.blob();
        setGeneratedAudio(finalBlob);
        setStatus('playing');
        await playBlobAudio(finalBlob);
      }
      
      setStatus('idle');
    } catch (err: any) {
      if (err.name === 'AbortError') {
        console.log('Generation aborted');
      } else {
        console.error(err);
        setError(err instanceof Error ? err.message : 'An unknown error occurred');
      }
      setStatus('idle');
    } finally {
      abortControllerRef.current = null;
    }
  };

  const handleStop = () => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }
    stopAllAudio();
    setStatus('idle');
  };

  const handleDownload = () => {
    if (!generatedAudio) return;
    const url = URL.createObjectURL(generatedAudio);
    const a = document.createElement('a');
    a.href = url;
    a.download = `voxgen-speech-${engine}-${Date.now()}.${engine === 'gemini' ? 'wav' : 'mp3'}`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const voices = engine === 'gemini' ? GEMINI_VOICES : ELEVEN_VOICES.map(v => ({ name: v.id, label: v.label, description: v.description }));

  useEffect(() => {
    // Reset voice when engine changes
    setSelectedVoice(engine === 'gemini' ? 'Fenrir' : '21m00Tcm4lP38LNo39H5');
  }, [engine]);

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-[#F8F9FA] text-[#111827]">
      {/* Sidebar */}
      <aside className="w-full lg:w-[320px] bg-white border-b lg:border-r border-[#E5E7EB] flex flex-col p-8 shrink-0">
        <div className="logo flex items-center gap-3 mb-10">
          <div className="logo-icon w-8 h-8 bg-[#4F46E5] rounded-lg flex items-center justify-center shadow-lg shadow-indigo-500/20">
            <Volume2 className="text-white w-5 h-5" />
          </div>
          <span className="font-bold text-xl tracking-tight text-[#111827]">VoxGen AI</span>
        </div>
        
        <nav className="flex-1 space-y-8">
          <div>
            <div className="text-[11px] font-bold text-[#6B7280] uppercase tracking-wider mb-4 px-2">
              Synthesis Engine
            </div>
            <div className="flex bg-[#F3F4F6] p-1 rounded-xl mb-6">
              <button 
                onClick={() => setEngine('gemini')}
                className={`flex-1 py-2 text-[10px] font-bold uppercase tracking-wider rounded-lg transition-all ${engine === 'gemini' ? 'bg-white shadow-sm text-[#4F46E5]' : 'text-[#6B7280]'}`}
              >
                Gemini
              </button>
              <button 
                onClick={() => setEngine('elevenlabs')}
                className={`flex-1 py-2 text-[10px] font-bold uppercase tracking-wider rounded-lg transition-all ${engine === 'elevenlabs' ? 'bg-white shadow-sm text-[#4F46E5]' : 'text-[#6B7280]'}`}
              >
                ElevenLabs
              </button>
            </div>

            <div className="text-[11px] font-bold text-[#6B7280] uppercase tracking-wider mb-4 px-2">
              Voice Selection
            </div>
            <div className="space-y-1">
              {voices.map((voice) => (
                <button
                  key={voice.name}
                  onClick={() => setSelectedVoice(voice.name)}
                  className={`w-full text-left p-3 rounded-xl transition-all duration-200 group ${
                    selectedVoice === voice.name
                      ? 'bg-[#EEF2FF] text-[#4F46E5]'
                      : 'hover:bg-[#F3F4F6] text-[#6B7280]'
                  }`}
                >
                  <div className="font-semibold text-sm">
                    {voice.label}
                  </div>
                  <div className="text-[11px] opacity-70 font-medium">
                    {voice.description}
                  </div>
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="text-[11px] font-bold text-[#6B7280] uppercase tracking-wider mb-4 px-2">
              Engine Specs
            </div>
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs px-2">
                <span className="text-[#6B7280]">Sampling Rate</span>
                <span className="font-semibold">24.0 kHz</span>
              </div>
              <div className="flex items-center justify-between text-xs px-2">
                <span className="text-[#6B7280]">Model Variant</span>
                <span className="font-semibold">Neural-3.1</span>
              </div>
            </div>
          </div>
        </nav>

        <div className="mt-auto pt-6 border-t border-[#E5E7EB] space-y-3">
          <div className="flex items-center justify-between px-2">
            <span className="text-[10px] uppercase font-bold text-[#6B7280] tracking-widest">Status</span>
            <div className="flex gap-1">
              {[1, 2, 3].map((i) => (
                <motion.div
                  key={i}
                  animate={{
                    opacity: status !== 'idle' ? [0.3, 1, 0.3] : 0.3
                  }}
                  transition={{ duration: 0.8, repeat: Infinity, delay: i * 0.1 }}
                  className={`w-1 h-3 rounded-full ${
                    status === 'idle' ? 'bg-[#9CA3AF]' : 'bg-[#4F46E5]'
                  }`}
                />
              ))}
            </div>
          </div>
          <div className="px-2 text-[11px] text-[#6B7280] font-medium italic">
            {status === 'idle' ? 'System ready' : status === 'generating' ? 'Computing neural paths...' : 'Streaming output...'}
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 flex flex-col p-6 lg:p-12 relative max-w-5xl mx-auto w-full">
        {/* Badge */}
        <div className="absolute top-6 lg:top-12 right-6 lg:right-12">
          <span className="bg-[#FEF3C7] text-[#92400E] px-4 py-1.5 rounded-full text-[11px] font-bold uppercase tracking-wider shadow-sm">
            Standard Engine
          </span>
        </div>

        <div className="flex-1 flex flex-col bg-white rounded-[24px] border border-[#E5E7EB] shadow-sm overflow-hidden mb-8">
          <div className="px-8 py-6 border-b border-[#E5E7EB] flex items-center justify-between">
            <h2 className="text-base font-semibold text-[#111827]">Text Input</h2>
            <span className="text-xs text-[#6B7280] font-medium">
              {text.length.toLocaleString()} / 25,000 characters
            </span>
          </div>

          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            maxLength={25000}
            placeholder="Start typing or paste your text here..."
            className="flex-1 p-8 text-lg md:text-xl font-normal leading-relaxed text-[#111827] placeholder-[#D1D5DB] focus:outline-none resize-none"
          />
        </div>

        {/* Toolbar */}
        <div className="bg-white border border-[#E5E7EB] rounded-full p-2 pr-2 pl-6 shadow-xl flex flex-col sm:flex-row items-center gap-4 w-fit mx-auto animate-in fade-in slide-in-from-bottom-4 duration-700">
          <div className="flex items-center gap-4 border-b sm:border-b-0 sm:border-r border-[#E5E7EB] pb-2 sm:pb-0 pr-6">
            <div className="w-8 h-8 rounded-full bg-[#EEF2FF] flex items-center justify-center font-bold text-[10px] text-[#4F46E5]">
              {engine === 'gemini' ? <Sparkles className="w-4 h-4" /> : <Globe className="w-4 h-4" />}
            </div>
            <div className="flex flex-col">
              <span className="text-[13px] font-bold">{voices.find(v => v.name === selectedVoice)?.label} ({engine === 'gemini' ? 'Neural' : 'Turbo'})</span>
              <span className="text-[11px] text-[#6B7280] font-medium capitalize">{voices.find(v => v.name === selectedVoice)?.description.split(' & ')[0]}</span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <AnimatePresence>
              {generatedAudio && status === 'idle' && (
                <motion.button
                  initial={{ opacity: 0, scale: 0.8 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.8 }}
                  onClick={handleDownload}
                  className="p-3 bg-emerald-50 text-emerald-600 rounded-full hover:bg-emerald-100 transition-colors shadow-sm"
                  title="Download Recording"
                >
                  <Download className="w-4 h-4" />
                </motion.button>
              )}
            </AnimatePresence>
            
            <button
              onClick={status === 'idle' ? handleGenerate : handleStop}
              className={`py-3 px-8 rounded-full font-bold text-sm tracking-wide transition-all duration-300 flex items-center gap-2 group ${
                status === 'idle'
                  ? 'bg-[#4F46E5] text-white hover:bg-[#4338CA] hover:shadow-lg hover:shadow-indigo-500/20'
                  : 'bg-red-500 text-white hover:bg-red-600 shadow-lg shadow-red-500/20'
              }`}
            >
              <AnimatePresence mode="wait">
                {status === 'idle' ? (
                  <motion.div
                    key="idle"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    className="flex items-center gap-2"
                  >
                    <Play className="w-4 h-4 fill-current" />
                    <span>Generate Audio</span>
                  </motion.div>
                ) : (
                  <motion.div
                    key="active"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    className="flex items-center gap-3"
                  >
                    {status === 'generating' ? (
                      <div className="w-3 h-3 border-2 border-current border-t-transparent rounded-full animate-spin" />
                    ) : (
                      <Waves className="w-4 h-4 animate-pulse" />
                    )}
                    <span>Stop Sequence</span>
                  </motion.div>
                )}
              </AnimatePresence>
            </button>
          </div>
        </div>

        {error && (
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            className="mt-6 p-4 bg-red-50 text-red-600 rounded-2xl border border-red-100 text-xs font-semibold flex items-center gap-3 w-fit mx-auto"
          >
            <Info className="w-4 h-4 text-red-400" />
            {error}
          </motion.div>
        )}

        <div className="mt-8 text-center">
          <p className="text-[12px] text-[#6B7280] font-medium">Generated audio will playback automatically through the neural bridge.</p>
        </div>
      </main>
    </div>
  );
}

