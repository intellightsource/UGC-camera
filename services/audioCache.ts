const audioCache = new Map<string, AudioBuffer>();
const inFlight = new Map<string, Promise<AudioBuffer>>();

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
    const response = await fetch(url, { cache: "force-cache" });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const data = await response.arrayBuffer();
    const buffer = await decodeArrayBuffer(data);
    audioCache.set(url, buffer);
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
