"""
patterns.py — Step 3B of the pipeline.

Searches DuckDuckGo (via ddgs) for crochet pattern pages and listings.
Scrapes each page's text, then sends it to the Ollama LLM to extract:
  - Yarn weight / type / grams / meters
  - Hook size
  - Time to make
  - Market prices (INR / USD)

No regex — LLM does all the extraction.
"""
from __future__ import annotations

from collections import Counter

import re

import json
from dataclasses import dataclass, field
from typing import Optional
from urllib.parse import urlparse

import ollama
import requests
from bs4 import BeautifulSoup
from ddgs import DDGS

from config import OLLAMA_HOST, TEXT_MODEL

_HEADERS = {
    "User-Agent": (
        "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 "
        "(KHTML, like Gecko) Chrome/124.0 Safari/537.36"
    )
}

# Domains that block scraping or need login
_SKIP_DOMAINS = {
    "pinterest.com", "pinterest.in", "pin.it",
    "instagram.com", "facebook.com",
}


@dataclass
class PatternInsights:
    url: str
    source: str
    hook_mm: Optional[float] = None
    yarn_weights: list[str] = field(default_factory=list)
    yarn_grams: Optional[int] = None
    yarn_meters: Optional[int] = None
    hours_low: Optional[float] = None
    hours_high: Optional[float] = None
    inr_prices: list[float] = field(default_factory=list)
    usd_prices: list[float] = field(default_factory=list)


def _client() -> ollama.Client:
    return ollama.Client(host=OLLAMA_HOST)


def _scrape_text(url: str, timeout: int = 8) -> str:
    """Fetch a page and return its visible text. Returns '' on failure."""
    try:
        resp = requests.get(url, headers=_HEADERS, timeout=timeout)
        resp.raise_for_status()
        soup = BeautifulSoup(resp.text, "lxml")
        for tag in soup(["script", "style", "nav", "footer", "header"]):
            tag.decompose()
        return soup.get_text(separator=" ", strip=True)
    except Exception:
        return ""


def _numbers(values) -> list[float]:
    """Keep only numeric entries; the LLM sometimes returns nulls or text in lists."""
    out = []
    for v in values if isinstance(values, list) else []:
        try:
            out.append(float(v))
        except (TypeError, ValueError):
            pass
    return out


assert _numbers([350, None, "200", "n/a"]) == [350.0, 200.0]
assert _numbers(None) == []


_PRICE_RE = re.compile(
    r'(?:₹|Rs\.?\s?|INR\s?|"priceCurrency"\s*:\s*"INR"[^}]{0,60}?"price"\s*:\s*"?)\s?(\d[\d,]{2,6})'
)


def _page_price(html: str) -> float | None:
    """The price a page repeats most, which on a shop page is the product's own."""
    prices = [float(m.replace(",", "")) for m in _PRICE_RE.findall(html)]
    prices = [p for p in prices if 150 <= p <= 10_000]
    return Counter(prices).most_common(1)[0][0] if prices else None


assert _page_price("₹999 Rs. 1,199 ₹999 ₹40") == 999.0 and _page_price("no prices") is None


_price_cache: dict[str, list[float]] = {}


def market_prices(item: str) -> list[float]:
    """What similar handmade items sell for in India, one price per page."""
    item = item.lower().replace("crochet", "").strip()
    if item.endswith(("laptop cover", "laptop case")):
        item = "laptop sleeve"  # what shops call it; the other wordings search badly
    if item in _price_cache:
        return _price_cache[item]
    found: dict[str, float] = {}
    # The search often returns nothing for one phrasing and plenty for another.
    for query in (f"crochet {item} price India", f"buy handmade crochet {item}", f"crochet {item} price India"):
        try:
            results = list(DDGS().text(query, region="in-en", max_results=10))
        except Exception as e:
            print(f"[market] search failed for {query!r}: {e}")
            continue
        for r in results:
            url = r.get("href", "")
            if url in found:
                continue
            try:
                price = _page_price(requests.get(url, headers=_HEADERS, timeout=8).text)
            except Exception:
                continue
            if price:
                found[url] = price
        if len(found) >= 3:
            break
    prices = list(found.values())
    print(f"[market] {item!r}: {prices}")
    if len(prices) >= 3:
        # shortcut: cache lives until the container restarts, add an expiry if prices go stale
        _price_cache[item] = prices
    return prices


def _extract_with_llm(text: str, url: str) -> dict:
    """
    Send scraped page text to Ollama and extract crochet data as JSON.

    Returns a dict with keys:
      hook_mm, yarn_weight, yarn_grams, yarn_meters,
      hours_low, hours_high, inr_prices, usd_prices
    """
    client = _client()

    prompt = f"""You are analysing a crochet pattern page or product listing.
Extract the following information from the text below.
Respond with ONLY a valid JSON object — no explanation, no markdown fences.

Fields to extract (use null or [] if not found):
- hook_mm: crochet hook size in millimetres (number) or null
- yarn_weight: yarn weight/type (e.g. "dk", "worsted", "cotton", "acrylic") or null
- yarn_grams: grams of yarn required (integer) or null
- yarn_meters: meters of yarn required (integer) or null  
- hours_low: minimum hours to make this item (number) or null
- hours_high: maximum hours to make this item (number) or null
- inr_prices: list of prices in Indian Rupees (₹) found on the page (list of numbers, e.g. [850, 1200])
- usd_prices: list of prices in US Dollars ($) found on the page (list of numbers, e.g. [10.99])

Source URL: {url}

Page text (first 3000 chars):
{text[:3000]}

JSON:"""

    try:
        res = client.chat(
            model=TEXT_MODEL,
            messages=[{"role": "user", "content": prompt}],
        )
        raw = res["message"]["content"].strip()
        if raw.startswith("```"):
            raw = raw.split("```")[1]
            if raw.startswith("json"):
                raw = raw[4:]
        return json.loads(raw)
    except Exception as e:
        print(f"[patterns] LLM parse failed for {url}: {e}")
        return {}


def search_patterns(keywords: str, max_results: int = 5) -> list[PatternInsights]:
    """
    Search DuckDuckGo for crochet pattern pages and listings.
    Scrapes each result and uses Ollama to extract material and price data.
    """
    all_insights: list[PatternInsights] = []
    seen_urls: set[str] = set()

    queries = [
        f"{keywords} crochet pattern materials hook size",
        f"{keywords} amigurumi handmade price buy",
    ]

    for query in queries:
        try:
            results = list(DDGS().text(query, max_results=max_results))
        except Exception as e:
            print(f"[patterns] DDG search failed: {e}")
            continue

        for r in results:
            url = r.get("href") or r.get("url", "")
            if not url or url in seen_urls:
                continue
            domain = urlparse(url).netloc.replace("www.", "")
            if any(skip in domain for skip in _SKIP_DOMAINS):
                continue
            seen_urls.add(url)

            text = _scrape_text(url)
            if len(text) < 200:
                continue

            extracted = _extract_with_llm(text, url)
            if not extracted:
                continue

            ins = PatternInsights(
                url=url,
                source=domain,
                hook_mm=extracted.get("hook_mm"),
                yarn_weights=[extracted["yarn_weight"]] if extracted.get("yarn_weight") else [],
                yarn_grams=extracted.get("yarn_grams"),
                yarn_meters=extracted.get("yarn_meters"),
                hours_low=extracted.get("hours_low"),
                hours_high=extracted.get("hours_high"),
                inr_prices=_numbers(extracted.get("inr_prices")),
                usd_prices=_numbers(extracted.get("usd_prices")),
            )
            all_insights.append(ins)
            print(f"[patterns] ✓ {domain:<35} "
                  f"hook:{ins.hook_mm}mm  "
                  f"yarn:{ins.yarn_grams}g/{ins.yarn_meters}m  "
                  f"INR:{ins.inr_prices[:2]}")

    return all_insights
