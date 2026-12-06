import os

# ─── CONFIGURATION ────────────────────────────────────────────────────────────
BSKY_HANDLE = os.getenv("BSKY_USER")
BSKY_PASSWORD = os.getenv("BSKY_PASSWORD")

FETCH_TIMEOUT = 180  # Max seconds to wait for scraper (increased for multiple tweets)

SIMULATION_MODE = False  # Set to True to test without running X scraper

QUOTE_FIND_BSKY_PARENT = (True, 30) # (enabled, num_posts): quote tweets attach the mirrored parent post as a real Bluesky quote, text-matched against the last N posts

USE_QUOTED_MEDIA = True # Quote tweet with no media posted using the QUOTED tweet's image/video instead of a link card
