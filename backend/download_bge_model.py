"""
Standalone script to download the BAAI/bge-small-en-v1.5 ONNX model files
directly via streaming HTTP, bypassing huggingface_hub git-lfs / hf-xet stalls.
"""
import os
import sys
import time
import urllib.request

MODEL_DIR = os.path.join(os.path.dirname(__file__), ".cache", "models", "bge-small-en-v1.5")
BASE_URL = "https://huggingface.co/Qdrant/bge-small-en-v1.5-onnx-Q/resolve/main"

FILES = [
    "config.json",
    "special_tokens_map.json",
    "tokenizer.json",
    "tokenizer_config.json",
    "model_optimized.onnx",
]

def download_file(filename: str, target_dir: str):
    os.makedirs(target_dir, exist_ok=True)
    dest_path = os.path.join(target_dir, filename)
    if os.path.exists(dest_path) and os.path.getsize(dest_path) > 0:
        print(f"[*] Already exists: {filename} ({os.path.getsize(dest_path)} bytes)")
        return True

    url = f"{BASE_URL}/{filename}"
    print(f"[+] Downloading {filename} from {url}...")
    req = urllib.request.Request(url, headers={"User-Agent": "ArchLens-RAG-Ingest/1.0"})
    
    temp_path = dest_path + ".tmp"
    try:
        with urllib.request.urlopen(req, timeout=60) as resp:
            total_size = int(resp.headers.get("content-length", 0))
            downloaded = 0
            t0 = time.time()
            with open(temp_path, "wb") as f:
                while True:
                    chunk = resp.read(1024 * 512)  # 512 KB chunks
                    if not chunk:
                        break
                    f.write(chunk)
                    downloaded += len(chunk)
                    if total_size > 0:
                        pct = (downloaded / total_size) * 100
                        speed = downloaded / (time.time() - t0 + 1e-6) / 1024
                        sys.stdout.write(f"\r    -> {downloaded / 1024 / 1024:.1f}/{total_size / 1024 / 1024:.1f} MB ({pct:.1f}%) @ {speed:.1f} KB/s")
                        sys.stdout.flush()
        if os.path.exists(temp_path):
            os.replace(temp_path, dest_path)
        print(f"\n[✓] Completed: {filename} ({os.path.getsize(dest_path)} bytes)")
        return True
    except Exception as e:
        print(f"\n[!] Failed to download {filename}: {e}")
        if os.path.exists(temp_path):
            os.remove(temp_path)
        return False

def main():
    print(f"Downloading BAAI/bge-small-en-v1.5 ONNX files to {MODEL_DIR}...")
    for fn in FILES:
        success = download_file(fn, MODEL_DIR)
        if not success:
            sys.exit(1)
    print("\n[✓] All BAAI/bge-small-en-v1.5 model files downloaded successfully!")

if __name__ == "__main__":
    main()
