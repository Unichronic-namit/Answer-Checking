import requests
import time
import os

# Configuration
API_KEY = "rl_o-G0xidjql0qpoR2-c2BvP6arR0h0qvcv-XqOIHs"  # Replace with your actual API key
PDF_FILE = "Data/Solution.docx"

# API endpoint
url = "https://www.datalab.to/api/v1/marker"

# Headers
headers = {
    "X-API-Key": API_KEY
}

# Detect file type and set appropriate MIME type
file_extension = os.path.splitext(PDF_FILE)[1].lower()
mime_types = {
    '.pdf': 'application/pdf',
    '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    '.doc': 'application/msword'
}

mime_type = mime_types.get(file_extension, 'application/pdf')
file_type_name = "DOCX" if file_extension == '.docx' else "DOC" if file_extension == '.doc' else "PDF"

# Upload file
print(f"Uploading {file_type_name} file to Marker API...")
try:
    with open(PDF_FILE, "rb") as f:
        files = {"file": (PDF_FILE, f, mime_type)}
        data = {
            "mode": "balanced",
            "output_format": "json"
        }

        # Make request
        response = requests.post(url, headers=headers, files=files, data=data)

    # Check HTTP status
    print(f"HTTP Status Code: {response.status_code}")
    print(f"Response: {response.text}\n")

    # Get results
    result = response.json()

except FileNotFoundError:
    print(f"✗ Error: File '{PDF_FILE}' not found!")
    exit(1)
except Exception as e:
    print(f"✗ Error: {e}")
    print(f"Response: {response.text if 'response' in locals() else 'No response'}")
    exit(1)

# Check status and get results
if result.get("success"):
    request_id = result.get("request_id")
    check_url = result.get("request_check_url")
    print(f"Request ID: {request_id}")
    print(f"Check status at: {check_url}")

    # Poll for results
    print("\nWaiting for processing to complete...")
    while True:
        status_response = requests.get(check_url, headers=headers)
        status_data = status_response.json()

        if status_data.get("status") == "complete":
            print("\n✓ Processing complete!")
            print("\n" + "="*50)
            print("FULL RESPONSE:")
            print("="*50)
            print(status_data)
            print("\n" + "="*50)
            print("EXTRACTED DATA:")
            print("="*50)

            # Extract data from JSON
            import json

            json_data = status_data.get("json")
            if json_data:
                # Save full JSON
                with open("extracted_data.json", "w", encoding="utf-8") as f:
                    json.dump(json_data, f, indent=2, ensure_ascii=False)
                print("✓ Full JSON saved to: extracted_data.json")

                # Extract and display text from all pages
                print("\n" + "="*50)
                print("EXTRACTED TEXT:")
                print("="*50)

                text_output = []
                for page in json_data.get('children', []):
                    html_content = page.get('html', '')
                    # Basic HTML stripping for display
                    import re
                    text = re.sub('<[^<]+?>', ' ', html_content)
                    text = re.sub(r'\s+', ' ', text).strip()
                    text_output.append(text)
                    print(f"\nPage {page.get('id', 'unknown')}:")
                    print(text[:500] + "..." if len(text) > 500 else text)

                # Save plain text
                with open("extracted_text.txt", "w", encoding="utf-8") as f:
                    f.write("\n\n".join(text_output))
                print("\n✓ Plain text saved to: extracted_text.txt")
            else:
                print("No JSON data found in response")
                print("Available fields:", list(status_data.keys()))
            break
        elif status_data.get("status") == "error":
            print(f"\n✗ Error: {status_data.get('error')}")
            break

        print("Processing...")
        time.sleep(2)
else:
    print(f"✗ Request failed: {result.get('error')}")
