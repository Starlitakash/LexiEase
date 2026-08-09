import os
import uuid
import shutil
from fastapi import FastAPI, UploadFile, File, Form, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import Optional

from app.config import settings
from app.services.pdf_processor import PDFProcessor
from app.services.embedding_service import EmbeddingService
from app.services.qdrant_service import QdrantService
from app.services.rime_service import RimeService
from app.services.stt_service import STTService
from app.services.llm_service import LLMService
from app.services.learner_memory_service import LearnerMemoryService
from app.services.reading_progress_service import ReadingProgressService

# Initialize FastAPI App
app = FastAPI(title="LexiEase V2 API", description="FastAPI voice-first reading backend")

# Configure CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # Next.js frontend port
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Ensure uploads folder exists
UPLOAD_DIR = "./uploads"
os.makedirs(UPLOAD_DIR, exist_ok=True)

# Initialize Services
embedding_service = EmbeddingService()
qdrant_service = QdrantService(embedding_service)
rime_service = RimeService()
stt_service = STTService()
llm_service = LLMService()
learner_memory_service = LearnerMemoryService(qdrant_service, embedding_service)
progress_service = ReadingProgressService()

# Pydantic Schemas
class SpeakRequest(BaseModel):
    text: str
    speaker: Optional[str] = "celeste"
    modelId: Optional[str] = "coda"

class ChatRequest(BaseModel):
    document_id: str
    question: str
    user_id: str
    reading_level: Optional[str] = "moderate"

class SimplifyRequest(BaseModel):
    text: str
    user_id: str

class IntentRequest(BaseModel):
    text: str
    user_id: str
    document_id: str

class ProgressRequest(BaseModel):
    user_id: str
    document_id: str
    page_number: int
    chunk_id: str
    progress_percentage: float

class MemoryRequest(BaseModel):
    user_id: str
    document_id: str
    concept: str
    topic: str
    interaction_type: str
    difficulty: str
    explanation_preference: str
    summary: str

class QuizGenerateRequest(BaseModel):
    text: str

class QuizEvaluateRequest(BaseModel):
    question: str
    correct_answer: str
    user_answer: str

# API Endpoints
@app.post("/api/upload")
async def upload_document(file: UploadFile = File(...), user_id: str = Form("default_user")):
    if not file.filename.lower().endswith(".pdf"):
        raise HTTPException(status_code=400, detail="Only PDF files are supported.")
    
    doc_id = str(uuid.uuid4())
    file_path = os.path.join(UPLOAD_DIR, f"{doc_id}_{file.filename}")
    
    try:
        # Save file locally
        with open(file_path, "wb") as buffer:
            shutil.copyfileobj(file.file, buffer)
            
        # Parse and chunk text
        chunks = PDFProcessor.extract_and_chunk(file_path, doc_id)
        if not chunks:
            raise HTTPException(status_code=422, detail="No readable text found in PDF.")
            
        # Insert chunks into Qdrant
        qdrant_service.insert_document_chunks(chunks)
        
        # Calculate total pages
        total_pages = max(c["page_number"] for c in chunks) if chunks else 1
        
        # Register document metadata in local database
        progress_service.register_document(
            doc_id=doc_id,
            title=file.filename,
            file_path=file_path,
            total_pages=total_pages
        )
        
        return {
            "document_id": doc_id,
            "title": file.filename,
            "total_chunks": len(chunks),
            "total_pages": total_pages
        }
    except Exception as e:
        print(f"Upload error: {e}")
        # Clean up file on failure
        if os.path.exists(file_path):
            os.remove(file_path)
        raise HTTPException(status_code=500, detail=f"Failed to process document: {str(e)}")

@app.get("/api/documents")
def list_documents():
    return progress_service.get_documents()

@app.get("/api/documents/{doc_id}")
def get_document(doc_id: str):
    doc_meta = progress_service.get_document(doc_id)
    if not doc_meta:
        raise HTTPException(status_code=404, detail="Document not found")
        
    try:
        from qdrant_client.http import models
        # Fetch chunks from Qdrant scroll API
        results, _ = qdrant_service.client.scroll(
            collection_name=qdrant_service.doc_collection,
            scroll_filter=models.Filter(
                must=[
                    models.FieldCondition(
                        key="document_id",
                        match=models.MatchValue(value=doc_id)
                    )
                ]
            ),
            limit=1000,
            with_payload=True
        )
        
        # Format and sort chunks in reading order
        chunks = [
            {
                "chunk_id": pt.id,
                "text": pt.payload["text"],
                "page_number": pt.payload["page_number"],
                "section": pt.payload["section"],
                "global_index": pt.payload["global_index"]
            }
            for pt in results
        ]
        chunks.sort(key=lambda x: x["global_index"])
        
        return {
            "metadata": doc_meta,
            "chunks": chunks
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error reading document chunks: {str(e)}")

@app.post("/api/speak")
def text_to_speech(req: SpeakRequest):
    try:
        audio_url = rime_service.synthesize(req.text, req.speaker, req.modelId)
        return {"audioUrl": audio_url}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/api/stt")
async def speech_to_text(file: UploadFile = File(...)):
    try:
        audio_bytes = await file.read()
        transcript = stt_service.transcribe(audio_bytes, file.filename)
        return {"text": transcript}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/api/chat")
def chat_with_document(req: ChatRequest):
    try:
        # Retrieve document context chunks
        chunks = qdrant_service.search_document(req.document_id, req.question, limit=4)
        
        # Retrieve relevant learner memory
        memories = learner_memory_service.retrieve_relevant_memories(req.user_id, req.question, limit=3)
        
        # Generate LLM Response
        answer = llm_service.answer_question(chunks, memories, req.question, req.reading_level)
        
        # Synthesize Speech via Rime
        audio_url = None
        if settings.RIME_API_KEY:
            try:
                audio_url = rime_service.synthesize(answer)
            except Exception as e:
                print(f"Rime voice synthesis failed for chat: {e}")
                
        return {
            "text": answer,
            "audioUrl": audio_url,
            "retrieved_chunks": chunks
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/api/simplify")
def simplify_concept(req: SimplifyRequest):
    try:
        # Retrieve relevant learner memories to shape the explanation style
        memories = learner_memory_service.retrieve_relevant_memories(req.user_id, req.text, limit=3)
        
        # Simplify Concept via LLM
        simplified = llm_service.simplify_text(req.text, memories)
        
        # Synthesize Speech via Rime
        audio_url = None
        if settings.RIME_API_KEY:
            try:
                audio_url = rime_service.synthesize(simplified)
            except Exception as e:
                print(f"Rime voice synthesis failed for simplify: {e}")
                
        return {
            "text": simplified,
            "audioUrl": audio_url
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/api/intent")
def detect_intent(req: IntentRequest):
    try:
        intent_info = llm_service.detect_intent(req.text)
        return intent_info
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/api/progress")
def save_progress(req: ProgressRequest):
    try:
        progress_service.save_progress(
            user_id=req.user_id,
            document_id=req.document_id,
            page_number=req.page_number,
            chunk_id=req.chunk_id,
            progress_percentage=req.progress_percentage
        )
        return {"status": "success"}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/api/progress/{doc_id}")
def get_progress(doc_id: str, user_id: str = "default_user"):
    try:
        return progress_service.get_progress(user_id, doc_id)
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/api/memory")
def add_learner_memory(req: MemoryRequest):
    try:
        memory_id = learner_memory_service.create_memory(
            user_id=req.user_id,
            document_id=req.document_id,
            concept=req.concept,
            topic=req.topic,
            interaction_type=req.interaction_type,
            difficulty=req.difficulty,
            explanation_preference=req.explanation_preference,
            summary=req.summary
        )
        return {"status": "success", "memory_id": memory_id}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/api/dashboard")
def get_dashboard(user_id: str = "default_user"):
    try:
        docs = progress_service.get_documents()
        
        concepts_explored = 0
        difficult_concepts = []
        
        # Retrieve all memories for this user from Qdrant scroll API
        try:
            from qdrant_client.http import models
            results, _ = qdrant_service.client.scroll(
                collection_name=qdrant_service.memory_collection,
                scroll_filter=models.Filter(
                    must=[
                        models.FieldCondition(
                            key="user_id",
                            match=models.MatchValue(value=user_id)
                        )
                    ]
                ),
                limit=1000,
                with_payload=True
            )
            
            concepts_explored = len(results)
            
            # Extract difficult concepts
            for pt in results:
                difficulty = pt.payload.get("difficulty", "medium").lower()
                if difficulty in ["high", "medium"]:
                    concept = pt.payload.get("concept")
                    topic = pt.payload.get("topic")
                    summary = pt.payload.get("summary")
                    if concept and concept not in [c["concept"] for c in difficult_concepts]:
                        difficult_concepts.append({
                            "concept": concept,
                            "topic": topic,
                            "difficulty": difficulty,
                            "summary": summary
                        })
        except Exception as e:
            # Memory collection may not have index yet or be empty — just return empty
            print(f"Dashboard memory fetch warning: {e}")
                    
        return {
            "documents_count": len(docs),
            "concepts_explored": concepts_explored,
            "difficult_concepts": difficult_concepts
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/api/quiz/generate")
def generate_quiz(req: QuizGenerateRequest):
    try:
        return llm_service.generate_quiz_question(req.text)
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/api/quiz/evaluate")
def evaluate_quiz(req: QuizEvaluateRequest):
    try:
        return llm_service.evaluate_quiz_answer(req.question, req.correct_answer, req.user_answer)
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
