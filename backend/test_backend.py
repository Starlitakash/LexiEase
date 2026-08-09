import sys
import os

# Add app to path
sys.path.append(os.path.dirname(os.path.abspath(__file__)))

print("Testing backend imports and initializations...")

try:
    from app.config import settings
    print("[OK] Config loaded successfully.")
    
    from app.services.pdf_processor import PDFProcessor
    print("[OK] PDFProcessor imported successfully.")
    
    from app.services.embedding_service import EmbeddingService
    embedder = EmbeddingService()
    print("[OK] EmbeddingService initialized successfully.")
    
    # Test local embedding fallback (FastEmbed)
    if not settings.OPENAI_API_KEY:
        print("Testing FastEmbed local generation...")
        vec = embedder.embed_text("Test string")
        print(f"[OK] FastEmbed works! Vector size: {len(vec)}")
    
    from app.services.qdrant_service import QdrantService
    qdrant = QdrantService(embedder)
    print("[OK] QdrantService initialized successfully.")
    
    from app.services.rime_service import RimeService
    print("[OK] RimeService imported successfully.")
    
    from app.services.stt_service import STTService
    stt = STTService()
    print("[OK] STTService initialized successfully.")
    
    from app.services.llm_service import LLMService
    llm = LLMService()
    print("[OK] LLMService initialized successfully.")
    
    from app.services.learner_memory_service import LearnerMemoryService
    mem = LearnerMemoryService(qdrant, embedder)
    print("[OK] LearnerMemoryService initialized successfully.")
    
    from app.services.reading_progress_service import ReadingProgressService
    progress = ReadingProgressService()
    print("[OK] ReadingProgressService initialized successfully.")
    
    print("\nALL SERVICES IMPORTED AND INITIALIZED SUCCESSFULLY!")
except Exception as e:
    print(f"\n[ERROR] Test failed: {e}")
    sys.exit(1)
