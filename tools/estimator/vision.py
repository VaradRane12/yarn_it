"""
vision.py — Step 1 & 2 of the pipeline.

Step 1: Vision LLM looks at the photo and describes the crochet item.
Step 2: Text LLM cleans that description into search-friendly keywords.
"""
from __future__ import annotations

import base64
import json
import ollama

from config import OLLAMA_HOST, VISION_MODEL, TEXT_MODEL


def _client() -> ollama.Client:
    return ollama.Client(host=OLLAMA_HOST)


def describe_item(image_bytes: bytes) -> str:
    """
    Send the image to the vision model and get a structured description.
    Accepts raw image bytes — works from both CLI and web uploads.
    """
    client = _client()
    
    # Ollama vision models (like llava) only reliably support JPEG/PNG.
    # We must convert images like .webp to JPEG before sending.
    from PIL import Image
    from io import BytesIO
    with Image.open(BytesIO(image_bytes)) as img:
        img = img.convert("RGB")
        # Qwen3-VL turns big images into many tokens; full-size phone photos overflow the 4096 context.
        img.thumbnail((1024, 1024))
        out = BytesIO()
        img.save(out, format="JPEG")
        jpg_bytes = out.getvalue()
        
    b64 = base64.b64encode(jpg_bytes).decode()
    prompt = (
        "Look at this handmade crochet item carefully.\n"
        "Respond in this exact format (one line each, no extra text):\n"
        "Object: <what it is>\n"
        "Craft: <crochet / amigurumi / etc>\n"
        "Subject: <animal / food / character / etc>\n"
        "Features: <distinctive shapes, details>\n"
        "Colors: <main colors>\n"
        "Apparent size: <tiny / small / medium / large>"
    )
    res = client.chat(
        options={"temperature": 0},
        model=VISION_MODEL,
        messages=[{"role": "user", "content": prompt, "images": [b64]}],
    )
    return res["message"]["content"].strip()


def _dedupe_terms(raw: str, limit: int = 6) -> str:
    """The small model sometimes repeats terms endlessly, which breaks the search."""
    terms = dict.fromkeys(t.strip().lower() for t in raw.replace("\n", ",").split(",") if t.strip())
    return ", ".join(list(terms)[:limit])[:200]


assert _dedupe_terms("Turtle, turtle,\nplush, ,turtle") == "turtle, plush"


def extract_keywords(description: str) -> str:
    """
    Turn the structured description into comma-separated search keywords
    that someone would type when searching for a crochet pattern or listing.
    Returns: "amigurumi turtle, sea turtle crochet pattern, turtle plushie"
    """
    client = _client()
    prompt = (
        "Extract crochet pattern search terms from the description below.\n\n"
        "Rules:\n"
        "- Output ONLY a single comma-separated line of keywords.\n"
        "- No explanations, no bullet points, no markdown.\n"
        "- Include: item type, subject, style, distinctive features.\n"
        "- Avoid generic terms like 'handcrafted', 'yarn', 'crochet' unless essential.\n"
        "- Include terms someone would type to find a pattern or buy this item.\n\n"
        "Example output:\n"
        "amigurumi turtle, sea turtle crochet pattern, turtle plushie, crochet sea turtle\n\n"
        f"Description:\n{description}"
    )
    res = client.chat(
        options={"temperature": 0, "num_predict": 80},
        model=TEXT_MODEL,
        messages=[{"role": "user", "content": prompt}],
    )
    return _dedupe_terms(res["message"]["content"])


def _clamp(value, low: float, high: float) -> float | None:
    try:
        number = float(value)
    except (TypeError, ValueError):
        return None
    return min(max(number, low), high) if number > 0 else None


def estimate_effort(description: str, dimensions: str) -> tuple[float | None, int | None, str]:
    """Hours, yarn metres and product type, judged from the item and the customer's size text."""
    prompt = (
        "Estimate the work to crochet this item by hand at the requested size.\n"
        'Reply with JSON only: {"product": "<what it is used as>", "hours": <number>, "yarn_meters": <number>}\n'
        "product is 1-3 words a shopper would search, such as laptop sleeve, phone pouch, plush toy, "
        "keychain or baby blanket. Name the use, not the decoration. Trust the size text over the photo.\n"
        "Reference: small keychain 1-2 hours, 30 m. 15 cm amigurumi 4-6 hours, 120 m. "
        "Phone pouch 3 hours, 90 m. 16 inch laptop sleeve 10-12 hours, 450 m. "
        "Baby blanket 25 hours, 1200 m.\n\n"
        f"Size: {dimensions}\nItem:\n{description}"
    )
    res = _client().chat(
        options={"temperature": 0},
        model=TEXT_MODEL,
        messages=[{"role": "user", "content": prompt}],
        format="json",
    )
    try:
        data = json.loads(res["message"]["content"])
        hours = _clamp(data.get("hours"), 0.5, 80)
        meters = _clamp(data.get("yarn_meters"), 10, 3000)
    except (ValueError, AttributeError):
        print(f"[effort] unusable reply: {res['message']['content']!r}")
        return None, None, ""
    return hours, int(meters) if meters else None, str(data.get("product") or "").strip()[:40]


assert _clamp("12", 0.5, 80) == 12.0 and _clamp(999, 0.5, 80) == 80 and _clamp([1], 0.5, 80) is None


def describe_and_extract(image_bytes: bytes) -> tuple[str, str]:
    """Convenience: run both steps, return (description, keywords)."""
    description = describe_item(image_bytes)
    keywords = extract_keywords(description)
    return description, keywords


def describe_and_extract_from_path(image_path: str) -> tuple[str, str]:
    """CLI helper: read file from disk then run the pipeline."""
    with open(image_path, "rb") as f:
        image_bytes = f.read()
    return describe_and_extract(image_bytes)
