"""
OpenAI Vision API Client for Text Extraction
Uses GPT-4o to extract text from student answer sheets
"""

import base64
import os
from pathlib import Path
from openai import OpenAI


class OpenAIVisionClient:
    """Client for OpenAI Vision API text extraction"""

    def __init__(self, api_key: str = None):
        """
        Initialize OpenAI Vision client

        Args:
            api_key: OpenAI API key (defaults to env var OPENAI_API_KEY)
        """
        self.api_key = api_key or os.getenv('OPENAI_API_KEY')
        if not self.api_key:
            raise ValueError("OpenAI API key is required")

        self.client = OpenAI(api_key=self.api_key)

    def extract_text(self, file_path: str) -> str:
        """
        Extract text from image/PDF using GPT-4o with file upload

        Args:
            file_path: Path to the image or PDF file

        Returns:
            Extracted text content

        Raises:
            Exception: If extraction fails
        """
        file_path = Path(file_path)

        if not file_path.exists():
            raise FileNotFoundError(f"File not found: {file_path}")

        extension = file_path.suffix.lower()

        # Create the prompt - CRITICAL: prevent hallucination
        prompt = """Extract ONLY the text you see in this student answer sheet.

CRITICAL RULES - READ CAREFULLY:
1. Extract text EXACTLY as written, including any spelling errors or typos
2. DO NOT interpret, correct, or fix student mistakes
3. DO NOT add explanations, commentary, or analysis
4. DO NOT infer or guess missing or unclear text
5. If text is unclear/illegible, write [UNCLEAR] but do NOT guess
6. Preserve the document structure (question numbers, sub-parts, etc.)
7. Return ONLY the extracted raw text, nothing else

Format: Plain text preserving the original structure.
Start extracting now:"""

        try:
            # For PDFs, upload file first then use it
            if extension == '.pdf':
                # Upload the file
                with open(file_path, 'rb') as f:
                    file_upload = self.client.files.create(
                        file=f,
                        purpose='assistants'
                    )

                # Use the file in chat completion
                response = self.client.chat.completions.create(
                    model="gpt-4o",
                    messages=[
                        {
                            "role": "user",
                            "content": [
                                {
                                    "type": "text",
                                    "text": prompt
                                },
                                {
                                    "type": "file",
                                    "file_id": file_upload.id
                                }
                            ]
                        }
                    ],
                    max_tokens=4096,
                    temperature=0
                )

                # Clean up the uploaded file
                try:
                    self.client.files.delete(file_upload.id)
                except:
                    pass  # Ignore deletion errors

            else:
                # For images, use base64 encoding
                with open(file_path, 'rb') as f:
                    file_data = f.read()

                base64_image = base64.b64encode(file_data).decode('utf-8')

                mime_types = {
                    '.jpg': 'image/jpeg',
                    '.jpeg': 'image/jpeg',
                    '.png': 'image/png',
                    '.webp': 'image/webp'
                }
                mime_type = mime_types.get(extension, 'image/jpeg')

                response = self.client.chat.completions.create(
                    model="gpt-4o",
                    messages=[
                        {
                            "role": "user",
                            "content": [
                                {
                                    "type": "text",
                                    "text": prompt
                                },
                                {
                                    "type": "image_url",
                                    "image_url": {
                                        "url": f"data:{mime_type};base64,{base64_image}"
                                    }
                                }
                            ]
                        }
                    ],
                    max_tokens=4096,
                    temperature=0
                )

            extracted_text = response.choices[0].message.content

            if not extracted_text or extracted_text.strip() == "":
                raise ValueError("OpenAI Vision returned empty text")

            return extracted_text.strip()

        except Exception as e:
            raise Exception(f"OpenAI Vision extraction failed: {str(e)}")
