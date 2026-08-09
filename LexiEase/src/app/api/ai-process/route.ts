export const runtime = "nodejs";

import Groq from "groq-sdk";

export async function POST(req: Request) {
  try {
    const apiKey = process.env.GROQ_API_KEY?.trim();
    if (!apiKey || apiKey.includes("your_groq_api_key")) {
      return new Response(
        JSON.stringify({ error: "GROQ_API_KEY is invalid or missing in .env.local." }),
        { status: 500, headers: { "Content-Type": "application/json" } }
      );
    }

    const groq = new Groq({ apiKey });
    const { inputText, readingLevel } = await req.json();

    // System prompt must explicitly contain lowercase "json" for Groq response_format: { type: "json_object" }
    const baseSystemPrompt =
      `You are an assistant that helps summarize and rephrase text for people with dyslexia. Always be clear and friendly. You MUST respond in valid json format containing two key-value pairs: "summary" and "rephrased". For the rephrased text, put each sentence on a new line using newline characters.`;

    let userPrompt = `Here is the input text:\n\n"${inputText}"\n\nPlease return a json object with "summary" and "rephrased". Summarize it concisely.`;

    if (readingLevel !== "default") {
      userPrompt += `\n\nRephrase the original text using a ${readingLevel} tone and reading difficulty level for dyslexia support.`;
    } else {
      userPrompt += `\n\nDo not rephrase the text; set the "rephrased" field to an empty string.`;
    }

    const response = await groq.chat.completions.create({
      model: "llama-3.3-70b-versatile",
      messages: [
        { role: "system", content: baseSystemPrompt },
        { role: "user", content: userPrompt },
      ],
      temperature: 0.5,
      response_format: { type: "json_object" },
    });

    const rawOutput = response.choices[0]?.message?.content;
    const parsed = JSON.parse(rawOutput || "{}");

    return new Response(JSON.stringify(parsed), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  } catch (error: any) {
    console.error("AI Process Error:", error);
    const errorMessage = error?.message || error?.error?.message || "Failed to process text with Groq.";
    return new Response(JSON.stringify({ error: errorMessage }), {
      status: 500,
      headers: { "Content-Type": "application/json" },
    });
  }
}
