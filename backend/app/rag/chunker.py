"""
Document Chunker module for ArchLens RAG.
Performs header-aware and token/word-bounded chunking with overlap,
preserves complete document metadata, and generates deterministic chunk IDs.
"""
import hashlib
import re
from typing import List, Optional
from pydantic import BaseModel, Field
from app.rag.document_loader import KnowledgeDocument


class DocumentChunk(BaseModel):
    chunk_id: str = Field(..., description="Deterministic chunk identifier: <doc_id>#c<index>")
    doc_id: str = Field(..., description="Parent document identifier")
    title: str = Field(..., description="Parent document title")
    organization: str = Field(..., description="Source organization")
    source_url: str = Field(..., description="Official source URL")
    category: str = Field(..., description="Architectural category")
    topic: str = Field(..., description="Specific architectural topic")
    section: str = Field(..., description="Heading or section name the chunk belongs to")
    content: str = Field(..., description="Cleaned chunk text content")
    content_hash: str = Field(..., description="SHA-256 hash of the chunk text for deduplication")
    chunk_index: int = Field(..., description="Zero-based chunk sequence index within document")
    token_count_approx: int = Field(..., description="Approximate word/token count")


def approximate_token_count(text: str) -> int:
    """
    Approximates token count based on whitespace and punctuation splitting.
    Typically, 1 token ≈ 0.75 words, so len(words) * 1.3 ≈ token count.
    """
    words = text.split()
    return int(len(words) * 1.3)


class DocumentChunker:
    def __init__(self, target_chunk_size: int = 500, overlap: int = 80):
        self.target_chunk_size = target_chunk_size
        self.overlap = overlap

    def split_into_sections(self, content: str) -> List[tuple[str, str]]:
        """
        Splits markdown document by # or ## headings, returning list of (section_title, section_text).
        """
        lines = content.split("\n")
        sections: List[tuple[str, str]] = []
        current_heading = "Overview"
        current_lines: List[str] = []

        heading_pattern = re.compile(r"^(#{1,3})\s+(.+)$")

        for line in lines:
            match = heading_pattern.match(line.strip())
            if match:
                if current_lines:
                    sec_text = "\n".join(current_lines).strip()
                    if sec_text:
                        sections.append((current_heading, sec_text))
                    current_lines = []
                current_heading = match.group(2).strip()
            else:
                current_lines.append(line)

        if current_lines:
            sec_text = "\n".join(current_lines).strip()
            if sec_text:
                sections.append((current_heading, sec_text))

        return sections

    def chunk_document(self, doc: KnowledgeDocument) -> List[DocumentChunk]:
        """
        Chunks a single KnowledgeDocument while preserving section context and metadata.
        """
        sections = self.split_into_sections(doc.content)
        chunks: List[DocumentChunk] = []
        chunk_idx = 0

        for section_title, section_text in sections:
            paragraphs = [p.strip() for p in section_text.split("\n\n") if p.strip()]
            if not paragraphs:
                continue

            current_chunk_paragraphs: List[str] = []
            current_tokens = 0

            for para in paragraphs:
                para_tokens = approximate_token_count(para)
                if current_tokens + para_tokens > self.target_chunk_size and current_chunk_paragraphs:
                    chunk_text = "\n\n".join(current_chunk_paragraphs)
                    chunk_id = f"{doc.id}#c{chunk_idx:02d}"
                    content_hash = hashlib.sha256(chunk_text.encode("utf-8")).hexdigest()

                    chunks.append(
                        DocumentChunk(
                            chunk_id=chunk_id,
                            doc_id=doc.id,
                            title=doc.title,
                            organization=doc.organization,
                            source_url=doc.source_url,
                            category=doc.category,
                            topic=doc.topic,
                            section=section_title,
                            content=chunk_text,
                            content_hash=content_hash,
                            chunk_index=chunk_idx,
                            token_count_approx=approximate_token_count(chunk_text),
                        )
                    )
                    chunk_idx += 1

                    # Retain last paragraph for overlap if within overlap budget
                    if approximate_token_count(current_chunk_paragraphs[-1]) <= self.overlap:
                        current_chunk_paragraphs = [current_chunk_paragraphs[-1], para]
                        current_tokens = approximate_token_count(current_chunk_paragraphs[0]) + para_tokens
                    else:
                        current_chunk_paragraphs = [para]
                        current_tokens = para_tokens
                else:
                    current_chunk_paragraphs.append(para)
                    current_tokens += para_tokens

            if current_chunk_paragraphs:
                chunk_text = "\n\n".join(current_chunk_paragraphs)
                chunk_id = f"{doc.id}#c{chunk_idx:02d}"
                content_hash = hashlib.sha256(chunk_text.encode("utf-8")).hexdigest()

                chunks.append(
                    DocumentChunk(
                        chunk_id=chunk_id,
                        doc_id=doc.id,
                        title=doc.title,
                        organization=doc.organization,
                        source_url=doc.source_url,
                        category=doc.category,
                        topic=doc.topic,
                        section=section_title,
                        content=chunk_text,
                        content_hash=content_hash,
                        chunk_index=chunk_idx,
                        token_count_approx=approximate_token_count(chunk_text),
                    )
                )
                chunk_idx += 1

        return chunks

    def chunk_all(self, docs: List[KnowledgeDocument]) -> List[DocumentChunk]:
        """
        Chunks an entire collection of documents with deduplication.
        """
        all_chunks: List[DocumentChunk] = []
        seen_hashes = set()

        for doc in docs:
            doc_chunks = self.chunk_document(doc)
            for chunk in doc_chunks:
                if chunk.content_hash not in seen_hashes:
                    seen_hashes.add(chunk.content_hash)
                    all_chunks.append(chunk)

        return all_chunks
