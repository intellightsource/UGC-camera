const audioCache = new Map<string, AudioBuffer>();
const inFlight = new Map<string, Promise<AudioBuffer>>();

import { getDownloadURL, ref } from "firebase/storage";
import { storage } from "../firebase";

const resolveStorageUrl = async (value: string) => {
  if (!value) throw new Error("Missing audio URL");
  if (value.startsWith("http")) return value;
  return await getDownloadURL(ref(storage, value));
};

const decodeArrayBuffer = async (data: ArrayBuffer) => {
  const AudioContextClass =
    window.AudioContext || (window as any).webkitAudioContext;
  const ctx = new AudioContextClass();
  try {
    return await ctx.decodeAudioData(data);
  } finally {
    ctx.close().catch(() => {});
  }
};

const getCachedAudioBuffer = (key: string) => audioCache.get(key);
const getInFlightAudioBuffer = (key: string) => inFlight.get(key);
const storeAudioBuffer = (key: string, buffer: AudioBuffer) => {
  audioCache.set(key, buffer);
};

const prefetchAudioBuffer = (url: string) => {
  if (!url) return Promise.reject(new Error("Missing audio URL"));
  if (audioCache.has(url)) return Promise.resolve(audioCache.get(url)!);
  if (inFlight.has(url)) return inFlight.get(url)!;

  const promise = (async () => {
    const resolvedUrl = await resolveStorageUrl(url);
    const response = await fetch(resolvedUrl, { cache: "force-cache" });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const data = await response.arrayBuffer();
    const buffer = await decodeArrayBuffer(data);
    audioCache.set(resolvedUrl, buffer);
    return buffer;
  })();

  inFlight.set(url, promise);
  promise.finally(() => {
    inFlight.delete(url);
  });

  return promise;
};

export {
  getCachedAudioBuffer,
  getInFlightAudioBuffer,
  prefetchAudioBuffer,
  storeAudioBuffer,
};
