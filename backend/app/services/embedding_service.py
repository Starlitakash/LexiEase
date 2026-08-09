import os
from app.config import settings

class EmbeddingService:
    def __init__(self):
        self.use_openai = bool(settings.OPENAI_API_KEY)
        self._fastembed_model = None
        
        if self.use_openai:
            import openai
            self.client = openai.OpenAI(api_key=settings.OPENAI_API_KEY)

    @property
    def fastembed_model(self):
        if self._fastembed_model is None:
            from fastembed import TextEmbedding
            self._fastembed_model = TextEmbedding()
        return self._fastembed_model

    def get_vector_size(self) -> int:
        if self.use_openai:
            return 1536  # text-embedding-3-small
        else:
            return 384  # BAAI/bge-small-en-v1.5

    def embed_text(self, text: str) -> list[float]:
        if self.use_openai:
            response = self.client.embeddings.create(
                input=[text],
                model="text-embedding-3-small"
            )
            return response.data[0].embedding
        else:
            embeddings_generator = self.fastembed_model.embed([text])
            return list(next(embeddings_generator))

    def embed_texts(self, texts: list[str]) -> list[list[float]]:
        if not texts:
            return []
        if self.use_openai:
            response = self.client.embeddings.create(
                input=texts,
                model="text-embedding-3-small"
            )
            return [data.embedding for data in response.data]
        else:
            embeddings_generator = self.fastembed_model.embed(texts)
            return [list(emb) for emb in embeddings_generator]
