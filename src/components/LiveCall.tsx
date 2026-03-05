import React, { useState, useRef, useEffect, useCallback } from 'react';
import { Mic, MicOff, Video, VideoOff, PhoneOff, Loader2, Sparkles, Volume2 } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { GoogleGenAI, Modality, LiveServerMessage } from "@google/genai";

interface LiveCallProps {
  onClose: () => void;
  isPremium: boolean;
}

export default function LiveCall({ onClose, isPremium }: LiveCallProps) {
  const [isActive, setIsActive] = useState(false);
  const [isMicOn, setIsMicOn] = useState(true);
  const [isVideoOn, setIsVideoOn] = useState(false);
  const [status, setStatus] = useState<'connecting' | 'active' | 'error'>('connecting');
  const [transcript, setTranscript] = useState('');
  
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const sessionRef = useRef<any>(null);
  const audioQueue = useRef<Int16Array[]>([]);
  const isPlaying = useRef(false);

  const SYSTEM_INSTRUCTION = `You are "Mindoras AI", a friendly and helpful assistant. You are in a LIVE CALL with the user. 
  Keep your responses short, conversational, and natural. 
  Your owner is Rahim Khan. 
  Help with education, business, and freelancing.`;

  const startCall = useCallback(async () => {
    try {
      setStatus('connecting');
      
      // 1. Setup Audio Context
      audioContextRef.current = new AudioContext({ sampleRate: 24000 });
      
      // 2. Get Media Stream
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: true,
        video: isVideoOn
      });
      streamRef.current = stream;
      if (videoRef.current) videoRef.current.srcObject = stream;

      // 3. Connect to Live API
      const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
      const session = await ai.live.connect({
        model: "gemini-2.5-flash-native-audio-preview-09-2025",
        config: {
          responseModalities: [Modality.AUDIO],
          speechConfig: {
            voiceConfig: { prebuiltVoiceConfig: { voiceName: "Zephyr" } },
          },
          systemInstruction: SYSTEM_INSTRUCTION,
        },
        callbacks: {
          onopen: () => {
            setStatus('active');
            setIsActive(true);
            startAudioStreaming(session);
            if (isVideoOn) startVideoStreaming(session);
          },
          onmessage: async (message: LiveServerMessage) => {
            if (message.serverContent?.modelTurn?.parts[0]?.inlineData) {
              const base64Audio = message.serverContent.modelTurn.parts[0].inlineData.data;
              if (base64Audio) {
                const binary = atob(base64Audio);
                const bytes = new Uint8Array(binary.length);
                for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
                const pcmData = new Int16Array(bytes.buffer);
                audioQueue.current.push(pcmData);
                playNextInQueue();
              }
            }
            
            if (message.serverContent?.interrupted) {
              audioQueue.current = [];
              isPlaying.current = false;
            }

            if (message.serverContent?.modelTurn?.parts[0]?.text) {
              setTranscript(prev => prev + " " + message.serverContent?.modelTurn?.parts[0]?.text);
            }
          },
          onerror: (err) => {
            console.error("Live API Error:", err);
            setStatus('error');
          },
          onclose: () => {
            onClose();
          }
        }
      });
      sessionRef.current = session;

    } catch (err) {
      console.error("Failed to start call:", err);
      setStatus('error');
    }
  }, [isVideoOn, onClose]);

  const startAudioStreaming = (session: any) => {
    const audioContext = new AudioContext({ sampleRate: 16000 });
    const source = audioContext.createMediaStreamSource(streamRef.current!);
    const processor = audioContext.createScriptProcessor(4096, 1, 1);

    source.connect(processor);
    processor.connect(audioContext.destination);

    processor.onaudioprocess = (e) => {
      if (!isMicOn) return;
      const inputData = e.inputBuffer.getChannelData(0);
      const pcmData = new Int16Array(inputData.length);
      for (let i = 0; i < inputData.length; i++) {
        pcmData[i] = Math.max(-1, Math.min(1, inputData[i])) * 0x7FFF;
      }
      
      const base64 = btoa(String.fromCharCode(...new Uint8Array(pcmData.buffer)));
      session.sendRealtimeInput({
        media: { data: base64, mimeType: 'audio/pcm;rate=16000' }
      });
    };
  };

  const startVideoStreaming = (session: any) => {
    const interval = setInterval(() => {
      if (!isVideoOn || !canvasRef.current || !videoRef.current) return;
      const ctx = canvasRef.current.getContext('2d');
      if (!ctx) return;
      
      ctx.drawImage(videoRef.current, 0, 0, 320, 240);
      const base64 = canvasRef.current.toDataURL('image/jpeg', 0.5).split(',')[1];
      
      session.sendRealtimeInput({
        media: { data: base64, mimeType: 'image/jpeg' }
      });
    }, 500); // 2 FPS for efficiency
    
    return () => clearInterval(interval);
  };

  const playNextInQueue = async () => {
    if (isPlaying.current || audioQueue.current.length === 0 || !audioContextRef.current) return;
    
    if (audioContextRef.current.state === 'suspended') {
      await audioContextRef.current.resume();
    }
    
    isPlaying.current = true;
    const pcmData = audioQueue.current.shift()!;
    
    const audioBuffer = audioContextRef.current.createBuffer(1, pcmData.length, 24000);
    const channelData = audioBuffer.getChannelData(0);
    for (let i = 0; i < pcmData.length; i++) {
      channelData[i] = pcmData[i] / 0x7FFF;
    }
    
    const source = audioContextRef.current.createBufferSource();
    source.buffer = audioBuffer;
    source.connect(audioContextRef.current.destination);
    source.onended = () => {
      isPlaying.current = false;
      playNextInQueue();
    };
    source.start();
  };

  useEffect(() => {
    startCall();
    return () => {
      streamRef.current?.getTracks().forEach(track => track.stop());
      sessionRef.current?.close();
    };
  }, []);

  return (
    <motion.div 
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-[100] bg-slate-900 flex flex-col items-center justify-center p-6 text-white"
    >
      <div className="absolute top-6 left-6 flex items-center gap-3">
        <div className="w-10 h-10 bg-indigo-600 rounded-xl flex items-center justify-center shadow-lg">
          <Sparkles size={24} />
        </div>
        <div>
          <h2 className="text-xl font-bold">Mindoras Live</h2>
          <p className="text-xs text-indigo-300 font-medium uppercase tracking-widest">AI Video Call</p>
        </div>
      </div>

      <div className="relative w-full max-w-2xl aspect-video bg-slate-800 rounded-3xl overflow-hidden shadow-2xl border border-slate-700">
        {isVideoOn ? (
          <video 
            ref={videoRef} 
            autoPlay 
            muted 
            playsInline 
            className="w-full h-full object-cover"
          />
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center gap-4">
            <div className="w-24 h-24 bg-indigo-600/20 rounded-full flex items-center justify-center animate-pulse">
              <Sparkles size={48} className="text-indigo-500" />
            </div>
            <p className="text-slate-400 font-medium">Mindoras AI is listening...</p>
          </div>
        )}
        
        <canvas ref={canvasRef} width="320" height="240" className="hidden" />

        <div className="absolute bottom-6 left-1/2 -translate-x-1/2 flex items-center gap-4">
          <button 
            onClick={() => setIsMicOn(!isMicOn)}
            className={`p-4 rounded-2xl transition-all ${isMicOn ? 'bg-slate-700 hover:bg-slate-600' : 'bg-red-500 hover:bg-red-600'}`}
          >
            {isMicOn ? <Mic size={24} /> : <MicOff size={24} />}
          </button>
          
          <button 
            onClick={() => setIsVideoOn(!isVideoOn)}
            className={`p-4 rounded-2xl transition-all ${isVideoOn ? 'bg-slate-700 hover:bg-slate-600' : 'bg-red-500 hover:bg-red-600'}`}
          >
            {isVideoOn ? <Video size={24} /> : <VideoOff size={24} />}
          </button>

          <button 
            onClick={onClose}
            className="p-4 bg-red-600 hover:bg-red-700 rounded-2xl transition-all shadow-lg shadow-red-900/20"
          >
            <PhoneOff size={24} />
          </button>
        </div>

        {status === 'connecting' && (
          <div className="absolute inset-0 bg-slate-900/80 backdrop-blur-sm flex flex-col items-center justify-center gap-4">
            <Loader2 className="animate-spin text-indigo-500" size={48} />
            <p className="text-lg font-bold">Connecting to Mindoras AI...</p>
          </div>
        )}

        {status === 'error' && (
          <div className="absolute inset-0 bg-slate-900/80 backdrop-blur-sm flex flex-col items-center justify-center gap-4 p-8 text-center">
            <p className="text-red-400 font-bold text-xl">Connection Failed</p>
            <p className="text-slate-400 text-sm">Please check your internet and microphone permissions.</p>
            <button onClick={onClose} className="px-6 py-2 bg-slate-700 rounded-xl font-bold">Close</button>
          </div>
        )}
      </div>

      <div className="mt-8 w-full max-w-2xl bg-white/5 backdrop-blur-md rounded-2xl p-6 border border-white/10">
        <div className="flex items-center gap-2 mb-3 text-indigo-400">
          <Volume2 size={16} />
          <span className="text-xs font-bold uppercase tracking-widest">Live Transcript</span>
        </div>
        <p className="text-slate-300 text-sm leading-relaxed italic">
          {transcript || "Start speaking to see the transcript..."}
        </p>
      </div>
    </motion.div>
  );
}
