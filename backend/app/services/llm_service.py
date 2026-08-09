import json
from openai import OpenAI
from app.config import settings

class LLMService:
    def __init__(self):
        self.api_key = settings.GROQ_API_KEY
        if self.api_key:
            self.client = OpenAI(
                api_key=self.api_key,
                base_url="https://api.groq.com/openai/v1"
            )
        else:
            self.client = None

    def _call_llm(self, system_prompt: str, user_prompt: str, response_format_json: bool = False) -> str:
        if not self.client:
            raise ValueError("GROQ_API_KEY is not set. Please add it to your .env file.")
            
        kwargs = {
            "model": "llama-3.3-70b-versatile",
            "messages": [
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": user_prompt}
            ],
            "temperature": 0.3
        }
        
        if response_format_json:
            kwargs["response_format"] = {"type": "json_object"}
            
        response = self.client.chat.completions.create(**kwargs)
        return response.choices[0].message.content

    def detect_intent(self, user_text: str) -> dict:
        system_prompt = """You are an intent classifier for LexiEase, an AI voice reading companion for dyslexic readers.
Classify the user's spoken command into one of the following intents:
- READ: start or play reading
- PAUSE: pause reading, stop playing
- RESUME: continue or resume reading
- REPEAT: repeat the current paragraph/sentence ("repeat that", "say that again")
- EXPLAIN: explain a specific word or concept ("explain this", "explain what photosynthesis is")
- SIMPLIFY: make the text simpler or easier ("make it simpler", "simplify this page", "give me a simpler explanation")
- SUMMARIZE: summarize the page/section ("summarize this", "give me a summary")
- NAVIGATE: go to another page or section ("go to page 5", "next page", "previous page")
- QUESTION: ask a question about the document content or general knowledge ("what does mitochondria do?")
- QUIZ: start a quiz ("quiz me on this section")

You MUST respond in valid JSON format with keys:
"intent": one of the uppercase strings above (READ, PAUSE, RESUME, REPEAT, EXPLAIN, SIMPLIFY, SUMMARIZE, NAVIGATE, QUESTION, QUIZ)
"target": any extracted parameter, e.g., page number (for NAVIGATE) or concept/word to explain (for EXPLAIN/QUESTION). If none, set to null.
"""
        try:
            res_content = self._call_llm(system_prompt, f"User spoken input: \"{user_text}\"", response_format_json=True)
            return json.loads(res_content)
        except Exception as e:
            print(f"Error detecting intent: {e}")
            return {"intent": "QUESTION", "target": user_text}

    def answer_question(self, chunks: list[dict], memories: list[dict], question: str, reading_level: str = "moderate") -> str:
        # Build context from chunks
        context_parts = []
        for c in chunks:
            context_parts.append(f"[Page {c.get('page_number', 'Unknown')}]: {c.get('text', '')}")
        context_text = "\n\n".join(context_parts)

        # Build context from memory
        memory_parts = []
        for m in memories:
            memory_parts.append(f"- Struggled with concept '{m.get('concept', '')}': Topic: {m.get('topic', '')}, Prefers {m.get('explanation_preference', 'simple')} explanation. Summary of difficulty: {m.get('summary', '')}")
        memory_text = "\n".join(memory_parts) if memory_parts else "No previous learning difficulties recorded."

        system_prompt = f"""You are LexiEase, a friendly, intelligent voice-first reading assistant for people with dyslexia.
Your goal is to answer the user's question clearly, using a dyslexia-friendly style:
- Use clear, friendly tone.
- Avoid overly dense or academic language.
- Keep sentences relatively short and well-spaced.
- Explain concepts using concrete examples or simple analogies.

You are provided with:
1. Document Context (relevant extracts from the current reading material).
2. Learner Semantic Memory (concepts they previously struggled with or their preferences).

Guidelines:
- Ground your answer in the provided Document Context.
- If the answer cannot be found in the Document Context, say so clearly and try to explain the concept generally, but specify that it wasn't in the uploaded document. Do not hallucinate content from the document.
- Adjust your explanation style based on the Learner Semantic Memory if relevant. For example, if they struggled with a concept in the past, incorporate a simpler, clear explanation here.
- The user is listening to this, so make it sound natural when spoken.

Current Reading Level setting for this explanation: {reading_level}.
"""

        user_prompt = f"""Learner Semantic Memory:
{memory_text}

Document Context:
{context_text}

User Question:
"{question}"
"""
        return self._call_llm(system_prompt, user_prompt)

    def simplify_text(self, text_to_simplify: str, memories: list[dict]) -> str:
        # User requested a simpler explanation of a piece of text
        memory_parts = []
        for m in memories:
            memory_parts.append(f"- Struggled with: '{m.get('concept', '')}', prefers: {m.get('explanation_preference', 'simple')}")
        memory_text = "\n".join(memory_parts) if memory_parts else "No previous learning difficulties recorded."

        system_prompt = """You are LexiEase, an AI helper for people with dyslexia.
Your task is to rewrite the input text to make it simpler and easier to understand.
Follow these rules:
1. Use simpler, everyday vocabulary.
2. Keep sentences short.
3. Use concrete analogies or real-life examples where possible.
4. Output the simplified text directly, keeping it natural when spoken aloud. Do not add conversational prefixes like "Sure, here is the simplified text...".
"""
        user_prompt = f"""Learner Memory / Context:
{memory_text}

Text to simplify:
"{text_to_simplify}"
"""
        return self._call_llm(system_prompt, user_prompt)

    def generate_quiz_question(self, text: str) -> dict:
        system_prompt = """You are LexiEase, generating an interactive spoken quiz question based on a paragraph of text.
Create a simple, clear, multiple-choice or short-answer question testing the reader's understanding.
Respond in valid JSON format:
{
  "question": "The text of the quiz question, to be spoken to the user.",
  "correct_answer": "The correct answer to the question.",
  "hint": "A short hint to help the user if they struggle."
}
"""
        res = self._call_llm(system_prompt, f"Source Text:\n\"{text}\"", response_format_json=True)
        return json.loads(res)

    def evaluate_quiz_answer(self, question: str, correct_answer: str, user_answer: str) -> dict:
        system_prompt = """Evaluate the user's spoken answer to the quiz question.
Respond in valid JSON format:
{
  "is_correct": true/false (set to true if the answer is conceptually correct or close),
  "score": integer between 1 and 10,
  "feedback": "A short, encouraging, spoken feedback message explaining why it was right or wrong, and telling them the correct answer if they were wrong."
}
"""
        user_prompt = f"""Question: {question}
Correct Answer: {correct_answer}
User's Answer: {user_answer}
"""
        res = self._call_llm(system_prompt, user_prompt, response_format_json=True)
        return json.loads(res)
