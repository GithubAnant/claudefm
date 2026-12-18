import { execFile } from "node:child_process";
import { YOUTUBE_WATCH_URL_PREFIX, YTDLP_TIMEOUT_MS } from "./constants.js";

export interface SearchResult {
  id: string;
  title: string;
  channel: string;
  duration?: string;
  isLive: boolean;
  url: string;
}

export function parseSearchResults(output: string): SearchResult[] {
  const results: SearchResult[] = [];
  for (const line of output.split(/\r?\n/)) {
    const fields = line.split("\t").map((field) => field.replace(/[\x00-\x1f\x7f-\x9f]/g, "").trim());
    const [id, title, channel, duration, liveStatus] = fields;
    if (fields.length !== 5 || !/^[\w-]{11}$/.test(id) || !title || title === "NA") {
      continue;
    }

    results.push({
      id,
      title,
      channel,
      duration: duration && duration !== "NA" ? duration : undefined,
      isLive: liveStatus === "is_live",
      url: `${YOUTUBE_WATCH_URL_PREFIX}${id}`
    });
  }
  return results;
}

export async function searchYouTube(query: string, limit = 10): Promise<SearchResult[]> {
  const trimmedQuery = query.trim();
  if (!trimmedQuery) {
    return [];
  }

  return await new Promise<SearchResult[]>((resolve, reject) => {
    execFile("yt-dlp", [
      "--flat-playlist",
      "--no-warnings",
      "--print",
      "%(id)s\t%(title)s\t%(channel)s\t%(duration_string)s\t%(live_status)s",
      `ytsearch${limit}:${trimmedQuery}`
    ], { timeout: YTDLP_TIMEOUT_MS, killSignal: "SIGKILL", windowsHide: true }, (error, stdout, stderr) => {
      if (error) {
        const detail = stderr.trim().split(/\r?\n/, 1)[0];
        reject(new Error(error.killed
          ? "YouTube search timed out."
          : detail || `YouTube search failed: ${error.code ?? error.message}`));
        return;
      }

      resolve(parseSearchResults(stdout));
    });
  });
}
