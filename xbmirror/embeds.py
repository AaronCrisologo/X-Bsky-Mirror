import urllib.request
from html.parser import HTMLParser

from atproto import models

from .images import compress_image_if_needed
from .log import log


# External embed thumbs are stricter than image blobs (max 1,000,000 bytes);
# compress to a margin under the limit.
MAX_THUMB_SIZE = 900_000  # bytes

# Fallbacks for pages that don't declare og:title (e.g. some event pages
# only provide twitter:title, or only <title>).
_TITLE_KEYS = ('og:title', 'twitter:title')
_DESC_KEYS = ('og:description', 'twitter:description')
_IMAGE_KEYS = ('og:image', 'twitter:image', 'twitter:image:src')


def _clean_brand_suffix(value):
    """Drop a trailing '| Brand Name' suffix so card headlines aren't redundant."""
    return value.split(' | ')[0].strip()


# === Link card / embed helpers ===

def fetch_og(url):
    """Fetch OpenGraph metadata from a URL. Returns a dict or None."""
    try:
        req = urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0'})
        with urllib.request.urlopen(req, timeout=8) as r:
            html = r.read().decode('utf-8', errors='ignore')
    except Exception as e:
        log("[WARN]", "OG", f"Could not fetch {url}: {e}")
        return None

    og = {}
    page_title = ''

    class OGParser(HTMLParser):
        def __init__(self):
            super().__init__()
            self._in_title = False

        def handle_starttag(self, tag, attrs):
            if tag == 'meta':
                d = dict(attrs)
                prop = d.get('property', d.get('name', ''))
                if prop:
                    og.setdefault(prop, d.get('content', ''))
            elif tag == 'title':
                self._in_title = True

        def handle_endtag(self, tag):
            if tag == 'title':
                self._in_title = False

        def handle_data(self, data):
            if self._in_title:
                nonlocal page_title
                page_title += data

    OGParser().feed(html)

    # Fill missing fields from fallbacks, in priority order.
    if not og.get('og:title'):
        for key in _TITLE_KEYS:
            if og.get(key):
                og['og:title'] = og[key]
                break
    if not og.get('og:title') and page_title.strip():
        og['og:title'] = page_title.strip()
    if not og.get('og:title') and og.get('og:site_name'):
        # Last resort: brand-only site_name, with any '| Brand' suffix trimmed.
        og['og:title'] = _clean_brand_suffix(og['og:site_name'])

    if not og.get('og:description'):
        for key in _DESC_KEYS:
            if og.get(key):
                og['og:description'] = og[key]
                break
    if not og.get('og:image'):
        for key in _IMAGE_KEYS:
            if og.get(key):
                og['og:image'] = og[key]
                break

    return og if og.get('og:title') else None


def build_link_card(client, url, og):
    """Upload the OG thumbnail (if any) and return an AppBskyEmbedExternal embed."""
    thumb_blob = None
    og_image = og.get('og:image', '')
    if og_image:
        try:
            req = urllib.request.Request(og_image, headers={'User-Agent': 'Mozilla/5.0'})
            with urllib.request.urlopen(req, timeout=8) as r:
                img_bytes = r.read()
            img_bytes = compress_image_if_needed(img_bytes, max_size=MAX_THUMB_SIZE)
            upload = client.upload_blob(img_bytes)
            thumb_blob = upload.blob
            log("[OK]", "OG", f"Thumbnail uploaded ({len(img_bytes) // 1024} KB)")
        except Exception as e:
            log("[WARN]", "OG", f"Thumbnail upload failed: {e}")

    return models.AppBskyEmbedExternal.Main(
        external=models.AppBskyEmbedExternal.External(
            uri=url,
            title=og.get('og:title', ''),
            description=og.get('og:description', ''),
            thumb=thumb_blob,
        )
    )
