import datetime
from sqlalchemy import create_engine, Column, Integer, String, Float, DateTime, select
from sqlalchemy.orm import declarative_base, sessionmaker
from app.config import settings

Base = declarative_base()

class DBReadingProgress(Base):
    __tablename__ = 'reading_progress'
    
    id = Column(Integer, primary_key=True, autoincrement=True)
    user_id = Column(String, index=True, nullable=False)
    document_id = Column(String, index=True, nullable=False)
    page_number = Column(Integer, nullable=False)
    chunk_id = Column(String, nullable=False)
    progress_percentage = Column(Float, default=0.0)
    updated_at = Column(DateTime, default=datetime.datetime.utcnow, onupdate=datetime.datetime.utcnow)

class DBDocument(Base):
    __tablename__ = 'documents'
    
    id = Column(String, primary_key=True)
    title = Column(String, nullable=False)
    file_path = Column(String, nullable=True)
    total_pages = Column(Integer, default=1)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)

class ReadingProgressService:
    def __init__(self):
        db_url = settings.DATABASE_URL
        if db_url.startswith("postgres://"):
            db_url = db_url.replace("postgres://", "postgresql://", 1)
            
        connect_args = {}
        if db_url.startswith("sqlite"):
            connect_args = {"check_same_thread": False}
            
        self.engine = create_engine(db_url, connect_args=connect_args)
        Base.metadata.create_all(self.engine)
        self.SessionLocal = sessionmaker(bind=self.engine)

    def save_progress(self, user_id: str, document_id: str, page_number: int, chunk_id: str, progress_percentage: float):
        with self.SessionLocal() as session:
            # Check if progress already exists
            db_progress = session.query(DBReadingProgress).filter_by(
                user_id=user_id, document_id=document_id
            ).first()

            if db_progress:
                db_progress.page_number = page_number
                db_progress.chunk_id = chunk_id
                db_progress.progress_percentage = progress_percentage
                db_progress.updated_at = datetime.datetime.utcnow()
            else:
                db_progress = DBReadingProgress(
                    user_id=user_id,
                    document_id=document_id,
                    page_number=page_number,
                    chunk_id=chunk_id,
                    progress_percentage=progress_percentage
                )
                session.add(db_progress)
            session.commit()

    def get_progress(self, user_id: str, document_id: str) -> dict:
        with self.SessionLocal() as session:
            db_progress = session.query(DBReadingProgress).filter_by(
                user_id=user_id, document_id=document_id
            ).first()
            if db_progress:
                return {
                    "page_number": db_progress.page_number,
                    "chunk_id": db_progress.chunk_id,
                    "progress_percentage": db_progress.progress_percentage,
                    "updated_at": db_progress.updated_at.isoformat()
                }
            return {
                "page_number": 1,
                "chunk_id": None,
                "progress_percentage": 0.0,
                "updated_at": None
            }

    def register_document(self, doc_id: str, title: str, file_path: str = None, total_pages: int = 1):
        with self.SessionLocal() as session:
            db_doc = session.query(DBDocument).filter_by(id=doc_id).first()
            if not db_doc:
                db_doc = DBDocument(
                    id=doc_id,
                    title=title,
                    file_path=file_path,
                    total_pages=total_pages
                )
                session.add(db_doc)
                session.commit()

    def get_documents(self) -> list[dict]:
        with self.SessionLocal() as session:
            docs = session.query(DBDocument).order_by(DBDocument.created_at.desc()).all()
            return [
                {
                    "id": d.id,
                    "title": d.title,
                    "file_path": d.file_path,
                    "total_pages": d.total_pages,
                    "created_at": d.created_at.isoformat()
                }
                for d in docs
            ]

    def get_document(self, doc_id: str) -> dict:
        with self.SessionLocal() as session:
            d = session.query(DBDocument).filter_by(id=doc_id).first()
            if d:
                return {
                    "id": d.id,
                    "title": d.title,
                    "file_path": d.file_path,
                    "total_pages": d.total_pages,
                    "created_at": d.created_at.isoformat()
                }
            return None
