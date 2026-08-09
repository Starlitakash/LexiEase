import uuid
import datetime
from qdrant_client.http import models
from app.services.qdrant_service import QdrantService
from app.services.embedding_service import EmbeddingService

class LearnerMemoryService:
    def __init__(self, qdrant_service: QdrantService, embedding_service: EmbeddingService):
        self.qdrant_service = qdrant_service
        self.embedding_service = embedding_service
        self.collection_name = qdrant_service.memory_collection

    def create_memory(self, user_id: str, document_id: str, concept: str, topic: str, 
                      interaction_type: str, difficulty: str, explanation_preference: str, 
                      summary: str) -> str:
        """
        Creates a learner memory entry and stores it in Qdrant with its embedding.
        """
        memory_id = str(uuid.uuid4())
        timestamp = datetime.datetime.utcnow().isoformat()
        
        # We generate a vector using the summary of the difficulty
        semantic_text = f"Difficulty with concept: {concept}. Topic: {topic}. Summary: {summary}"
        vector = self.embedding_service.embed_text(semantic_text)
        
        point = models.PointStruct(
            id=memory_id,
            vector=vector,
            payload={
                "user_id": user_id,
                "document_id": document_id,
                "concept": concept,
                "topic": topic,
                "interaction_type": interaction_type,
                "difficulty": difficulty,
                "explanation_preference": explanation_preference,
                "summary": summary,
                "timestamp": timestamp
            }
        )
        
        self.qdrant_service.client.upsert(
            collection_name=self.collection_name,
            points=[point]
        )
        
        return memory_id

    def retrieve_relevant_memories(self, user_id: str, query: str, limit: int = 3) -> list[dict]:
        """
        Retrieves memories matching a query, filtered by user_id to prevent leak.
        """
        query_vector = self.embedding_service.embed_text(query)
        
        try:
            response = self.qdrant_service.client.query_points(
                collection_name=self.collection_name,
                query=query_vector,
                query_filter=models.Filter(
                    must=[
                        models.FieldCondition(
                            key="user_id",
                            match=models.MatchValue(value=user_id)
                        )
                    ]
                ),
                limit=limit,
                with_payload=True
            )
            hits = response.points
        except Exception as e:
            print(f"Memory retrieval warning: {e}")
            hits = []
        
        return [
            {
                "memory_id": hit.id,
                "concept": hit.payload.get("concept"),
                "topic": hit.payload.get("topic"),
                "interaction_type": hit.payload.get("interaction_type"),
                "difficulty": hit.payload.get("difficulty"),
                "explanation_preference": hit.payload.get("explanation_preference"),
                "summary": hit.payload.get("summary"),
                "timestamp": hit.payload.get("timestamp"),
                "score": hit.score
            }
            for hit in hits
        ]
