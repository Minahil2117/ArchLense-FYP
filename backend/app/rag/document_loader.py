"""
Document Loader module for ArchLens RAG.
Recursively loads Markdown, text, and optional PDF documents, parses frontmatter metadata,
cleans formatting artifacts, and returns normalized KnowledgeDocument structures.
"""
import logging
import os
import re
from pathlib import Path
from typing import Dict, List, Optional
import yaml
from pydantic import BaseModel, Field

logger = logging.getLogger("archlens.rag.document_loader")


class KnowledgeDocument(BaseModel):
    id: str = Field(..., description="Unique document slug / ID")
    title: str = Field(..., description="Human-readable title")
    organization: str = Field(..., description="Source organization (e.g., AWS, Azure, OWASP)")
    source_url: str = Field(..., description="Official reference URL")
    category: str = Field(..., description="Category: microservices, security, scalability, cost_and_maintenance")
    topic: str = Field(..., description="Granular architectural topic tag")
    retrieval_date: Optional[str] = Field(None, description="Retrieval date")
    file_path: str = Field(..., description="Relative or absolute file path")
    content: str = Field(..., description="Full cleaned document text")


def parse_frontmatter_and_content(file_content: str) -> tuple[Dict[str, str], str]:
    """
    Extracts YAML frontmatter from document header if present,
    and returns (metadata_dict, body_content).
    """
    frontmatter_pattern = re.compile(r"^---\s*\n(.*?)\n---\s*\n", re.DOTALL)
    match = frontmatter_pattern.match(file_content)
    if match:
        yaml_text = match.group(1)
        body = file_content[match.end():].strip()
        try:
            metadata = yaml.safe_load(yaml_text) or {}
            if not isinstance(metadata, dict):
                return {}, body
            return metadata, body
        except Exception as err:
            logger.warning(f"[DocumentLoader] Failed to parse YAML frontmatter: {err}")
            return {}, file_content.strip()
    return {}, file_content.strip()


def clean_markdown_text(text: str) -> str:
    """
    Cleans markdown and extracted PDF formatting artifacts while preserving
    code snippets, section headings, and list items.
    """
    text = text.replace("\r\n", "\n")
    text = re.sub(r"\n{3,}", "\n\n", text)
    lines = [line.rstrip() for line in text.split("\n")]
    return "\n".join(lines).strip()


def extract_pdf_text(file_path: Path) -> Optional[str]:
    """
    Extracts readable text from a PDF file if pypdf is installed.
    Returns None gracefully if pypdf is unavailable or extraction fails.
    """
    try:
        from pypdf import PdfReader  # type: ignore
    except ImportError:
        logger.warning(f"[DocumentLoader] Skipping PDF '{file_path.name}' because optional dependency 'pypdf' is not installed.")
        return None

    try:
        reader = PdfReader(str(file_path))
        pages_text = [page.extract_text() or "" for page in reader.pages]
        combined = "\n\n".join(p.strip() for p in pages_text if p.strip())
        return combined if combined.strip() else None
    except Exception as err:
        logger.warning(f"[DocumentLoader] Failed to extract PDF '{file_path}': {err}")
        return None


class DocumentLoader:
    SUPPORTED_EXTENSIONS = (".md", ".txt", ".pdf")

    def __init__(self, kb_dir: str):
        self.kb_dir = Path(kb_dir)

    def load_documents(self) -> List[KnowledgeDocument]:
        """
        Recursively loads all .md, .txt, and supported .pdf files from the knowledge base directory.
        Handles missing directories and malformed files safely without crashing ingestion.
        """
        documents: List[KnowledgeDocument] = []
        if not self.kb_dir.exists() or not self.kb_dir.is_dir():
            logger.warning(f"[DocumentLoader] Knowledge base directory not found: {self.kb_dir}")
            return documents

        seen_doc_ids = set()

        for root, _, files in os.walk(self.kb_dir):
            for file in sorted(files):
                if not file.lower().endswith(self.SUPPORTED_EXTENSIONS):
                    continue

                file_path = Path(root) / file
                try:
                    if file.lower().endswith(".pdf"):
                        raw_body = extract_pdf_text(file_path)
                        if not raw_body:
                            continue
                        meta: Dict[str, str] = {}
                        body = raw_body
                    else:
                        raw_text = file_path.read_text(encoding="utf-8")
                        if not raw_text.strip():
                            logger.warning(f"[DocumentLoader] Skipping empty document: {file_path}")
                            continue
                        meta, body = parse_frontmatter_and_content(raw_text)

                    cleaned_body = clean_markdown_text(body)
                    if not cleaned_body:
                        logger.warning(f"[DocumentLoader] Skipping document with empty body: {file_path}")
                        continue

                    doc_id = file_path.stem
                    if doc_id in seen_doc_ids:
                        parent_slug = file_path.parent.name
                        doc_id = f"{parent_slug}_{doc_id}"
                    seen_doc_ids.add(doc_id)

                    default_category = file_path.parent.name if file_path.parent != self.kb_dir else "microservices"
                    title = str(meta.get("title", file_path.stem.replace("_", " ").title()))
                    org = str(meta.get("organization", "Cloud Architecture Standard"))
                    url = str(meta.get("source_url", "https://archlens.cloud"))
                    category = str(meta.get("category", default_category))
                    topic = str(meta.get("topic", file_path.stem))
                    retrieval_date = str(meta.get("retrieval_date", "2026-11-29"))

                    doc = KnowledgeDocument(
                        id=doc_id,
                        title=title,
                        organization=org,
                        source_url=url,
                        category=category,
                        topic=topic,
                        retrieval_date=retrieval_date,
                        file_path=str(file_path),
                        content=cleaned_body,
                    )
                    documents.append(doc)
                except Exception as err:
                    logger.error(f"[DocumentLoader] Error reading {file_path}: {err}")

        return sorted(documents, key=lambda d: d.id)
