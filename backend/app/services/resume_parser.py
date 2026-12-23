
import fitz
from docx import Document
from pathlib import Path


def extract_resume_text(file_path: str) -> str:
    path = Path(file_path)
    extension = path.suffix.lower()

    if extension == ".pdf":
        document = fitz.open(file_path)
        text = "\n".join(page.get_text() for page in document)
        document.close()

    elif extension == ".docx":
        document = Document(file_path)
        text = "\n".join(paragraph.text for paragraph in document.paragraphs)

    else:
        raise ValueError("Only PDF and DOCX files are supported.")

    if not text.strip():
        raise ValueError(
            "No readable text found. The PDF may be scanned or image-based."
        )

    return text.strip()
