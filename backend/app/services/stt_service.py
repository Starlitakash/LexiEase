import os
from openai import OpenAI
from app.config import settings

class STTService:
    def __init__(self):
        self.api_key = settings.GROQ_API_KEY
        if self.api_key:
            self.client = OpenAI(
                api_key=self.api_key,
                base_url="https://api.groq.com/openai/v1"
            )
        else:
            self.client = None

    def transcribe(self, audio_bytes: bytes, filename: str = "audio.wav") -> str:
        if not self.client:
            raise ValueError("GROQ_API_KEY is not set. Please add it to your .env file.")
            
        try:
            # Send file bytes to Groq transcription endpoint
            response = self.client.audio.transcriptions.create(
                model="whisper-large-v3",
                file=(filename, audio_bytes, "audio/wav")
            )
            return response.text
        except Exception as e:
            print(f"Error in transcription service: {e}")
            raise e
