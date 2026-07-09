export const MIN_DURATION_SEC = 30;
export const MAX_DURATION_SEC = 45;
export const MAX_FILE_SIZE_MB = 10;

export const ALLOWED_MIME_TYPES = [
  "audio/wav",
  "audio/mpeg",
  "audio/mp3",
  "audio/mp4",
  "audio/webm",
  "audio/ogg",
  "audio/x-m4a",
  "audio/m4a",
];

export function formatDuration(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return "unknown length";
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return mins > 0 ? `${mins}:${secs.toString().padStart(2, "0")}` : `${secs}s`;
}

export function validateDuration(durationSec: number): string | null {
  if (durationSec < MIN_DURATION_SEC) {
    return `Recording is too short (${formatDuration(durationSec)}). Please record between ${MIN_DURATION_SEC} and ${MAX_DURATION_SEC} seconds.`;
  }
  if (durationSec > MAX_DURATION_SEC) {
    return `Recording is too long (${formatDuration(durationSec)}). Please keep it between ${MIN_DURATION_SEC} and ${MAX_DURATION_SEC} seconds.`;
  }
  return null;
}

export async function getAudioDurationFromFile(file: File): Promise<number> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const audio = new Audio();
    audio.preload = "metadata";

    const cleanup = () => URL.revokeObjectURL(url);

    const settle = (duration: number) => {
      cleanup();
      resolve(duration);
    };

    audio.addEventListener("loadedmetadata", () => {
      // MediaRecorder WebM/Ogg blobs report Infinity until the browser is
      // forced to seek to the end, which makes it compute the real duration.
      if (audio.duration === Infinity || Number.isNaN(audio.duration)) {
        const onTimeUpdate = () => {
          audio.removeEventListener("timeupdate", onTimeUpdate);
          audio.currentTime = 0;
          settle(audio.duration);
        };
        audio.addEventListener("timeupdate", onTimeUpdate);
        audio.currentTime = 1e101;
      } else {
        settle(audio.duration);
      }
    });

    audio.addEventListener("error", () => {
      cleanup();
      reject(new Error("Could not read audio file duration."));
    });

    audio.src = url;
  });
}
