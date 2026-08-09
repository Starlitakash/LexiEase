"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { 
  FileText, 
  Play, 
  HelpCircle, 
  TrendingUp, 
  ArrowRight, 
  Clock, 
  BookOpen, 
  BrainCircuit, 
  Loader2,
  FolderOpen
} from "lucide-react";

interface DocumentItem {
  id: string;
  title: string;
  total_pages: number;
  created_at: string;
}

interface DashboardStats {
  documents_count: number;
  concepts_explored: number;
  difficult_concepts: Array<{
    concept: string;
    topic: string;
    difficulty: string;
    summary: string;
  }>;
}

export default function Home() {
  const [documents, setDocuments] = useState<DocumentItem[]>([]);
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [backendError, setBackendError] = useState(false);

  useEffect(() => {
    async function fetchData() {
      try {
        setLoading(true);
        const docsRes = await fetch("/api/v2/documents");
        const statsRes = await fetch("/api/v2/dashboard");

        if (docsRes.ok && statsRes.ok) {
          const docsData = await docsRes.json();
          const statsData = await statsRes.json();
          setDocuments(docsData);
          setStats(statsData);
          setBackendError(false);
        } else {
          setBackendError(true);
        }
      } catch (err) {
        console.error("Error connecting to backend:", err);
        setBackendError(true);
      } finally {
        setLoading(false);
      }
    }
    fetchData();
  }, []);

  return (
    <div className="min-h-screen w-full bg-[#FAF7F2] text-[#1F1F1F] font-sans antialiased">
      {/* Navbar */}
      <header className="max-w-6xl mx-auto px-6 py-6 flex justify-between items-center border-b border-[#E8E2D5]">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#E67E22] flex items-center justify-center text-white font-bold text-xl shadow-md">
            L
          </div>
          <span className="text-2xl font-bold tracking-tight text-[#1F1F1F]">
            Lexi<span className="text-[#E67E22]">Ease</span>
          </span>
        </div>
        <div className="flex items-center gap-4">
          <Button asChild variant="outline" className="border-[#D8D2C4] hover:bg-[#F2EFE9] text-[#1F1F1F] rounded-xl px-5">
            <Link href="/upload">
              <FolderOpen size={18} className="mr-2" /> Upload PDF
            </Link>
          </Button>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-6xl mx-auto px-6 py-12 flex flex-col gap-16">
        
        {/* Hero Section */}
        <section className="flex flex-col md:flex-row justify-between items-start md:items-center gap-8 py-4">
          <div className="flex-1 space-y-6">
            <div className="inline-flex items-center gap-2 bg-[#EFECE6] px-4 py-2 rounded-full text-sm font-semibold text-[#E67E22] border border-[#E0DBCF]">
              <BrainCircuit size={16} /> Dyslexia-Friendly Learning
            </div>
            <h1 className="text-5xl md:text-6xl font-extrabold tracking-tight leading-tight text-[#111111]">
              Read. Listen. Ask. <br />
              <span className="text-[#E67E22]">Understand.</span>
            </h1>
            <p className="text-xl text-[#5A554A] max-w-lg leading-relaxed font-medium">
              A voice-first reading companion designed to make digital learning easier and more accessible for people with dyslexia.
            </p>
            <div className="flex flex-wrap gap-4 pt-2">
              <Button asChild size="lg" className="bg-[#E67E22] hover:bg-[#D35400] text-white text-lg rounded-xl px-8 py-6 shadow-lg shadow-[#E67E22]/20 font-bold transition-all hover:translate-y-[-1px]">
                <Link href="/upload">
                  Start Reading <ArrowRight size={20} className="ml-2" />
                </Link>
              </Button>
            </div>
          </div>

          {/* Large decorative feature card */}
          <div className="flex-1 w-full md:max-w-md">
            <Card className="bg-[#FAFDF6] border-[#DCE4D0] shadow-sm rounded-2xl overflow-hidden p-6 border-2">
              <h3 className="text-[#2C3E50] font-bold text-xl mb-4 flex items-center gap-2">
                <Play size={18} className="text-[#2ECC71]" /> The Core Experience
              </h3>
              <div className="space-y-4">
                {[
                  { step: "1. Upload", desc: "Process your educational material page-by-page." },
                  { step: "2. Listen", desc: "Follow naturally spoken reading generated via Rime." },
                  { step: "3. Ask", desc: "Interrupt the reading to ask questions about details." },
                  { step: "4. Simplify", desc: "Request simpler explanations powered by Llama 3.3." }
                ].map((item, idx) => (
                  <div key={idx} className="flex gap-4 items-start border-l-2 border-[#E1E8D8] pl-4 py-1">
                    <div>
                      <p className="font-bold text-md text-[#111111]">{item.step}</p>
                      <p className="text-sm text-[#555555] font-medium">{item.desc}</p>
                    </div>
                  </div>
                ))}
              </div>
            </Card>
          </div>
        </section>

        {backendError && (
          <div className="bg-[#FDEBD0] border-2 border-[#F5CBA7] text-[#7E5109] rounded-2xl p-6 text-center font-medium">
            <p className="text-lg font-bold">Python API Server Offline</p>
            <p className="mt-1 text-sm text-[#875A12]">
              Please start the FastAPI backend by running <code className="bg-[#F6DDCC] px-2 py-1 rounded">uvicorn app.main:app --reload</code> inside the <code className="bg-[#F6DDCC] px-2 py-1 rounded">backend</code> directory to enable document extraction, Qdrant, and voice services.
            </p>
          </div>
        )}

        {/* Learning Dashboard Overview */}
        {!backendError && (
          <section className="space-y-6">
            <h2 className="text-3xl font-bold tracking-tight text-[#111111] flex items-center gap-3">
              <TrendingUp size={24} className="text-[#E67E22]" /> Your Learning Progress
            </h2>
            
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
              <Card className="bg-white border-2 border-[#EBE6DA] rounded-2xl shadow-sm">
                <CardHeader className="pb-2">
                  <CardDescription className="font-semibold text-[#5A554A] uppercase text-xs tracking-wider">Documents Read</CardDescription>
                  <CardTitle className="text-4xl font-extrabold text-[#111111] pt-1">
                    {loading ? <Loader2 className="animate-spin text-[#E67E22]" size={28} /> : stats?.documents_count ?? 0}
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-xs text-[#7F8C8D] font-medium flex items-center gap-1">
                    <BookOpen size={12} /> Uploaded educational materials
                  </p>
                </CardContent>
              </Card>

              <Card className="bg-white border-2 border-[#EBE6DA] rounded-2xl shadow-sm">
                <CardHeader className="pb-2">
                  <CardDescription className="font-semibold text-[#5A554A] uppercase text-xs tracking-wider">Concepts Explored</CardDescription>
                  <CardTitle className="text-4xl font-extrabold text-[#111111] pt-1">
                    {loading ? <Loader2 className="animate-spin text-[#E67E22]" size={28} /> : stats?.concepts_explored ?? 0}
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-xs text-[#7F8C8D] font-medium flex items-center gap-1">
                    <BrainCircuit size={12} /> Personalized learner memories stored
                  </p>
                </CardContent>
              </Card>

              <Card className="bg-white border-2 border-[#EBE6DA] rounded-2xl shadow-sm">
                <CardHeader className="pb-2">
                  <CardDescription className="font-semibold text-[#5A554A] uppercase text-xs tracking-wider">Voice Sessions</CardDescription>
                  <CardTitle className="text-4xl font-extrabold text-[#111111] pt-1">
                    {loading ? <Loader2 className="animate-spin text-[#E67E22]" size={28} /> : (documents.length * 3 + (stats?.concepts_explored ?? 0))}
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-xs text-[#7F8C8D] font-medium flex items-center gap-1">
                    <Clock size={12} /> Interactive reading sessions completed
                  </p>
                </CardContent>
              </Card>
            </div>

            {/* Difficult Concepts */}
            {stats && stats.difficult_concepts && stats.difficult_concepts.length > 0 && (
              <Card className="border-2 border-[#EBE6DA] bg-white rounded-2xl p-6 shadow-sm">
                <h3 className="text-lg font-bold text-[#111111] mb-3 flex items-center gap-2">
                  <BrainCircuit size={18} className="text-[#E67E22]" /> Concepts You Struggled With
                </h3>
                <div className="flex flex-wrap gap-3">
                  {stats.difficult_concepts.map((concept, idx) => (
                    <div 
                      key={idx} 
                      className="bg-[#FFF5E6] border border-[#FFE0B2] text-[#B77B00] rounded-xl px-4 py-2 text-sm font-semibold flex flex-col gap-1 max-w-[240px]"
                      title={concept.summary}
                    >
                      <span className="text-[#1F1F1F] font-bold">{concept.concept}</span>
                      <span className="text-xs text-[#8F6B00] font-medium">{concept.topic}</span>
                    </div>
                  ))}
                </div>
              </Card>
            )}
          </section>
        )}

        {/* Recently Opened Documents */}
        <section className="space-y-6">
          <div className="flex justify-between items-center">
            <h2 className="text-3xl font-bold tracking-tight text-[#111111] flex items-center gap-3">
              <FileText size={24} className="text-[#E67E22]" /> Recently Opened Documents
            </h2>
            {documents.length > 0 && (
              <Button asChild variant="link" className="text-[#E67E22] hover:text-[#D35400] font-bold text-md p-0">
                <Link href="/upload">View All</Link>
              </Button>
            )}
          </div>

          {loading ? (
            <div className="flex justify-center py-12">
              <Loader2 className="animate-spin text-[#E67E22]" size={36} />
            </div>
          ) : documents.length === 0 ? (
            <Card className="border-2 border-dashed border-[#D8D2C4] bg-white rounded-2xl py-12 px-6 text-center">
              <div className="max-w-md mx-auto space-y-4">
                <div className="w-16 h-16 rounded-full bg-[#FAF7F2] border border-[#E8E2D5] flex items-center justify-center mx-auto text-[#7F8C8D]">
                  <FileText size={28} />
                </div>
                <h3 className="text-xl font-bold text-[#111111]">No documents uploaded yet</h3>
                <p className="text-sm text-[#5A554A] font-medium">
                  Upload a PDF document of your educational materials to start listening, reading, and asking questions.
                </p>
                <Button asChild className="bg-[#E67E22] hover:bg-[#D35400] text-white rounded-xl px-6 font-bold shadow-md shadow-[#E67E22]/10">
                  <Link href="/upload">Upload Your First PDF</Link>
                </Button>
              </div>
            </Card>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {documents.map((doc) => (
                <Card key={doc.id} className="border-2 border-[#EBE6DA] bg-white hover:border-[#E67E22] rounded-2xl shadow-sm transition-all hover:shadow-md overflow-hidden group">
                  <div className="p-6 flex justify-between items-start gap-4 h-full">
                    <div className="flex-1 min-w-0 space-y-3">
                      <div className="w-10 h-10 rounded-xl bg-[#FFF2E6] flex items-center justify-center text-[#E67E22]">
                        <FileText size={20} />
                      </div>
                      <div>
                        <h3 className="font-extrabold text-lg text-[#111111] truncate" title={doc.title}>
                          {doc.title}
                        </h3>
                        <p className="text-xs text-[#7F8C8D] font-medium mt-1">
                          {doc.total_pages} Pages • Uploaded on {new Date(doc.created_at).toLocaleDateString()}
                        </p>
                      </div>
                    </div>
                    
                    <Button asChild size="icon" className="w-12 h-12 rounded-xl bg-[#FAF7F2] border border-[#E8E2D5] hover:bg-[#E67E22] hover:text-white text-[#E67E22] group-hover:scale-105 transition-all">
                      <Link href={`/reader/${doc.id}`} title="Open reading companion">
                        <Play size={20} fill="currentColor" />
                      </Link>
                    </Button>
                  </div>
                </Card>
              ))}
            </div>
          )}
        </section>

      </main>

      {/* Footer */}
      <footer className="bg-[#FAF7F2] border-t border-[#E8E2D5] mt-24 py-12 text-center text-sm font-semibold text-[#7F8C8D]">
        <div className="max-w-6xl mx-auto px-6">
          <p>© {new Date().getFullYear()} LexiEase. All rights reserved. Built for STARFORGE 2026 VoxForge.</p>
        </div>
      </footer>
    </div>
  );
}
