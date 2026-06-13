"use client";

import { useCallback, useEffect, useRef, useState } from "react";

interface VoiceControlsProps {
  onTranscript: (text: string) => void;
  patientReply: string | null;
  disabled?: boolean;
}

export function VoiceControls({ onTranscript, patientReply, disabled }: VoiceControlsProps) {
  const [listening, setListening] = useState(false);
  const [supported, setSupported] = useState(true);
  const [voiceEnabled, setVoiceEnabled] = useState(false);
  const recognitionRef = useRef<SpeechRecognition | null>(null);

  useEffect(() => {
    const SpeechRecognitionCtor =
      typeof window !== "undefined"
        ? (window.SpeechRecognition ?? window.webkitSpeechRecognition)
        : undefined;
    if (!SpeechRecognitionCtor) {
      setSupported(false);
      return;
    }
    const recognition = new SpeechRecognitionCtor();
    recognition.continuous = false;
    recognition.interimResults = false;
    recognition.lang = "en-US";
    recognition.onresult = (event: SpeechRecognitionEvent) => {
      const text = event.results[0]?.[0]?.transcript ?? "";
      if (text) onTranscript(text);
      setListening(false);
    };
    recognition.onerror = () => setListening(false);
    recognition.onend = () => setListening(false);
    recognitionRef.current = recognition;
  }, [onTranscript]);

  useEffect(() => {
    if (patientReply && voiceEnabled) {
      const utterance = new SpeechSynthesisUtterance(patientReply);
      utterance.rate = 0.95;
      window.speechSynthesis.cancel();
      window.speechSynthesis.speak(utterance);
    }
  }, [patientReply, voiceEnabled]);

  const startListening = useCallback(() => {
    if (!recognitionRef.current || disabled) return;
    setListening(true);
    recognitionRef.current.start();
  }, [disabled]);

  if (!supported) {
    return <p className="text-xs text-[var(--muted)]">Voice not supported in this browser. Use text input.</p>;
  }

  return (
    <div className="flex items-center gap-3">
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" checked={voiceEnabled} onChange={(e) => setVoiceEnabled(e.target.checked)} />
        Patient voice (TTS)
      </label>
      <button
        type="button"
        className={`btn ${listening ? "btn-danger" : "btn-secondary"}`}
        onClick={startListening}
        disabled={disabled || listening}
      >
        {listening ? "Listening..." : "🎤 Speak"}
      </button>
    </div>
  );
}

// Web Speech API types
interface SpeechRecognition extends EventTarget {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  start(): void;
  stop(): void;
  onresult: ((event: SpeechRecognitionEvent) => void) | null;
  onerror: ((event: Event) => void) | null;
  onend: (() => void) | null;
}

interface SpeechRecognitionEvent extends Event {
  results: SpeechRecognitionResultList;
}

interface SpeechRecognitionResultList {
  [index: number]: SpeechRecognitionResult;
  length: number;
}

interface SpeechRecognitionResult {
  [index: number]: SpeechRecognitionAlternative;
  length: number;
}

interface SpeechRecognitionAlternative {
  transcript: string;
  confidence: number;
}

declare global {
  interface Window {
    SpeechRecognition: new () => SpeechRecognition;
    webkitSpeechRecognition: new () => SpeechRecognition;
  }
}
