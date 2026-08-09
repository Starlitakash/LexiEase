import requests
import base64
from app.config import settings

class RimeService:
    @staticmethod
    def synthesize(text: str, speaker: str = "celeste", model_id: str = "coda") -> str:
        """
        Sends text to the Rime TTS API and returns a base64 encoded data URI of the WAV audio.
        """
        api_key = settings.RIME_API_KEY
        if not api_key:
            raise ValueError("RIME_API_KEY is not set. Please add it to your .env file.")

        url = "https://users.rime.ai/v1/rime-tts"
        headers = {
            "Authorization": f"Bearer {api_key}",
            "Content-Type": "application/json",
            "Accept": "audio/wav"
        }
        payload = {
            "text": text,
            "speaker": speaker,
            "modelId": model_id
        }

        try:
            response = requests.post(url, headers=headers, json=payload, timeout=30)
            if response.status_code == 200:
                audio_base64 = base64.b64encode(response.content).decode("utf-8")
                return f"data:audio/wav;base64,{audio_base64}"
            else:
                error_msg = f"Rime API Error {response.status_code}: {response.text}"
                print(error_msg)
                raise Exception(error_msg)
        except Exception as e:
            print(f"Error calling Rime API: {e}")
            raise e
