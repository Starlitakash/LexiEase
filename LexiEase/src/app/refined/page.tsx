"use client";
import { useState, useEffect, useRef } from "react";
import { Volume2, PauseCircle, Loader2 } from "lucide-react";
import { Button } from "../../components/ui/button";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";

export default function Refined() {
  const [isPlayingRefined, setIsPlayingRefined] = useState(false);
  const [isPlayingSummary, setIsPlayingSummary] = useState(false);
  const [isLoadingAudio, setIsLoadingAudio] = useState<"refined" | "summary" | null>(null);

  const [refinedText, setRefinedText] = useState<string>("");
  const [defaultText, setDefaultText] = useState<string | null>("");
  const [summary, setSummary] = useState<string>("");
  const [rephrased, setRephrased] = useState<string>("");
  const [level, setLevel] = useState<string>("moderate");

  const activeAudioRef = useRef<HTMLAudioElement | null>(null);

  // Load saved text & process with AI
  useEffect(() => {
    const savedText = sessionStorage.getItem("pdfText");
    setDefaultText(savedText);

    if (savedText) {
      setRefinedText(savedText);

      const fetchRefinedText = async () => {
        try {
          const res = await fetch("/api/ai-process", {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              inputText: savedText,
              readingLevel: level || "default",
            }),
          });
          const data = await res.json();

          if (res.ok) {
            if (data.summary !== undefined) {
              setSummary(data.summary);
            }
            if (data.rephrased !== undefined) {
              setRephrased(data.rephrased);
            }
          } else {
            console.error("AI Error:", data.error);
            setSummary(`AI Error: ${data.error || "Failed to process text."}`);
          }
        } catch (error) {
          console.error("Error calling AI API:", error);
          setSummary("Error connecting to AI backend.");
        }
      };

      fetchRefinedText();
    } else {
      setRefinedText("No text found in session.");
    }
  }, [level]);

  // Clean up audio playback when component unmounts
  useEffect(() => {
    return () => {
      if (activeAudioRef.current) {
        activeAudioRef.current.pause();
        activeAudioRef.current = null;
      }
    };
  }, []);

  // Microsoft Edge TTS handler
  const handleToggleSpeak = async (textToSpeak: string, section: "refined" | "summary") => {
    const isCurrentlyPlaying = section === "refined" ? isPlayingRefined : isPlayingSummary;

    // Stop current playback if playing
    if (activeAudioRef.current) {
      activeAudioRef.current.pause();
      activeAudioRef.current = null;
      setIsPlayingRefined(false);
      setIsPlayingSummary(false);
      if (isCurrentlyPlaying) return;
    }

    if (!textToSpeak) return;

    try {
      setIsLoadingAudio(section);
      const res = await fetch("/api/tts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: textToSpeak, voice: "en-US-AvaNeural" }),
      });
      const data = await res.json();

      setIsLoadingAudio(null);

      if (!res.ok || !data.audioUrl) {
        alert(`TTS Error: ${data.error || "Failed to generate speech."}`);
        return;
      }

      const audio = new Audio(data.audioUrl);
      activeAudioRef.current = audio;

      audio.onended = () => {
        setIsPlayingRefined(false);
        setIsPlayingSummary(false);
        activeAudioRef.current = null;
      };

      audio.onerror = () => {
        setIsPlayingRefined(false);
        setIsPlayingSummary(false);
        activeAudioRef.current = null;
      };

      if (section === "refined") setIsPlayingRefined(true);
      else setIsPlayingSummary(true);

      await audio.play();
    } catch (err) {
      console.error("TTS play error:", err);
      setIsLoadingAudio(null);
      setIsPlayingRefined(false);
      setIsPlayingSummary(false);
    }
  };

  const handleLevelChange = (value: string) => {
    setLevel(value);
  };

  const displayText = rephrased || defaultText || "";
  const formattedRephrased = displayText
    .replace(/\.\s*/g, ".\n")
    .split("\n")
    .map((line, index) => <p key={index}>{line.trim()}</p>);

  return (
    <>
      <div className="h-screen grid grid-cols-[1.5fr_3fr_3fr] gap-4 p-4">
        {/* Left column - static */}
        <div className="border-2 p-4">
          <h2 className="font-bold text-3xl mb-2 pt-2 pb-12">Adjustments</h2>
          <h3 className="pb-4 font-bold text-xl">Difficulty</h3>
          <RadioGroup
            defaultValue="option-one"
            value={level}
            onValueChange={handleLevelChange}
          >
            <div className="flex items-center space-x-2">
              <RadioGroupItem value="mild" id="mild" />
              <Label htmlFor="mild" className="text-lg font-bold">
                Mild
              </Label>
            </div>
            <div className="flex items-center space-x-2">
              <RadioGroupItem value="moderate" id="moderate" />
              <Label htmlFor="moderate" className="text-lg font-bold">
                Moderate
              </Label>
            </div>
            <div className="flex items-center space-x-2">
              <RadioGroupItem value="severe" id="severe" />
              <Label htmlFor="severe" className="text-lg font-bold">
                Severe
              </Label>
            </div>
          </RadioGroup>
        </div>

        {/* Middle column - scrollable Refined Text */}
        <div className="border-2 p-4 overflow-y-auto h-full">
          <div className="flex flex-row gap-4 pt-2 pb-6 items-center">
            <h2 className="font-bold text-4xl mb-2">Refined Text</h2>
            <Button
              className="w-10 h-10 p-2"
              disabled={isLoadingAudio === "refined"}
              onClick={() => handleToggleSpeak(displayText, "refined")}
            >
              {isLoadingAudio === "refined" ? (
                <Loader2 className="animate-spin" size={32} />
              ) : isPlayingRefined ? (
                <PauseCircle size={32} />
              ) : (
                <Volume2 size={32} />
              )}
            </Button>
          </div>

          <div className="space-y-4 leading-10 text-xl font-bold">
            {formattedRephrased}
          </div>
        </div>

        {/* Right column - scrollable Summary */}
        <div className="border-2 p-4 overflow-y-auto h-full">
          <div className="flex flex-row gap-4 pt-2 pb-6 items-center">
            <h2 className="font-bold text-4xl mb-2">Summary</h2>
            <Button
              className="w-10 h-10 p-2"
              disabled={isLoadingAudio === "summary"}
              onClick={() => handleToggleSpeak(summary, "summary")}
            >
              {isLoadingAudio === "summary" ? (
                <Loader2 className="animate-spin" size={32} />
              ) : isPlayingSummary ? (
                <PauseCircle size={32} />
              ) : (
                <Volume2 size={32} />
              )}
            </Button>
          </div>

          <div className="space-y-4 leading-10 text-xl font-bold">
            {summary || "Loading summary... just a second!"}
          </div>
        </div>
      </div>
    </>
  );
}
