"use client";

import Link from "next/link";
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import FileUploader from "@/components/ui/FileUploader";
import { ArrowLeft, BookOpen } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function UploadPage() {
  return (
    <div className="min-h-screen w-full bg-[#FAF7F2] text-[#1F1F1F] font-sans antialiased flex flex-col justify-between">
      {/* Header */}
      <header className="max-w-6xl w-full mx-auto px-6 py-6 border-b border-[#E8E2D5] flex items-center">
        <Button asChild variant="ghost" className="text-[#5A554A] hover:bg-[#F2EFE9] hover:text-[#1F1F1F] rounded-xl mr-4 px-3">
          <Link href="/">
            <ArrowLeft size={20} className="mr-1" /> Back to Dashboard
          </Link>
        </Button>
      </header>

      {/* Main card */}
      <main className="flex-grow flex items-center justify-center p-6">
        <Card className="w-full max-w-2xl border-2 border-[#EBE6DA] bg-white rounded-3xl p-8 shadow-sm">
          <CardHeader className="text-center pb-8 space-y-3">
            <div className="w-16 h-16 rounded-2xl bg-[#FFF2E6] flex items-center justify-center text-[#E67E22] mx-auto shadow-sm">
              <BookOpen size={32} />
            </div>
            <CardTitle className="text-3xl font-extrabold text-[#111111] tracking-tight">Upload Your Document</CardTitle>
            <CardDescription className="text-md text-[#5A554A] font-medium max-w-sm mx-auto">
              Upload a PDF document. We will prepare a voice-first, dyslexia-friendly reading experience for you.
            </CardDescription>
          </CardHeader>
          
          <CardContent className="flex justify-center items-center py-4">
            <FileUploader />
          </CardContent>
          
          <CardFooter className="flex justify-center pt-6 border-t border-[#F2EFE9] text-xs font-semibold text-[#7F8C8D]">
            Maximum file size: 25MB • Formats: PDF only
          </CardFooter>
        </Card>
      </main>

      {/* Footer */}
      <footer className="py-6 text-center text-xs font-semibold text-[#7F8C8D] border-t border-[#E8E2D5] bg-[#FAF7F2]">
        LexiEase Accessibility Engine v2.0
      </footer>
    </div>
  );
}
