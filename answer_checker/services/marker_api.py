"""Marker API Client for converting documents to text"""

import requests
import time
import re
import os
from typing import Optional


class MarkerAPIClient:
    """Client for DataLab Marker API (async polling-based)"""

    def __init__(self, api_url: str, api_key: Optional[str] = None):
        """
        Initialize Marker API client

        Args:
            api_url: Base URL of the Marker API (https://www.datalab.to/api/v1/marker)
            api_key: API key for authentication
        """
        self.api_url = api_url.rstrip('/')
        self.api_key = api_key
        self.headers = {}

        if api_key:
            self.headers['X-API-Key'] = api_key

    def convert_to_markdown(self, file_path: str, return_json: bool = False):
        """
        Convert document to markdown/text using Marker API

        Args:
            file_path: Path to the answer sheet file
            return_json: If True, returns full JSON response; if False, returns text only

        Returns:
            Text representation of the document (if return_json=False)
            or full JSON response (if return_json=True)

        Raises:
            Exception: If API call fails
        """
        try:
            print(f"  → Uploading file to Marker API: {file_path}")

            # Detect file type
            file_extension = os.path.splitext(file_path)[1].lower()
            mime_types = {
                '.pdf': 'application/pdf',
                '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
                '.doc': 'application/msword',
                '.jpg': 'image/jpeg',
                '.jpeg': 'image/jpeg',
                '.png': 'image/png'
            }
            mime_type = mime_types.get(file_extension, 'application/pdf')

            # Upload file
            with open(file_path, 'rb') as f:
                files = {"file": (os.path.basename(file_path), f, mime_type)}
                data = {
                    "mode": "balanced",
                    "output_format": "json"
                }

                response = requests.post(
                    self.api_url,
                    headers=self.headers,
                    files=files,
                    data=data,
                    timeout=60
                )

            response.raise_for_status()
            result = response.json()

            # Check if upload was successful
            if not result.get("success"):
                error_msg = result.get('error', 'Unknown error')
                raise Exception(f"Marker API upload failed: {error_msg}")

            request_id = result.get("request_id")
            check_url = result.get("request_check_url")

            print(f"  ✓ Upload successful (Request ID: {request_id})")
            print(f"  → Polling for completion...")

            # Poll for results
            max_attempts = 60  # 2 minutes max (60 * 2s)
            attempt = 0

            while attempt < max_attempts:
                time.sleep(2)  # Wait 2 seconds between polls
                attempt += 1

                status_response = requests.get(check_url, headers=self.headers, timeout=30)
                status_response.raise_for_status()
                status_data = status_response.json()

                status = status_data.get("status")

                if status == "complete":
                    print(f"  ✓ Processing complete!")
                    if return_json:
                        # Return full JSON response
                        json_data = status_data.get("json")
                        if not json_data:
                            raise Exception("No JSON data found in Marker API response")
                        print(f"  ✓ Returning full JSON with {len(json_data.get('children', []))} pages")
                        return json_data
                    else:
                        # Return text only (backward compatible)
                        return self._extract_text(status_data)

                elif status == "error":
                    error_msg = status_data.get('error', 'Unknown error')
                    raise Exception(f"Marker API processing error: {error_msg}")

                elif status == "processing":
                    print(f"  → Still processing... ({attempt}/{max_attempts})")

            raise Exception("Marker API processing timed out after 2 minutes")

        except FileNotFoundError:
            raise Exception(f"File not found: {file_path}")

        except requests.exceptions.Timeout:
            raise Exception("Marker API request timed out")

        except requests.exceptions.RequestException as e:
            raise Exception(f"Marker API request failed: {str(e)}")

        except Exception as e:
            if "Marker API" in str(e):
                raise
            raise Exception(f"Marker API error: {str(e)}")

    def _extract_text(self, status_data: dict) -> str:
        """
        Extract text from Marker API response

        Args:
            status_data: Response data from status check

        Returns:
            Extracted text content
        """
        json_data = status_data.get("json")
        if not json_data:
            raise Exception("No JSON data found in Marker API response")

        text_output = []

        # Extract text from all pages
        for page in json_data.get('children', []):
            html_content = page.get('html', '')

            # Strip HTML tags to get plain text
            text = re.sub(r'<[^<]+?>', ' ', html_content)
            text = re.sub(r'\s+', ' ', text).strip()

            if text:
                text_output.append(text)

        full_text = "\n\n".join(text_output)

        print(f"  ✓ Extracted {len(full_text)} characters from {len(text_output)} pages")

        return full_text
