from qdrant_client import QdrantClient
from qdrant_client.http import models
from app.config import settings
from app.services.embedding_service import EmbeddingService

import uuid

class QdrantService:
    def __init__(self, embedding_service: EmbeddingService):
        self.embedding_service = embedding_service
        self.doc_collection = "lexiease_documents"
        self.memory_collection = "learner_memory"

        # Initialize Qdrant client (Cloud or local SQLite fallback)
        if settings.QDRANT_URL:
            try:
                # Set a reasonable timeout so local startup doesn't hang if cloud is offline
                self.client = QdrantClient(
                    url=settings.QDRANT_URL,
                    api_key=settings.QDRANT_API_KEY,
                    timeout=5.0
                )
                # Dry run check to verify host resolution and connectivity
                self.client.collection_exists("test_connection")
            except Exception as e:
                print(f"Warning: Failed to connect to Qdrant Cloud ({e}). Falling back to local disk-based client.")
                self.client = QdrantClient(path="./qdrant_local")
        else:
            # Fallback to a local file-based Qdrant client
            self.client = QdrantClient(path="./qdrant_local")
            
        self.init_collections()

    def init_collections(self):
        vector_size = self.embedding_service.get_vector_size()
        
        # Check and create documents collection
        if not self.client.collection_exists(self.doc_collection):
            self.client.create_collection(
                collection_name=self.doc_collection,
                vectors_config=models.VectorParams(
                    size=vector_size,
                    distance=models.Distance.COSINE
                )
            )
        # Create payload index on document_id for fast filtered queries
        try:
            self.client.create_payload_index(
                collection_name=self.doc_collection,
                field_name="document_id",
                field_schema="keyword"
            )
        except Exception:
            pass  # Index already exists

        # Check and create learner memory collection
        if not self.client.collection_exists(self.memory_collection):
            self.client.create_collection(
                collection_name=self.memory_collection,
                vectors_config=models.VectorParams(
                    size=vector_size,
                    distance=models.Distance.COSINE
                )
            )
        # Create payload index on user_id for fast filtered queries
        try:
            self.client.create_payload_index(
                collection_name=self.memory_collection,
                field_name="user_id",
                field_schema="keyword"
            )
        except Exception:
            pass  # Index already exists

    def insert_document_chunks(self, chunks: list[dict]):
        if not chunks:
            return
        
        texts = [chunk["text"] for chunk in chunks]
        embeddings = self.embedding_service.embed_texts(texts)
        
        points = []
        for idx, chunk in enumerate(chunks):
            # Qdrant requires valid UUIDs or unsigned integers as point IDs
            point_id = str(uuid.uuid5(uuid.NAMESPACE_DNS, chunk["chunk_id"]))
            points.append(
                models.PointStruct(
                    id=point_id,
                    vector=embeddings[idx],
                    payload={
                        "document_id": chunk["document_id"],
                        "page_number": chunk["page_number"],
                        "section": chunk["section"],
                        "text": chunk["text"],
                        "global_index": chunk["global_index"]
                    }
                )
            )
            
        self.client.upsert(
            collection_name=self.doc_collection,
            points=points
        )

    def search_document(self, document_id: str, query: str, limit: int = 4) -> list[dict]:
        query_vector = self.embedding_service.embed_text(query)
        
        response = self.client.query_points(
            collection_name=self.doc_collection,
            query=query_vector,
            query_filter=models.Filter(
                must=[
                    models.FieldCondition(
                        key="document_id",
                        match=models.MatchValue(value=document_id)
                    )
                ]
            ),
            limit=limit,
            with_payload=True
        )
        
        return [
            {
                "chunk_id": hit.id,
                "text": hit.payload["text"],
                "page_number": hit.payload["page_number"],
                "section": hit.payload["section"],
                "global_index": hit.payload["global_index"],
                "score": hit.score
            }
            for hit in response.points
        ]
