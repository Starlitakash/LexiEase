"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Loader2, UploadCloud, CheckCircle } from "lucide-react";

export default function FileUploader() {
  const router = useRouter();
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [processing, setProcessing] = useState(false);
  const [statusIndex, setStatusIndex] = useState(0);
  const [errorMsg, setErrorMsg] = useState("");

  const statuses = [
    "Reading your document...",
    "Preparing your reading experience...",
    "Extracting page-by-page metadata...",
    "Generating semantic embeddings...",
    "Saving chunks to Qdrant...",
    "Almost ready..."
  ];

  // Rotate status messages every 2.5 seconds
  useEffect(() => {
    let timer: NodeJS.Timeout;
    if (processing) {
      timer = setInterval(() => {
        setStatusIndex((prev) => (prev < statuses.length - 1 ? prev + 1 : prev));
      }, 2500);
    } else {
      setStatusIndex(0);
    }
    return () => clearInterval(timer);
  }, [processing]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.type !== "application/pdf") {
        setErrorMsg("Please select a PDF document. Other formats are not supported yet.");
        setSelectedFile(null);
        return;
      }
      setErrorMsg("");
      setSelectedFile(file);
    }
  };

  const handleProcess = async () => {
    if (!selectedFile) return;

    setProcessing(true);
    setErrorMsg("");

    const formData = new FormData();
    formData.append("file", selectedFile);
    formData.append("user_id", "default_user");

    try {
      const response = await fetch("/api/v2/upload", {
        method: "POST",
        body: formData,
      });

      const data = await response.json();

      if (response.ok && data.document_id) {
        // Redirect to Reader screen with the document ID
        router.push(`/reader/${data.document_id}`);
      } else {
        setErrorMsg(data.detail || "Failed to process PDF. Make sure Python backend is running.");
        setProcessing(false);
      }
    } catch (err) {
      console.error("Upload error:", err);
      setErrorMsg("Error connecting to backend server. Make sure Python backend is running on port 8000.");
      setProcessing(false);
    }
  };

  if (processing) {
    return (
      <div className="flex flex-col items-center justify-center p-8 space-y-6 w-full max-w-md mx-auto">
        <div className="w-16 h-16 rounded-full border-4 border-[#FFF2E6] border-t-[#E67E22] animate-spin flex items-center justify-center shadow-inner">
          <Loader2 className="animate-spin text-[#E67E22]" size={28} />
        </div>
        <div className="text-center space-y-2">
          <p className="font-extrabold text-xl text-[#111111] animate-pulse">
            {statuses[statusIndex]}
          </p>
          <p className="text-sm font-semibold text-[#7F8C8D]">
            Please do not close this window
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full max-w-md flex flex-col items-center gap-6">
      {/* File Dropzone Representation */}
      <label 
        htmlFor="file-upload" 
        className="w-full border-2 border-dashed border-[#D8D2C4] hover:border-[#E67E22] bg-[#FAF7F2] hover:bg-[#FFFDF9] rounded-2xl p-8 flex flex-col items-center justify-center gap-3 cursor-pointer transition-all text-center group"
      >
        <div className="w-12 h-12 rounded-xl bg-white border border-[#E8E2D5] group-hover:border-[#E67E22] flex items-center justify-center text-[#7F8C8D] group-hover:text-[#E67E22] shadow-sm transition-colors">
          {selectedFile ? (
            <CheckCircle size={22} className="text-[#2ECC71]" />
          ) : (
            <UploadCloud size={22} />
          )}
        </div>
        <div>
          <p className="font-bold text-sm text-[#111111]">
            {selectedFile ? selectedFile.name : "Click to select a PDF"}
          </p>
          <p className="text-xs text-[#7F8C8D] font-semibold mt-1">
            {selectedFile ? `${(selectedFile.size / 1024 / 1024).toFixed(2)} MB` : "Or drag and drop your file here"}
          </p>
        </div>
        <input
          id="file-upload"
          type="file"
          accept=".pdf"
          onChange={handleFileChange}
          className="hidden"
        />
      </label>

      {errorMsg && (
        <p className="text-sm font-bold text-[#E74C3C] text-center w-full px-2">
          {errorMsg}
        </p>
      )}

      <Button 
        onClick={handleProcess} 
        disabled={!selectedFile} 
        className="w-full bg-[#E67E22] hover:bg-[#D35400] text-white text-md font-bold py-6 rounded-xl shadow-md transition-all disabled:opacity-50"
      >
        Let's Go!
      </Button>
    </div>
  );
}
