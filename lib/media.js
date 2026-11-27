const fs = require('fs');

const { httpsGetBinary } = require('./http');
const { ghaEndGroup, ghaError, ghaGroup, log, timer } = require('./log');

// ─── Media downloads (all tweets) ─────────────────────────────────────────────

async function downloadTweetImages(tweets) {
    ghaGroup('[IMG] Image Download (all tweets)');
    for (let tweetIdx = 0; tweetIdx < tweets.length; tweetIdx++) {
        const tweet = tweets[tweetIdx];
        for (let imgIdx = 0; imgIdx < tweet.images.length; imgIdx++) {
            const originalUrl = tweet.images[imgIdx];
            let highResUrl;
            if (originalUrl.includes('?')) {
                const [base, params] = originalUrl.split('?');
                const urlParams = new URLSearchParams(params);
                urlParams.set('name', 'orig');
                highResUrl = `${base}?${urlParams.toString()}`;
            } else {
                const ext = originalUrl.split('.').pop().toLowerCase();
                const fmt = ext === 'png' ? 'png' : 'jpg';
                highResUrl = `${originalUrl}?format=${fmt}&name=orig`;
            }

            const filename = `tweet_img_${tweetIdx}_${imgIdx}.jpg`;
            log('[DOWNLOAD]', `IMG[t${tweetIdx}_${imgIdx}]`, highResUrl);
            const imgTimer = timer();
            try {
                await httpsGetBinary(highResUrl, filename);
                const size = (fs.statSync(filename).size / 1024).toFixed(1);
                log('[OK]', `IMG[t${tweetIdx}_${imgIdx}]`, `Saved ${filename} — ${size} KB in ${imgTimer()}`);
            } catch (e) {
                ghaError(`IMG[t${tweetIdx}_${imgIdx}]: ${e.message}`);
            }
        }
    }
    ghaEndGroup();
}

async function downloadTweetVideos(tweets) {
    ghaGroup('[VIDEO] Video Downloads');
    for (let tweetIdx = 0; tweetIdx < tweets.length; tweetIdx++) {
        const tweet = tweets[tweetIdx];
        if (!tweet.hasVideo) continue;

        const videoOutPath = `tweet_video_${tweetIdx}.mp4`;

        if (tweet.videoUrl) {
            // Direct MP4 download (from GraphQL API)
            log('[DOWNLOAD]', 'VIDEO', `Downloading direct MP4: ${tweet.videoUrl}`);
            const videoTimer = timer();
            try {
                await httpsGetBinary(tweet.videoUrl, videoOutPath);
                const size = (fs.statSync(videoOutPath).size / 1024).toFixed(1);
                log('[OK]', 'VIDEO', `Saved ${videoOutPath} — ${size} KB in ${videoTimer()}`);
                tweet.videoPath = videoOutPath;
            } catch (e) {
                ghaError(`Video download failed for tweet ${tweetIdx}: ${e.message}`);
            }
        } else {
            // Try HLS download (fallback — need m3u8 manifest from network interception)
            log('[WARN]', 'VIDEO', `No direct video URL for tweet ${tweetIdx} — skipping video download`);
        }
    }
    ghaEndGroup();
}

function quoteImageUrl(originalUrl) {
    if (originalUrl.includes('?')) {
        const [base, params] = originalUrl.split('?');
        const urlParams = new URLSearchParams(params);
        urlParams.set('name', 'orig');
        return `${base}?${urlParams.toString()}`;
    }
    const ext = originalUrl.split('.').pop().toLowerCase();
    const fmt = ext === 'png' ? 'png' : 'jpg';
    return `${originalUrl}?format=${fmt}&name=orig`;
}

async function downloadQuoteMedia(tweets) {
    // Toggled from xbmirror/config.py (USE_QUOTED_MEDIA) via env var
    if (process.env.XBMIRROR_QUOTE_MEDIA === '0') {
        log('[INFO]', 'QUOTE', 'Quoted tweet media disabled (USE_QUOTED_MEDIA=False) — skipping downloads');
        return;
    }

    ghaGroup('[QUOTE] Quoted Tweet Media');
    let found = 0;

    for (let tweetIdx = 0; tweetIdx < tweets.length; tweetIdx++) {
        const quote = tweets[tweetIdx].quote;
        if (!quote) continue;
        found++;

        for (let imgIdx = 0; imgIdx < quote.images.length; imgIdx++) {
            const filename = `tweet_quote_img_${tweetIdx}_${imgIdx}.jpg`;
            log('[DOWNLOAD]', `QUOTE[t${tweetIdx}_${imgIdx}]`, quoteImageUrl(quote.images[imgIdx]));
            try {
                await httpsGetBinary(quoteImageUrl(quote.images[imgIdx]), filename);
                const size = (fs.statSync(filename).size / 1024).toFixed(1);
                log('[OK]', `QUOTE[t${tweetIdx}_${imgIdx}]`, `Saved ${filename} — ${size} KB`);
            } catch (e) {
                ghaError(`QUOTE[t${tweetIdx}_${imgIdx}]: ${e.message}`);
            }
        }

        if (quote.hasVideo && quote.videoUrl) {
            const videoOutPath = `tweet_quote_video_${tweetIdx}.mp4`;
            log('[DOWNLOAD]', 'QUOTE', `Downloading quoted MP4: ${quote.videoUrl}`);
            try {
                await httpsGetBinary(quote.videoUrl, videoOutPath);
                const size = (fs.statSync(videoOutPath).size / 1024).toFixed(1);
                log('[OK]', 'QUOTE', `Saved ${videoOutPath} — ${size} KB`);
                tweets[tweetIdx].quoteVideoPath = videoOutPath;
            } catch (e) {
                ghaError(`Quoted video download failed for tweet ${tweetIdx}: ${e.message}`);
            }
        }
    }

    if (found === 0) log('[INFO]', 'QUOTE', 'No quote tweets with media in this batch');
    ghaEndGroup();
}

module.exports = {
    downloadTweetImages,
    downloadTweetVideos,
    downloadQuoteMedia,
};
