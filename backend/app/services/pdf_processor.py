import re
import fitz  # PyMuPDF

class PDFProcessor:
    @staticmethod
    def clean_text(text: str) -> str:
        # Replace multiple spaces/newlines with a single space
        text = re.sub(r'\s+', ' ', text)
        return text.strip()

    @classmethod
    def chunk_text(cls, text: str, chunk_size: int = 500, overlap: int = 50) -> list[str]:
        # Split text into sentences to avoid breaking mid-sentence if possible
        sentences = re.split(r'(?<=[.!?])\s+', text)
        chunks = []
        current_chunk = []
        current_length = 0

        for sentence in sentences:
            sentence_len = len(sentence)
            if current_length + sentence_len > chunk_size and current_chunk:
                chunks.append(" ".join(current_chunk))
                # Form overlapping chunk
                overlap_text = []
                overlap_len = 0
                for s in reversed(current_chunk):
                    if overlap_len + len(s) < overlap:
                        overlap_text.insert(0, s)
                        overlap_len += len(s)
                    else:
                        break
                current_chunk = overlap_text
                current_length = sum(len(s) for s in current_chunk)
            
            current_chunk.append(sentence)
            current_length += sentence_len
            
        if current_chunk:
            chunks.append(" ".join(current_chunk))
            
        return chunks

    @classmethod
    def extract_and_chunk(cls, file_path: str, doc_id: str) -> list[dict]:
        doc = fitz.open(file_path)
        processed_chunks = []
        global_chunk_idx = 0

        for page_idx, page in enumerate(doc):
            page_num = page_idx + 1
            text = page.get_text()
            cleaned_text = cls.clean_text(text)
            
            if not cleaned_text:
                continue

            page_chunks = cls.chunk_text(cleaned_text)
            for chunk_idx, chunk in enumerate(page_chunks):
                processed_chunks.append({
                    "document_id": doc_id,
                    "page_number": page_num,
                    "section": f"Page {page_num}",
                    "chunk_id": f"{doc_id}_p{page_num}_c{chunk_idx}",
                    "text": chunk,
                    "global_index": global_chunk_idx
                })
                global_chunk_idx += 1

        return processed_chunks
