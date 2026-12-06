import os

# ─── CONFIGURATION ────────────────────────────────────────────────────────────
BSKY_HANDLE = os.getenv("BSKY_USER")
BSKY_PASSWORD = os.getenv("BSKY_PASSWORD")

# Max seconds to wait for scraper (increased for multiple tweets)
FETCH_TIMEOUT = 180

# Set to True to test without running X scraper
SIMULATION_MODE = False

# (enabled, num_posts): quote tweets attach the mirrored parent post as a real Bluesky quote, text-matched against the last N posts
QUOTE_FIND_BSKY_PARENT = (True, 30)

# Quote tweet with no media posted using the QUOTED tweet's image/video instead of a link card
USE_QUOTED_MEDIA = True

# (handle, num_tweets): target X account to mirror (handle without @) and max tweets to fetch per run
TARGET_ACCOUNT = ("FateGO_USA", 8)
