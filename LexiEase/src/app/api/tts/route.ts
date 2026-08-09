export const runtime = "nodejs";

import { NextRequest, NextResponse } from "next/server";
import { Communicate } from "edge-tts-universal";

export async function POST(req: NextRequest) {
  try {
    const { text, voice = "en-US-AvaNeural" } = await req.json();

    if (!text || typeof text !== "string") {
      return NextResponse.json({ error: "Text string is required" }, { status: 400 });
    }

    const comm = new Communicate(text, {
      voice: voice,
      rate: "-5%",
      pitch: "+0Hz",
    });

    const chunks: Buffer[] = [];
    for await (const chunk of comm.stream()) {
      if (chunk.type === "audio" && chunk.data) {
        chunks.push(Buffer.from(chunk.data));
      }
    }

    const audioBuffer = Buffer.concat(chunks);
    if (audioBuffer.length === 0) {
      return NextResponse.json({ error: "Failed to generate audio stream" }, { status: 500 });
    }

    const audioBase64 = audioBuffer.toString("base64");

    return NextResponse.json({
      audioUrl: `data:audio/mp3;base64,${audioBase64}`,
    });
  } catch (error: any) {
    console.error("Edge TTS Error:", error);
    return NextResponse.json(
      { error: error?.message || "Edge TTS generation failed" },
      { status: 500 }
    );
  }
}

export async function GET(req: NextRequest) {
  const text = req.nextUrl.searchParams.get("text");
  if (!text) {
    return NextResponse.json({ error: "Text parameter is required" }, { status: 400 });
  }

  try {
    const comm = new Communicate(text, {
      voice: "en-US-AvaNeural",
      rate: "-5%",
    });

    const chunks: Buffer[] = [];
    for await (const chunk of comm.stream()) {
      if (chunk.type === "audio" && chunk.data) {
        chunks.push(Buffer.from(chunk.data));
      }
    }

    const audioBuffer = Buffer.concat(chunks);
    const audioBase64 = audioBuffer.toString("base64");

    return NextResponse.json({
      audioUrl: `data:audio/mp3;base64,${audioBase64}`,
    });
  } catch (error: any) {
    console.error("Edge TTS GET Error:", error);
    return NextResponse.json({ error: "Edge TTS failed" }, { status: 500 });
  }
}