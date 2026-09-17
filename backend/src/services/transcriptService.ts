import dns from "dns";

const PRIVATE_IP_RE = /^(localhost|127\.\d+\.\d+\.\d+|10\.\d+\.\d+\.\d+|192\.168\.\d+\.\d+|172\.(1[6-9]|2\d|3[01])\.\d+\.\d+|0\.0\.0\.0|169\.254\.\d+\.\d+|::1|fc00:|fe80:)/i;

const isPrivateOrReserved = async (hostname: string): Promise<boolean> => {
    if (PRIVATE_IP_RE.test(hostname)) return true;
    try {
        const addrs = await dns.promises.resolve4(hostname);
        return addrs.some((a) => PRIVATE_IP_RE.test(a));
    } catch {
        return false;
    }
};

const USER_AGENT =
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 " +
    "(KHTML, like Gecko) Chrome/124.0 Safari/537.36";

const ANDROID_UA = "com.google.android.youtube/20.10.38 (Linux; U; Android 14) gzip";
const ANDROID_CLIENT_VERSION = "20.10.38";
const INNERTUBE_PLAYER_URL = "https://www.youtube.com/youtubei/v1/player";
const FALLBACK_KEY = "AIzaSyAO_FJ2SlqU8Q4STEHLGCilw_Y9_11qcW8";

const decodeHtmlOnce = (s: string): string =>
    s
        .replace(/&#39;/g, "'")
        .replace(/&apos;/g, "'")
        .replace(/&quot;/g, '"')
        .replace(/&amp;/g, "&")
        .replace(/&gt;/g, ">")
        .replace(/&lt;/g, "<")
        .replace(/&nbsp;/g, " ");

const decodeHtml = (s: string): string => {
    let out = s;
    for (let i = 0; i < 3; i++) {
        const next = decodeHtmlOnce(out);
        if (next === out) break;
        out = next;
    }
    return out;
};

export const extractYouTubeId = (link: string): string | null => {
    if (!link) return null;
    try {
        const url = new URL(link);
        const host = url.hostname.replace(/^www\.|^m\.|^music\./, "");
        if (!["youtube.com", "youtu.be", "youtube-nocookie.com"].includes(host)) return null;

        const v = url.searchParams.get("v");
        if (v) return v.slice(0, 20);

        const p = url.pathname.split("/").filter(Boolean);
        if (host === "youtu.be" && p[0]) return p[0].slice(0, 20);
        if (["embed", "shorts", "live", "v"].includes(p[0] as string) && p[1]) return p[1].slice(0, 20);
        return null;
    } catch {
        return null;
    }
};

// Extract a JSON array value that follows `"key":` in a big HTML blob, balancing
// brackets correctly even when elements contain nested arrays or string escapes.
export const extractArrayAt = (html: string, key: string): string | null => {
    const i = html.indexOf(`"${key}":`);
    if (i === -1) return null;
    let start = i + key.length + 3;
    while (start < html.length && /\s/.test(html[start] ?? "")) start++;
    if (html[start] !== "[") return null;

    let depth = 0;
    let inStr = false;
    let esc = false;
    let end = start;
    for (; end < html.length; end++) {
        const ch = html[end];
        if (inStr) {
            if (esc) esc = false;
            else if (ch === "\\") esc = true;
            else if (ch === '"') inStr = false;
            continue;
        }
        if (ch === '"') {
            inStr = true;
            continue;
        }
        if (ch === "[") depth++;
        else if (ch === "]") {
            depth--;
            if (depth === 0) {
                end++;
                break;
            }
        }
    }
    return html.slice(start, end);
};

interface CaptionTrack {
    baseUrl: string;
    languageCode?: string;
    kind?: string;
    name?: { simpleText?: string } | { runs?: { text?: string }[] };
}

const getPreferableTrack = (tracks: CaptionTrack[], lang: string): CaptionTrack | undefined => {
    const langPrefix = lang.includes("-") ? lang.slice(0, lang.indexOf("-")) : lang;
    const exact = tracks.find((t) => t.languageCode === lang);
    if (exact) return exact;
    const manual = tracks.find((t) => t.kind !== "asr" && t.languageCode?.startsWith(langPrefix));
    if (manual) return manual;
    const asr = tracks.find((t) => t.kind === "asr" && t.languageCode?.startsWith(langPrefix));
    if (asr) return asr;
    return tracks[0];
};

// YouTube transcript payloads come in two shapes:
//   1. XML  (<transcript><text start=".." dur="..">snippet</text>...</transcript>)
//   2. VTT  ("WEBVTT" + timed cues)
const parseTranscriptPayload = (payload: string): string => {
    const trimmed = payload.trim();
    if (trimmed.startsWith("<?xml") || /^<transcript/i.test(trimmed)) {
        const cues: string[] = [];
        const textRe = /<text\b[^>]*>([\s\S]*?)<\/text>/g;
        let m: RegExpExecArray | null;
        while ((m = textRe.exec(payload)) !== null) {
            const raw = m[1] ?? "";
            const line = decodeHtml(raw.replace(/<[^>]+>/g, "")).trim();
            if (line) cues.push(line);
        }
        if (cues.length) return cues.join(" ").replace(/\s+/g, " ").slice(0, 100_000);
    }

    const cues2: string[] = [];
    for (const raw of payload.split(/\r?\n/)) {
        const line = decodeHtml(raw.trim()).replace(/<[^>]+>/g, "").trim();
        if (!line) continue;
        if (/^\d{1,2}:\d{2}/.test(line)) continue;
        if (/^\d+$/.test(line)) continue;
        if (line.startsWith("WEBVTT") || line.includes("-->") || line.startsWith("align:") || line.startsWith("Kind:") || line.startsWith("Language:")) continue;
        cues2.push(line);
    }
    return cues2.join(" ").replace(/\s+/g, " ").slice(0, 100_000);
};

const fetchCaptionPayload = async (baseUrl: string): Promise<string | null> => {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 15000);
    try {
        // fmt=srv3 can yield extra markup; drop it so we get plain XML/VTT.
        const url = baseUrl.replace("&fmt=srv3", "").replace("&fmt=srv1", "");
        const res = await fetch(url, {
            headers: { "User-Agent": USER_AGENT, "Accept-Language": "en-US,en;q=0.9" },
            redirect: "follow",
            signal: ctrl.signal,
        });
        if (!res.ok) return null;
        const body = await res.text();
        if (!body.trim()) return null;
        return body;
    } catch {
        return null;
    } finally {
        clearTimeout(timer);
    }
};

// Fetch caption track metadata via YouTube's innertube player endpoint.
// The ANDROID client response still exposes usable (non-PoToken) caption URLs.
const fetchTracksFromInnertube = async (videoId: string, apiKey: string): Promise<CaptionTrack[] | null> => {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 15000);
    try {
        const res = await fetch(`${INNERTUBE_PLAYER_URL}?key=${apiKey}&prettyPrint=false`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "User-Agent": ANDROID_UA,
                Origin: "https://www.youtube.com",
                "X-Youtube-Client-Name": "3",
                "X-Youtube-Client-Version": ANDROID_CLIENT_VERSION,
            },
            body: JSON.stringify({
                context: {
                    client: {
                        hl: "en",
                        gl: "US",
                        clientName: "ANDROID",
                        clientVersion: ANDROID_CLIENT_VERSION,
                        androidSdkVersion: 34,
                        userAgent: ANDROID_UA,
                    },
                },
                videoId,
            }),
            signal: ctrl.signal,
        });
        if (!res.ok) return null;
        const data = (await res.json()) as { captions?: { playerCaptionsTracklistRenderer?: { captionTracks?: CaptionTrack[] } } };
        const tracks = data?.captions?.playerCaptionsTracklistRenderer?.captionTracks;
        return Array.isArray(tracks) && tracks.length > 0 ? tracks : null;
    } catch {
        return null;
    } finally {
        clearTimeout(timer);
    }
};

// Extract innertube API key + captionTracks from rendered watch page (fallback path).
const fetchTracksFromWatchPage = async (videoId: string): Promise<{ tracks: CaptionTrack[] | null; apiKey: string } | null> => {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 15000);
    try {
        const res = await fetch(`https://www.youtube.com/watch?v=${videoId}`, {
            headers: { "User-Agent": USER_AGENT, "Accept-Language": "en-US,en;q=0.9" },
            redirect: "follow",
            signal: ctrl.signal,
        });
        if (!res.ok) return null;
        const html = await res.text();
        const apiKey = html.match(/"INNERTUBE_API_KEY":"([^"]+)"/)?.[1] ?? "";
        const raw = extractArrayAt(html, "captionTracks");
        if (!raw) return { tracks: null, apiKey };
        try {
            const tracks = JSON.parse(raw) as CaptionTrack[];
            return { tracks: Array.isArray(tracks) && tracks.length > 0 ? tracks : null, apiKey };
        } catch {
            return { tracks: null, apiKey };
        }
    } catch {
        return null;
    } finally {
        clearTimeout(timer);
    }
};

export const getYoutubeTranscript = async (
    link: string,
    lang = "en"
): Promise<{ text: string; language: string } | null> => {
    const videoId = extractYouTubeId(link);
    if (!videoId) return null;
    if (await isPrivateOrReserved("www.youtube.com")) return null;

    const watchPage = await fetchTracksFromWatchPage(videoId);
    const apiKey = watchPage?.apiKey || FALLBACK_KEY;

    // 1. innertube player endpoint — signed URLs that still work.
    const innertubeTracks = await fetchTracksFromInnertube(videoId, apiKey);
    if (innertubeTracks) {
        const track = getPreferableTrack(innertubeTracks, lang);
        if (track?.baseUrl) {
            const payload = await fetchCaptionPayload(track.baseUrl);
            if (payload) {
                const text = parseTranscriptPayload(payload);
                if (text) return { text, language: track.languageCode || lang };
            }
        }
    }

    // 2. Watch page captionTracks (older/superseded URLs; may be empty when PoToken is required).
    if (watchPage?.tracks) {
        const track = getPreferableTrack(watchPage.tracks, lang);
        if (track?.baseUrl) {
            const payload = await fetchCaptionPayload(track.baseUrl);
            if (payload) {
                const text = parseTranscriptPayload(payload);
                if (text) return { text, language: track.languageCode || lang };
            }
        }
    }

    // 3. Legacy timedtext fallback.
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 8000);
    try {
        const res = await fetch(`https://www.youtube.com/api/timedtext?v=${videoId}&lang=${lang}&fmt=vtt`, {
            signal: ctrl.signal,
            redirect: "follow",
        });
        if (res.ok) {
            const vtt = await res.text();
            if (vtt.trim()) {
                const text = parseTranscriptPayload(vtt);
                if (text) return { text, language: lang };
            }
        }
    } catch {
        /* ignore */
    } finally {
        clearTimeout(timer);
    }

    return null;
};