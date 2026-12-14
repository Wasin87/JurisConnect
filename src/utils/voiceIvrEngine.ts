/**
 * JurisConnect Voice-Guided IVR Audio Engine
 *
 * Dual-tier Speech Engine for universal Bengali (bn-BD) and English playback:
 *  1) Primary: Server-side Neural TTS (/api/ivr/tts via Gemini 3.8 Flash Lite TTS)
 *     - Guarantees crystal-clear Bangladeshi Bengali & English pronunciation on ALL browsers/devices
 *     - Client-side Blob URL caching for instant repeat playback
 *     - AbortController cancels in-flight audio requests immediately on keypad interrupt
 *  2) Secondary Fallback: Browser Web Speech API (SpeechSynthesis & SpeechSynthesisUtterance)
 *     - Used automatically if the server TTS endpoint is offline or unavailable
 *
 * Includes Pause, Resume, Replay, Mute, Volume control, and optional SpeechRecognition.
 */

export interface TranscriptEntry {
  id: string;
  timestamp: string;
  speaker: 'ivr' | 'user';
  text: string;
  lang: 'bn' | 'en';
}

export type SpeechState = 'idle' | 'loading' | 'speaking' | 'paused' | 'unsupported';

export interface VoiceDiagnostics {
  ttsSupported: boolean;
  serverTtsAvailable: boolean;
  bengaliVoiceAvailable: boolean;
  englishVoiceAvailable: boolean;
  activeVoiceName: string | null;
  speechRecognitionSupported: boolean;
}

type StateListener = (state: SpeechState) => void;
type TranscriptListener = (transcript: TranscriptEntry[]) => void;

interface BrowserSpeechRecognition {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  continuous: boolean;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

class VoiceIvrEngine {
  private synth: SpeechSynthesis | null = null;
  private currentUtterance: SpeechSynthesisUtterance | null = null;
  private currentAudio: HTMLAudioElement | null = null;
  private currentAbortController: AbortController | null = null;
  private audioBlobCache: Map<string, string> = new Map();
  private inFlightFetches: Map<string, Promise<string | null>> = new Map();

  private serverTtsAvailable: boolean = true;
  private state: SpeechState = 'idle';
  private isMuted: boolean = false;
  private volume: number = 1.0;
  private voices: SpeechSynthesisVoice[] = [];
  private currentLang: 'bn' | 'en' = 'bn';
  private transcript: TranscriptEntry[] = [];
  private lastPromptText: string = '';
  private lastPromptLang: 'bn' | 'en' = 'bn';
  private lastSpeakKey: string = '';
  private lastSpeakTimestamp: number = 0;
  private activePlaybackToken: number = 0;

  private recognition: BrowserSpeechRecognition | null = null;

  private stateListeners: Set<StateListener> = new Set();
  private transcriptListeners: Set<TranscriptListener> = new Set();

  constructor() {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      this.synth = window.speechSynthesis;
      this.loadVoices();
      if (this.synth.onvoiceschanged !== undefined) {
        this.synth.onvoiceschanged = () => this.loadVoices();
      }
    }
  }

  private loadVoices() {
    if (!this.synth) return;
    try {
      this.voices = this.synth.getVoices();
    } catch {
      this.voices = [];
    }
  }

  public isSupported(): boolean {
    return this.serverTtsAvailable || this.synth !== null;
  }

  public isSpeechRecognitionSupported(): boolean {
    if (typeof window === 'undefined') return false;
    const win = window as unknown as Record<string, unknown>;
    return Boolean(win.SpeechRecognition || win.webkitSpeechRecognition);
  }

  public getDiagnostics(lang: 'bn' | 'en' = this.currentLang): VoiceDiagnostics {
    this.loadVoices();
    const bnVoice = this.findVoice('bn');
    const enVoice = this.findVoice('en');
    const active = lang === 'bn' ? bnVoice || enVoice : enVoice;
    return {
      ttsSupported: this.isSupported(),
      serverTtsAvailable: this.serverTtsAvailable,
      bengaliVoiceAvailable: this.serverTtsAvailable || Boolean(bnVoice),
      englishVoiceAvailable: this.serverTtsAvailable || Boolean(enVoice),
      activeVoiceName: this.serverTtsAvailable
        ? `JurisConnect Neural Voice (${lang === 'bn' ? 'bn-BD' : 'en-US'})`
        : active
        ? `${active.name} (${active.lang})`
        : null,
      speechRecognitionSupported: this.isSpeechRecognitionSupported(),
    };
  }

  public getState(): SpeechState {
    return this.state;
  }

  public getMuted(): boolean {
    return this.isMuted;
  }

  public setMuted(muted: boolean): void {
    this.isMuted = muted;
    if (this.currentAudio) {
      this.currentAudio.muted = muted;
    }
    if (muted && (this.state === 'speaking' || this.state === 'paused' || this.state === 'loading')) {
      this.stop();
    }
    this.notifyState();
  }

  public getVolume(): number {
    return this.volume;
  }

  public setVolume(vol: number): void {
    this.volume = Math.min(1, Math.max(0, vol));
    if (this.currentAudio) {
      this.currentAudio.volume = this.volume;
    }
    if (this.volume === 0) {
      this.setMuted(true);
    } else if (this.isMuted) {
      this.isMuted = false;
      if (this.currentAudio) {
        this.currentAudio.muted = false;
      }
    }
    this.notifyState();
  }

  public getTranscript(): TranscriptEntry[] {
    return [...this.transcript];
  }

  public clearTranscript(): void {
    this.transcript = [];
    this.lastSpeakKey = '';
    this.notifyTranscript();
  }

  public addTranscriptEntry(speaker: 'ivr' | 'user', text: string, lang: 'bn' | 'en' = this.currentLang): void {
    const entry: TranscriptEntry = {
      id: `tr_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
      speaker,
      text,
      lang,
    };
    this.transcript.push(entry);
    if (this.transcript.length > 60) {
      this.transcript.shift();
    }
    this.notifyTranscript();
  }

  private findVoice(lang: 'bn' | 'en'): SpeechSynthesisVoice | null {
    if (!this.voices || this.voices.length === 0) {
      this.loadVoices();
    }
    if (lang === 'bn') {
      return (
        this.voices.find(
          (v) =>
            v.lang.toLowerCase().startsWith('bn') ||
            v.lang.toLowerCase().includes('bengali') ||
            v.name.toLowerCase().includes('bangla') ||
            v.name.toLowerCase().includes('bengali')
        ) || null
      );
    }
    return (
      this.voices.find(
        (v) =>
          v.lang.toLowerCase().startsWith('en') &&
          (v.lang.toLowerCase().includes('bd') ||
            v.lang.toLowerCase().includes('in') ||
            v.lang.toLowerCase().includes('us') ||
            v.lang.toLowerCase().includes('gb'))
      ) ||
      this.voices.find((v) => v.lang.toLowerCase().startsWith('en')) ||
      null
    );
  }

  /**
   * Pre-fetches and caches audio in background for zero-latency menu transitions.
   */
  public prefetch(text: string, lang: 'bn' | 'en' = 'bn'): void {
    if (typeof window === 'undefined' || !text.trim()) return;
    const key = `${lang}:${text.trim()}`;
    if (this.audioBlobCache.has(key) || this.inFlightFetches.has(key)) return;
    void this.fetchServerTtsBlobUrl(text.trim(), lang);
  }

  private async fetchServerTtsBlobUrl(
    text: string,
    lang: 'bn' | 'en',
    signal?: AbortSignal
  ): Promise<string | null> {
    const key = `${lang}:${text}`;
    const existing = this.audioBlobCache.get(key);
    if (existing) return existing;

    try {
      const promise = fetch('/api/ivr/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text, language: lang }),
        signal,
      }).then(async (res) => {
        if (!res.ok) {
          throw new Error(`TTS HTTP ${res.status}`);
        }
        const blob = await res.blob();
        if (!blob || blob.size < 100) {
          throw new Error('Empty audio payload');
        }
        const objectUrl = URL.createObjectURL(blob);
        if (this.audioBlobCache.size >= 80) {
          const oldestKey = this.audioBlobCache.keys().next().value;
          if (oldestKey) {
            const oldUrl = this.audioBlobCache.get(oldestKey);
            if (oldUrl) URL.revokeObjectURL(oldUrl);
            this.audioBlobCache.delete(oldestKey);
          }
        }
        this.audioBlobCache.set(key, objectUrl);
        this.serverTtsAvailable = true;
        return objectUrl;
      });

      this.inFlightFetches.set(key, promise);
      const url = await promise;
      this.inFlightFetches.delete(key);
      return url;
    } catch (err) {
      this.inFlightFetches.delete(key);
      if (err instanceof DOMException && err.name === 'AbortError') {
        return null;
      }
      // Only mark server TTS unavailable if it wasn't an abort
      this.serverTtsAvailable = false;
      return null;
    }
  }

  /**
   * Immediately stops any active speech (Audio + SpeechSynthesis) and cancels pending TTS requests.
   */
  public stop(): void {
    this.activePlaybackToken += 1;
    this.stopListening();

    if (this.currentAbortController) {
      try {
        this.currentAbortController.abort();
      } catch {
        // ignore
      }
      this.currentAbortController = null;
    }

    if (this.currentAudio) {
      try {
        this.currentAudio.pause();
        this.currentAudio.currentTime = 0;
        this.currentAudio.onended = null;
        this.currentAudio.onerror = null;
      } catch {
        // ignore
      }
      this.currentAudio = null;
    }

    if (this.synth) {
      try {
        this.synth.cancel();
      } catch {
        // ignore
      }
      this.currentUtterance = null;
    }

    this.state = 'idle';
    this.notifyState();
  }

  public pause(): void {
    if (this.state === 'speaking') {
      if (this.currentAudio) {
        try {
          this.currentAudio.pause();
          this.state = 'paused';
          this.notifyState();
        } catch {
          // ignore
        }
        return;
      }
      if (this.synth) {
        try {
          this.synth.pause();
          this.state = 'paused';
          this.notifyState();
        } catch {
          // ignore
        }
      }
    }
  }

  public resume(): void {
    if (this.state === 'paused') {
      if (this.currentAudio) {
        this.currentAudio
          .play()
          .then(() => {
            this.state = 'speaking';
            this.notifyState();
          })
          .catch(() => {
            this.state = 'idle';
            this.notifyState();
          });
        return;
      }
      if (this.synth) {
        try {
          this.synth.resume();
          this.state = 'speaking';
          this.notifyState();
        } catch {
          // ignore
        }
      }
    }
  }

  /**
   * Speaks text aloud using server neural Bengali/English audio first,
   * with automatic Web Speech fallback if offline/unavailable.
   */
  public speak(
    text: string,
    lang: 'bn' | 'en' = 'bn',
    options?: {
      onStart?: () => void;
      onEnd?: () => void;
      onError?: () => void;
      rate?: number;
      pitch?: number;
      forceReplay?: boolean;
    }
  ): void {
    const cleanText = text.trim();
    if (!cleanText) return;

    const speakKey = `${lang}:${cleanText}`;
    const now = Date.now();
    if (!options?.forceReplay && this.lastSpeakKey === speakKey && now - this.lastSpeakTimestamp < 450) {
      return;
    }
    this.lastSpeakKey = speakKey;
    this.lastSpeakTimestamp = now;

    this.lastPromptText = cleanText;
    this.lastPromptLang = lang;
    this.currentLang = lang;

    this.addTranscriptEntry('ivr', cleanText, lang);

    // Stop any current playback and increment token
    this.stop();
    const myToken = this.activePlaybackToken;

    if (this.isMuted || this.volume === 0) {
      options?.onStart?.();
      if (options?.onEnd) {
        setTimeout(() => {
          if (this.activePlaybackToken === myToken) {
            options.onEnd?.();
          }
        }, 500);
      }
      return;
    }

    // Fast path: if audio is already cached locally, play immediately
    const cachedUrl = this.audioBlobCache.get(speakKey);
    if (cachedUrl) {
      void this.playAudioUrl(cachedUrl, myToken, cleanText, lang, options);
      return;
    }

    // Fetch natural Bengali / English audio from /api/ivr/tts
    this.state = 'loading';
    this.notifyState();
    const controller = new AbortController();
    this.currentAbortController = controller;

    void this.fetchServerTtsBlobUrl(cleanText, lang, controller.signal).then((blobUrl) => {
      if (this.activePlaybackToken !== myToken) {
        return; // cancelled by user pressing another key
      }
      if (this.currentAbortController === controller) {
        this.currentAbortController = null;
      }

      if (blobUrl) {
        void this.playAudioUrl(blobUrl, myToken, cleanText, lang, options);
      } else {
        // Fallback to browser SpeechSynthesis if server TTS failed
        this.speakWithBrowserSynth(cleanText, lang, myToken, options);
      }
    });
  }

  private async playAudioUrl(
    url: string,
    token: number,
    fallbackText: string,
    lang: 'bn' | 'en',
    options?: {
      onStart?: () => void;
      onEnd?: () => void;
      onError?: () => void;
      rate?: number;
    }
  ): Promise<void> {
    if (this.activePlaybackToken !== token) return;

    try {
      const audio = new Audio(url);
      audio.volume = this.volume;
      audio.muted = this.isMuted;
      if (options?.rate) {
        audio.playbackRate = Math.min(1.25, Math.max(0.8, options.rate));
      }

      this.currentAudio = audio;

      audio.onplay = () => {
        if (this.activePlaybackToken !== token) return;
        this.state = 'speaking';
        this.notifyState();
        options?.onStart?.();
      };

      audio.onended = () => {
        if (this.activePlaybackToken !== token) return;
        if (this.currentAudio === audio) {
          this.currentAudio = null;
        }
        this.state = 'idle';
        this.notifyState();
        options?.onEnd?.();
      };

      audio.onerror = () => {
        if (this.activePlaybackToken !== token) return;
        if (this.currentAudio === audio) {
          this.currentAudio = null;
        }
        // Fallback to browser synth on media decode error
        this.speakWithBrowserSynth(fallbackText, lang, token, options);
      };

      await audio.play();
    } catch {
      if (this.activePlaybackToken !== token) return;
      this.currentAudio = null;
      this.speakWithBrowserSynth(fallbackText, lang, token, options);
    }
  }

  private speakWithBrowserSynth(
    text: string,
    lang: 'bn' | 'en',
    token: number,
    options?: {
      onStart?: () => void;
      onEnd?: () => void;
      onError?: () => void;
      rate?: number;
      pitch?: number;
    }
  ): void {
    if (this.activePlaybackToken !== token) return;

    if (!this.synth) {
      this.state = 'unsupported';
      this.notifyState();
      options?.onError?.();
      return;
    }

    try {
      this.synth.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      const bestVoice = this.findVoice(lang);
      utterance.lang = lang === 'bn' ? (bestVoice?.lang || 'bn-BD') : (bestVoice?.lang || 'en-US');
      utterance.rate = options?.rate ?? (lang === 'bn' ? 0.94 : 0.98);
      utterance.pitch = options?.pitch ?? 1.0;
      utterance.volume = this.volume;

      if (bestVoice) {
        utterance.voice = bestVoice;
      }

      utterance.onstart = () => {
        if (this.activePlaybackToken !== token) return;
        this.state = 'speaking';
        this.currentUtterance = utterance;
        this.notifyState();
        options?.onStart?.();
      };

      utterance.onend = () => {
        if (this.activePlaybackToken !== token) return;
        if (this.currentUtterance === utterance) {
          this.currentUtterance = null;
          this.state = 'idle';
          this.notifyState();
          options?.onEnd?.();
        }
      };

      utterance.onerror = () => {
        if (this.activePlaybackToken !== token) return;
        if (this.currentUtterance === utterance) {
          this.currentUtterance = null;
          this.state = 'idle';
          this.notifyState();
          options?.onError?.();
        }
      };

      this.currentUtterance = utterance;
      this.synth.speak(utterance);
    } catch {
      this.state = 'idle';
      this.notifyState();
      options?.onError?.();
    }
  }

  public replay(options?: { onStart?: () => void; onEnd?: () => void }): void {
    if (this.lastPromptText) {
      this.speak(this.lastPromptText, this.lastPromptLang, { ...options, forceReplay: true });
    }
  }

  public startListening(
    lang: 'bn' | 'en',
    callbacks: {
      onResult: (transcript: string) => void;
      onError: (message: string) => void;
      onEnd: () => void;
    }
  ): boolean {
    if (typeof window === 'undefined') return false;
    const win = window as unknown as {
      SpeechRecognition?: new () => BrowserSpeechRecognition;
      webkitSpeechRecognition?: new () => BrowserSpeechRecognition;
    };
    const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!SpeechRec) {
      callbacks.onError('Speech recognition is not supported in this browser.');
      return false;
    }

    this.stop();

    try {
      const rec = new SpeechRec();
      rec.lang = lang === 'bn' ? 'bn-BD' : 'en-US';
      rec.interimResults = false;
      rec.maxAlternatives = 1;
      rec.continuous = false;

      rec.onresult = (event) => {
        const resultText = event.results?.[0]?.[0]?.transcript?.trim() || '';
        if (resultText) {
          callbacks.onResult(resultText);
        }
      };

      rec.onerror = (event) => {
        callbacks.onError(event.error || 'Microphone recognition failed.');
      };

      rec.onend = () => {
        this.recognition = null;
        callbacks.onEnd();
      };

      this.recognition = rec;
      rec.start();
      return true;
    } catch {
      callbacks.onError('Could not access microphone.');
      return false;
    }
  }

  public stopListening(): void {
    if (this.recognition) {
      try {
        this.recognition.abort();
      } catch {
        // ignore
      }
      this.recognition = null;
    }
  }

  public subscribeState(listener: StateListener): () => void {
    this.stateListeners.add(listener);
    listener(this.state);
    return () => {
      this.stateListeners.delete(listener);
    };
  }

  public subscribeTranscript(listener: TranscriptListener): () => void {
    this.transcriptListeners.add(listener);
    listener(this.transcript);
    return () => {
      this.transcriptListeners.delete(listener);
    };
  }

  private notifyState(): void {
    this.stateListeners.forEach((listener) => {
      try {
        listener(this.state);
      } catch {
        // ignore
      }
    });
  }

  private notifyTranscript(): void {
    this.transcriptListeners.forEach((listener) => {
      try {
        listener([...this.transcript]);
      } catch {
        // ignore
      }
    });
  }
}

export const voiceIvrEngine = new VoiceIvrEngine();
