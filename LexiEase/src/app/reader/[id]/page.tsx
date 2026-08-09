"use client";

import { use, useEffect, useState, useRef } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { 
  ArrowLeft, 
  Play, 
  Pause, 
  RotateCcw, 
  SkipBack, 
  SkipForward, 
  Mic, 
  MicOff,
  Volume2, 
  VolumeX, 
  ChevronLeft, 
  ChevronRight,
  Brain, 
  BookOpen, 
  FileText,
  HelpCircle,
  Sparkles,
  Loader2,
  Type
} from "lucide-react";

interface Chunk {
  chunk_id: string;
  text: string;
  page_number: number;
  section: string;
  global_index: number;
}

interface DocumentData {
  metadata: {
    id: string;
    title: string;
    total_pages: number;
    created_at: string;
  };
  chunks: Chunk[];
}

type VoiceState = "IDLE" | "READING" | "PAUSED" | "LISTENING" | "THINKING" | "SPEAKING" | "ERROR";

export default function ReaderPage({ params }: { params: Promise<{ id: string }> }) {
  const resolvedParams = use(params);
  const docId = resolvedParams.id;
  const router = useRouter();

  // State
  const [docData, setDocData] = useState<DocumentData | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeChunkIndex, setActiveChunkIndex] = useState<number>(0);
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [voiceState, setVoiceState] = useState<VoiceState>("IDLE");
  const [explanation, setExplanation] = useState<string>("");
  const [sttTranscript, setSttTranscript] = useState<string>("");
  const [errorMsg, setErrorMsg] = useState<string>("");
  
  // Font & spacing preferences
  const [fontFamily, setFontFamily] = useState<string>("font-verdana");
  const [fontSize, setFontSize] = useState<number>(20); // px
  const [lineSpacing, setLineSpacing] = useState<string>("leading-loose"); // loose / extra-loose
  const [letterSpacing, setLetterSpacing] = useState<string>("tracking-wide"); // wide / wider

  // Audio elements & recording
  const audioRef = useRef<HTMLAudioElement | null>(null); // For assistant responses
  const documentAudioRef = useRef<HTMLAudioElement | null>(null); // For document TTS reading
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const [isRecording, setIsRecording] = useState(false);

  // Conversation history
  const [messages, setMessages] = useState<Array<{ sender: "user" | "lexiease"; text: string }>>([]);
  const chatEndRef = useRef<HTMLDivElement | null>(null);

  // Load document and progress
  useEffect(() => {
    async function loadDoc() {
      try {
        setLoading(true);
        const res = await fetch(`/api/v2/documents/${docId}`);
        if (!res.ok) throw new Error("Document not found");
        const data = await res.json();
        setDocData(data);

        // Fetch reading progress
        const progRes = await fetch(`/api/v2/progress/${docId}?user_id=default_user`);
        if (progRes.ok) {
          const prog = await progRes.json();
          if (prog.chunk_id) {
            // Find global index of saved chunk
            const idx = data.chunks.findIndex((c: Chunk) => c.chunk_id === prog.chunk_id);
            if (idx !== -1) {
              setActiveChunkIndex(idx);
              setCurrentPage(data.chunks[idx].page_number);
            }
          }
        }
      } catch (err: any) {
        console.error(err);
        setErrorMsg("Failed to load document. Make sure backend is online.");
      } finally {
        setLoading(false);
      }
    }
    loadDoc();
  }, [docId]);

  // Clean up audio on unmount
  useEffect(() => {
    return () => {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
      if (documentAudioRef.current) {
        documentAudioRef.current.pause();
        documentAudioRef.current = null;
      }
    };
  }, []);

  // Scroll to bottom of conversation panel automatically
  useEffect(() => {
    if (chatEndRef.current) {
      chatEndRef.current.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages, voiceState]);

  // Filter chunks for active page
  const pageChunks = docData ? docData.chunks.filter(c => c.page_number === currentPage) : [];

  // Save progress when active chunk changes
  const saveProgress = async (idx: number) => {
    if (!docData) return;
    const chunk = docData.chunks[idx];
    const total = docData.chunks.length;
    const pct = total > 0 ? (idx / total) * 100 : 0;

    try {
      await fetch("/api/v2/progress", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          user_id: "default_user",
          document_id: docId,
          page_number: chunk.page_number,
          chunk_id: chunk.chunk_id,
          progress_percentage: pct
        })
      });
    } catch (err) {
      console.error("Failed to save progress:", err);
    }
  };

  const clearDocumentAudio = () => {
    if (documentAudioRef.current) {
      documentAudioRef.current.pause();
      documentAudioRef.current = null;
    }
  };

  const selectChunk = (globalIdx: number) => {
    if (!docData) return;
    stopAudio();
    clearDocumentAudio();
    setActiveChunkIndex(globalIdx);
    setCurrentPage(docData.chunks[globalIdx].page_number);
    saveProgress(globalIdx);
  };

  // TTS audio helpers
  const stopAudio = () => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current = null;
    }
    if (documentAudioRef.current) {
      documentAudioRef.current.pause();
    }
    if (voiceState === "READING" || voiceState === "SPEAKING") {
      setVoiceState("PAUSED");
    }
  };

  const playTTS = async (text: string, isDocumentReading: boolean = false) => {
    stopAudio();
    if (isDocumentReading) {
      clearDocumentAudio();
    }
    setVoiceState("THINKING");
    try {
      const res = await fetch("/api/v2/speak", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text })
      });
      const data = await res.json();
      if (!res.ok || !data.audioUrl) throw new Error(data.detail || "TTS failed");

      const audio = new Audio(data.audioUrl);
      if (isDocumentReading) {
        documentAudioRef.current = audio;
      } else {
        audioRef.current = audio;
      }
      setVoiceState(isDocumentReading ? "READING" : "SPEAKING");

      audio.onended = () => {
        if (isDocumentReading) {
          documentAudioRef.current = null;
          // Auto advance to next chunk
          if (docData && activeChunkIndex < docData.chunks.length - 1) {
            const nextIdx = activeChunkIndex + 1;
            setActiveChunkIndex(nextIdx);
            setCurrentPage(docData.chunks[nextIdx].page_number);
            saveProgress(nextIdx);
            playTTS(docData.chunks[nextIdx].text, true);
          } else {
            setVoiceState("IDLE");
          }
        } else {
          audioRef.current = null;
          setVoiceState("IDLE");
        }
      };

      audio.onerror = () => {
        if (isDocumentReading) {
          documentAudioRef.current = null;
        } else {
          audioRef.current = null;
        }
        setVoiceState("ERROR");
        setErrorMsg("Failed to play synthesized audio.");
      };

      await audio.play();
    } catch (err: any) {
      console.error("Speak error:", err);
      setVoiceState("ERROR");
      setErrorMsg("Rime API synthesis failed. Set your RIME_API_KEY.");
    }
  };

  // Playback Control Actions
  const handlePlayPause = () => {
    if (voiceState === "READING") {
      if (documentAudioRef.current) {
        documentAudioRef.current.pause();
      }
      setVoiceState("PAUSED");
    } else {
      if (documentAudioRef.current) {
        if (audioRef.current) {
          audioRef.current.pause();
          audioRef.current = null;
        }
        documentAudioRef.current.play();
        setVoiceState("READING");
      } else {
        if (docData && docData.chunks.length > 0) {
          playTTS(docData.chunks[activeChunkIndex].text, true);
        }
      }
    }
  };

  const handleRepeat = () => {
    if (docData && docData.chunks.length > 0) {
      playTTS(docData.chunks[activeChunkIndex].text, true);
    }
  };

  const handleNext = () => {
    if (docData && activeChunkIndex < docData.chunks.length - 1) {
      selectChunk(activeChunkIndex + 1);
    }
  };

  const handlePrev = () => {
    if (docData && activeChunkIndex > 0) {
      selectChunk(activeChunkIndex - 1);
    }
  };

  // Simplify / Explanation Mode
  const handleSimplifyActive = async () => {
    if (!docData) return;
    const activeText = docData.chunks[activeChunkIndex].text;
    setVoiceState("THINKING");
    setExplanation("Simplifying paragraph...");
    setMessages(prev => [...prev, { sender: "user", text: `Simplify: "${activeText.slice(0, 45)}..."` }]);
    try {
      const res = await fetch("/api/v2/simplify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: activeText,
          user_id: "default_user"
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || "Simplification failed");

      setExplanation(data.text);
      setMessages(prev => [...prev, { sender: "lexiease", text: data.text }]);
      
      // Store learner memory in Qdrant
      await fetch("/api/v2/memory", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          user_id: "default_user",
          document_id: docId,
          concept: activeText.slice(0, 30) + "...",
          topic: docData.metadata.title,
          interaction_type: "SIMPLIFY",
          difficulty: "HIGH",
          explanation_preference: "SIMPLE",
          summary: `Struggled with reading paragraph: ${activeText.slice(0, 100)}`
        })
      });

      if (data.audioUrl) {
        const audio = new Audio(data.audioUrl);
        audioRef.current = audio;
        setVoiceState("SPEAKING");
        audio.onended = () => { setVoiceState("IDLE"); };
        await audio.play();
      } else {
        setVoiceState("IDLE");
      }
    } catch (err) {
      console.error(err);
      setVoiceState("ERROR");
      setExplanation("Failed to generate a simpler explanation. Check backend API logs.");
    }
  };

  // Chat Question / RAG handler
  const handleChatQuestion = async (queryText: string, targetConcept: string | null = null) => {
    setVoiceState("THINKING");
    setExplanation("Finding answer...");
    setMessages(prev => [...prev, { sender: "user", text: queryText }]);
    try {
      const chatRes = await fetch("/api/v2/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          document_id: docId,
          question: queryText,
          user_id: "default_user",
          reading_level: "moderate"
        })
      });
      const chatData = await chatRes.json();
      if (!chatRes.ok) throw new Error(chatData.detail || "Chat failed");

      setExplanation(chatData.text);
      setMessages(prev => [...prev, { sender: "lexiease", text: chatData.text }]);

      // Store learner memory if question represents difficulty
      const isStruggling = queryText.toLowerCase().includes("what does") || 
                            queryText.toLowerCase().includes("meaning of") || 
                            queryText.toLowerCase().includes("explain");
      if (isStruggling && docData) {
        await fetch("/api/v2/memory", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            user_id: "default_user",
            document_id: docId,
            concept: targetConcept || queryText.slice(0, 30),
            topic: docData.metadata.title,
            interaction_type: "QUESTION",
            difficulty: "HIGH",
            explanation_preference: "SIMPLE",
            summary: `Asked question: "${queryText}"`
          })
        });
      }

      if (chatData.audioUrl) {
        const audio = new Audio(chatData.audioUrl);
        audioRef.current = audio;
        setVoiceState("SPEAKING");
        audio.onended = () => setVoiceState("IDLE");
        await audio.play();
      } else {
        setVoiceState("IDLE");
      }
    } catch (err: any) {
      console.error(err);
      setVoiceState("ERROR");
      setErrorMsg("Failed to get answer. Check backend logs.");
    }
  };

  // Speech Recording
  const startRecording = async () => {
    stopAudio();
    setIsRecording(true);
    setVoiceState("LISTENING");
    setErrorMsg("");
    setSttTranscript("");
    audioChunksRef.current = [];

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mediaRecorder = new MediaRecorder(stream, { mimeType: "audio/webm" });
      mediaRecorderRef.current = mediaRecorder;

      mediaRecorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };

      mediaRecorder.onstop = async () => {
        const audioBlob = new Blob(audioChunksRef.current, { type: "audio/webm" });
        await processVoiceInput(audioBlob);
      };

      mediaRecorder.start();
    } catch (err) {
      console.error(err);
      setIsRecording(false);
      setVoiceState("ERROR");
      setErrorMsg("Microphone permission denied or unsupported.");
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
      // Close mic streams
      mediaRecorderRef.current.stream.getTracks().forEach(track => track.stop());
    }
  };

  // Process voice input
  const processVoiceInput = async (audioBlob: Blob) => {
    setVoiceState("THINKING");
    
    const formData = new FormData();
    formData.append("file", audioBlob, "voice_input.webm");

    try {
      // 1. STT Transcribe
      const sttRes = await fetch("/api/v2/stt", {
        method: "POST",
        body: formData
      });
      const sttData = await sttRes.json();
      if (!sttRes.ok) throw new Error(sttData.detail || "Transcription failed");

      const transcript = sttData.text;
      setSttTranscript(transcript);
      
      // 2. Intent Detection
      const intentRes = await fetch("/api/v2/intent", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: transcript,
          user_id: "default_user",
          document_id: docId
        })
      });
      const intentData = await intentRes.json();
      if (!intentRes.ok) throw new Error(intentData.detail || "Intent detection failed");

      const { intent, target } = intentData;
      console.log("Detected Intent:", intent, "Target:", target);

      // Execute intent
      if (intent === "PAUSE") {
        stopAudio();
        setVoiceState("PAUSED");
      } else if (intent === "RESUME" || intent === "READ") {
        if (docData) playTTS(docData.chunks[activeChunkIndex].text, true);
      } else if (intent === "REPEAT") {
        handleRepeat();
      } else if (intent === "EXPLAIN" || intent === "SIMPLIFY") {
        const isGeneric = !target || ["this", "that", "it", "page", "paragraph", "chunk", "section", "document", "the"].includes(target.toLowerCase().trim());
        if (!isGeneric) {
          await handleChatQuestion(transcript, target);
        } else {
          await handleSimplifyActive();
        }
      } else if (intent === "NAVIGATE") {
        const pageNum = parseInt(target);
        if (pageNum && pageNum > 0 && docData && pageNum <= docData.metadata.total_pages) {
          setCurrentPage(pageNum);
          const firstChunkOnPage = docData.chunks.find(c => c.page_number === pageNum);
          if (firstChunkOnPage) {
            selectChunk(firstChunkOnPage.global_index);
          }
        } else if (transcript.toLowerCase().includes("next")) {
          handleNext();
        } else if (transcript.toLowerCase().includes("previous") || transcript.toLowerCase().includes("back")) {
          handlePrev();
        } else {
          setVoiceState("IDLE");
          setErrorMsg("Could not figure out which page to navigate to.");
        }
      } else if (intent === "SUMMARIZE") {
        setVoiceState("THINKING");
        setExplanation("Summarizing section...");
        setMessages(prev => [...prev, { sender: "user", text: `Summarize page ${currentPage}` }]);
        const pageText = pageChunks.map(c => c.text).join(" ");
        // Request LLM to summarize
        const res = await fetch("/api/v2/simplify", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            text: `Summarize this text in 2 short bullet points: ${pageText}`,
            user_id: "default_user"
          })
        });
        const data = await res.json();
        setExplanation(data.text);
        setMessages(prev => [...prev, { sender: "lexiease", text: data.text }]);
        if (data.audioUrl) {
          const audio = new Audio(data.audioUrl);
          audioRef.current = audio;
          setVoiceState("SPEAKING");
          audio.onended = () => setVoiceState("IDLE");
          await audio.play();
        } else {
          setVoiceState("IDLE");
        }
      } else if (intent === "QUESTION") {
        await handleChatQuestion(transcript, target);
      } else {
        setVoiceState("IDLE");
      }
    } catch (err: any) {
      console.error(err);
      setVoiceState("ERROR");
      setErrorMsg("Voice command processing failed.");
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen w-full bg-[#FAF7F2] flex items-center justify-center">
        <div className="text-center space-y-4">
          <Loader2 className="animate-spin text-[#E67E22] mx-auto" size={48} />
          <p className="font-bold text-lg text-[#5A554A]">Loading reading companion...</p>
        </div>
      </div>
    );
  }

  if (errorMsg && !docData) {
    return (
      <div className="min-h-screen w-full bg-[#FAF7F2] flex items-center justify-center p-6">
        <Card className="max-w-md border-2 border-[#F5CBA7] bg-[#FDEBD0] p-6 text-center space-y-4">
          <h2 className="text-2xl font-bold text-[#7E5109]">Error Loading Reader</h2>
          <p className="text-sm text-[#875A12] font-semibold">{errorMsg}</p>
          <Button asChild className="bg-[#E67E22] hover:bg-[#D35400] text-white">
            <Link href="/">Back to Dashboard</Link>
          </Button>
        </Card>
      </div>
    );
  }

  const activeChunkText = docData && docData.chunks.length > 0 ? docData.chunks[activeChunkIndex].text : "";

  return (
    <div className="h-screen w-full bg-[#FAF7F2] text-[#1F1F1F] font-sans antialiased grid grid-rows-[auto_1fr] overflow-hidden">
      {/* Navbar */}
      <header className="px-6 py-4 flex justify-between items-center border-b border-[#E8E2D5] bg-white shadow-sm z-10">
        <div className="flex items-center gap-4">
          <Button asChild variant="ghost" className="text-[#5A554A] hover:bg-[#FAF7F2] hover:text-[#1F1F1F] rounded-xl px-2">
            <Link href="/">
              <ArrowLeft size={20} className="mr-1" /> Dashboard
            </Link>
          </Button>
          <span className="h-6 w-[1px] bg-[#E8E2D5]"></span>
          <span className="font-bold text-lg text-[#111111] max-w-[300px] truncate" title={docData?.metadata.title}>
            {docData?.metadata.title}
          </span>
        </div>

        {/* Font Style Controls */}
        <div className="flex items-center gap-3">
          {/* Dyslexia Font Toggle */}
          <div className="flex bg-[#FAF7F2] border border-[#E8E2D5] rounded-xl p-1 gap-1">
            <Button 
              size="sm" 
              variant={fontFamily === "font-verdana" ? "secondary" : "ghost"}
              onClick={() => setFontFamily("font-verdana")}
              className={`rounded-lg font-semibold text-xs py-1 px-3 ${fontFamily === "font-verdana" ? "bg-white shadow-sm" : ""}`}
            >
              Verdana
            </Button>
            <Button 
              size="sm" 
              variant={fontFamily === "font-serif" ? "secondary" : "ghost"}
              onClick={() => setFontFamily("font-serif")}
              className={`rounded-lg font-semibold text-xs py-1 px-3 ${fontFamily === "font-serif" ? "bg-white shadow-sm" : ""}`}
            >
              Classic
            </Button>
          </div>

          {/* Font Size decrease / increase */}
          <div className="flex border border-[#E8E2D5] bg-[#FAF7F2] rounded-xl overflow-hidden p-1 gap-1">
            <Button 
              size="sm" 
              variant="ghost" 
              onClick={() => setFontSize(prev => Math.max(14, prev - 2))}
              className="w-8 h-8 rounded-lg font-bold text-sm p-0"
              title="Smaller font"
            >
              A-
            </Button>
            <span className="text-xs font-bold self-center px-1 text-[#7F8C8D]">{fontSize}px</span>
            <Button 
              size="sm" 
              variant="ghost" 
              onClick={() => setFontSize(prev => Math.min(32, prev + 2))}
              className="w-8 h-8 rounded-lg font-bold text-sm p-0"
              title="Larger font"
            >
              A+
            </Button>
          </div>
        </div>
      </header>

      {/* Main Body */}
      <div className="grid grid-cols-[240px_1fr_360px] overflow-hidden">
        {/* LEFT COLUMN: Chapter / Page Navigation */}
        <div className="border-r border-[#E8E2D5] bg-white overflow-y-auto p-4 flex flex-col gap-4">
          <h3 className="font-extrabold text-sm uppercase tracking-wider text-[#7F8C8D] px-2">
            Pages
          </h3>
          <div className="flex flex-col gap-1">
            {docData && Array.from({ length: docData.metadata.total_pages }, (_, i) => i + 1).map((pageNum) => (
              <button
                key={pageNum}
                onClick={() => {
                  setCurrentPage(pageNum);
                  const firstChunkOnPage = docData.chunks.find(c => c.page_number === pageNum);
                  if (firstChunkOnPage) {
                    selectChunk(firstChunkOnPage.global_index);
                  }
                }}
                className={`w-full text-left px-3 py-2.5 rounded-xl text-md font-bold transition-all flex justify-between items-center ${
                  currentPage === pageNum 
                    ? "bg-[#FFF2E6] text-[#E67E22] border-l-4 border-[#E67E22]" 
                    : "hover:bg-[#FAF7F2] text-[#5A554A]"
                }`}
              >
                <span>Page {pageNum}</span>
                {docData.chunks.find(c => c.page_number === pageNum)?.global_index === activeChunkIndex && (
                  <span className="w-2 h-2 rounded-full bg-[#E67E22]"></span>
                )}
              </button>
            ))}
          </div>
        </div>

        {/* CENTER COLUMN: Document Reading Area */}
        <div className="overflow-y-auto bg-[#FAF7F2] px-12 py-10 flex justify-center">
          <div className="w-full max-w-2xl space-y-8">
            {pageChunks.length === 0 ? (
              <p className="text-[#7F8C8D] font-bold text-center">No readable content on this page.</p>
            ) : (
              pageChunks.map((chunk) => {
                const isActive = chunk.global_index === activeChunkIndex;
                return (
                  <div
                    key={chunk.chunk_id}
                    onClick={() => selectChunk(chunk.global_index)}
                    className={`cursor-pointer rounded-2xl p-6 transition-all duration-200 border-2 ${
                      isActive 
                        ? "bg-[#FFFDF7] border-[#E67E22] shadow-sm shadow-[#E67E22]/5 scale-[1.01]" 
                        : "bg-white border-[#EBE6DA] hover:border-[#D8D2C4]"
                    }`}
                  >
                    <p 
                      style={{ fontSize: `${fontSize}px` }}
                      className={`${fontFamily} ${lineSpacing} ${letterSpacing} font-medium text-[#111111]`}
                    >
                      {chunk.text}
                    </p>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* RIGHT COLUMN: Voice Controls & AI Explanations */}
        <div className="border-l border-[#E8E2D5] bg-white flex flex-col justify-between overflow-hidden">
          {/* Top segment: Controls */}
          <div className="p-6 flex flex-col gap-6 border-b border-[#F2EFE9]">
            
            {/* Visual Voice State Indicator */}
            <div className="flex items-center justify-between bg-[#FAF7F2] border border-[#E8E2D5] rounded-2xl p-4">
              <span className="font-bold text-sm text-[#5A554A]">State</span>
              <div className="flex items-center gap-2 font-extrabold text-md text-[#111111]">
                {voiceState === "IDLE" && <span className="text-[#7F8C8D]">🎧 Idle</span>}
                {voiceState === "READING" && <span className="text-[#2980B9] animate-pulse">🔊 Reading</span>}
                {voiceState === "PAUSED" && <span className="text-[#7F8C8D]">⏸️ Paused</span>}
                {voiceState === "LISTENING" && <span className="text-[#E74C3C] animate-pulse">🎤 Listening...</span>}
                {voiceState === "THINKING" && <span className="text-[#8E44AD] animate-pulse">🧠 Understanding...</span>}
                {voiceState === "SPEAKING" && <span className="text-[#27AE60] animate-pulse">🔊 Speaking</span>}
                {voiceState === "ERROR" && <span className="text-[#C0392B]">⚠️ Error</span>}
              </div>
            </div>

            {/* Playback Controls */}
            <div className="flex flex-col gap-4">
              <div className="flex justify-center items-center gap-4">
                <Button 
                  size="icon" 
                  variant="outline" 
                  onClick={handlePrev}
                  disabled={activeChunkIndex === 0}
                  className="w-12 h-12 rounded-xl border-[#E8E2D5] text-[#5A554A]"
                  title="Previous paragraph"
                >
                  <SkipBack size={18} />
                </Button>

                <Button 
                  size="lg"
                  onClick={handlePlayPause}
                  className={`w-16 h-16 rounded-2xl text-white shadow-md ${
                    voiceState === "READING" 
                      ? "bg-[#2980B9] hover:bg-[#2471A3]" 
                      : "bg-[#E67E22] hover:bg-[#D35400] shadow-[#E67E22]/20"
                  }`}
                  title={voiceState === "READING" ? "Pause" : "Play"}
                >
                  {voiceState === "READING" ? <Pause size={24} fill="currentColor" /> : <Play size={24} fill="currentColor" />}
                </Button>

                <Button 
                  size="icon" 
                  variant="outline" 
                  onClick={handleNext}
                  disabled={docData ? activeChunkIndex >= docData.chunks.length - 1 : true}
                  className="w-12 h-12 rounded-xl border-[#E8E2D5] text-[#5A554A]"
                  title="Next paragraph"
                >
                  <SkipForward size={18} />
                </Button>
              </div>

              <div className="flex justify-center gap-3">
                <Button 
                  size="sm" 
                  variant="ghost" 
                  onClick={handleRepeat}
                  className="text-xs font-bold text-[#5A554A] hover:bg-[#FAF7F2]"
                >
                  <RotateCcw size={14} className="mr-1" /> Replay Paragraph
                </Button>
                <Button 
                  size="sm" 
                  variant="ghost" 
                  onClick={handleSimplifyActive}
                  className="text-xs font-bold text-[#E67E22] hover:bg-[#FFF5E6]"
                >
                  <Sparkles size={14} className="mr-1" /> Simplify This
                </Button>
              </div>
            </div>

          </div>

          {/* Middle Segment: Explanation Panel / Conversation Thread */}
          <div className="flex-grow p-6 overflow-y-auto flex flex-col gap-4 bg-[#FCFBF8]">
            <h4 className="font-extrabold text-sm uppercase tracking-wider text-[#7F8C8D] flex items-center gap-1.5 border-b pb-2">
              <Brain size={16} className="text-[#E67E22]" /> Conversation History
            </h4>
            
            <div className="flex-grow overflow-y-auto flex flex-col gap-4 min-h-[220px]">
              {messages.length === 0 ? (
                <div className="flex-grow flex flex-col items-center justify-center text-center p-4 border-2 border-dashed border-[#E8E2D5] rounded-2xl h-full">
                  <HelpCircle size={24} className="text-[#BDC3C7] mb-2" />
                  <p className="text-xs font-bold text-[#7F8C8D]">
                    Click "Simplify This" or hold the Mic below to ask a question.
                  </p>
                </div>
              ) : (
                messages.map((msg, idx) => (
                  <div 
                    key={idx} 
                    className={`flex flex-col gap-1 max-w-[90%] ${
                      msg.sender === "user" ? "self-end items-end" : "self-start items-start"
                    }`}
                  >
                    <span className="text-[10px] font-bold text-[#7F8C8D] uppercase tracking-wider px-1">
                      {msg.sender === "user" ? "You Asked" : "LexiEase"}
                    </span>
                    <div className={`p-4 rounded-2xl text-md leading-relaxed font-bold border-2 ${
                      msg.sender === "user" 
                        ? "bg-[#FFF9E6] border-[#FFE0B2] text-[#E67E22]" 
                        : "bg-white border-[#EBE6DA] text-[#1F1F1F]"
                    }`}>
                      <p>{msg.text}</p>
                    </div>
                  </div>
                ))
              )}
              {voiceState === "THINKING" && (
                <div className="self-start flex items-center gap-2 text-xs font-bold text-[#7F8C8D] animate-pulse">
                  <Loader2 className="animate-spin" size={14} /> Formulating response...
                </div>
              )}
              <div ref={chatEndRef} />
            </div>

            {errorMsg && (
              <div className="bg-[#FADBD8] border border-[#F5B7B1] rounded-xl p-3 text-xs font-bold text-[#922B21]">
                {errorMsg}
              </div>
            )}
          </div>

          {/* Bottom Segment: Microphone Control */}
          <div className="p-6 bg-white border-t border-[#F2EFE9] flex flex-col gap-3 items-center">
            <button
              onMouseDown={startRecording}
              onMouseUp={stopRecording}
              onTouchStart={startRecording}
              onTouchEnd={stopRecording}
              className={`w-20 h-20 rounded-full flex items-center justify-center shadow-lg transition-all ${
                isRecording 
                  ? "bg-[#E74C3C] animate-ping scale-105" 
                  : "bg-[#E67E22] hover:bg-[#D35400] hover:scale-105 shadow-[#E67E22]/20"
              } text-white`}
              title="Hold to Speak"
            >
              {isRecording ? <MicOff size={32} /> : <Mic size={32} />}
            </button>
            <span className="text-xs font-bold text-[#7F8C8D] uppercase tracking-wider mt-1">
              {isRecording ? "Listening... Release to stop" : "Hold Mic to Ask Question"}
            </span>
          </div>

        </div>
      </div>
    </div>
  );
}
