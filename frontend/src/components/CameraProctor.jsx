import React, { useEffect, useRef, useState } from 'react';
import { Camera, CameraOff, ShieldCheck, ShieldAlert, Loader2 } from 'lucide-react';
import { FaceLandmarker, FilesetResolver } from '@mediapipe/tasks-vision';

const WASM_URL = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.22-rc.20250304/wasm';
const MODEL_URL =
  'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task';

// Grace period (ms) before a detected issue counts as a strike
const ISSUE_GRACE_MS = 2000;
// Cooldown (ms) between consecutive camera violations
const STRIKE_COOLDOWN_MS = 4500;
// Head pose thresholds (normalized ratios of nose relative to face bounds)
const YAW_THRESHOLD = 0.22; // left / right turn
const PITCH_THRESHOLD = 0.22; // up / down tilt

/**
 * Computes approximate horizontal/vertical head deflection from MediaPipe landmarks.
 * Uses nose tip (#1), left cheek/eye outer (#234), right cheek/eye outer (#454),
 * forehead (#10), and chin (#152).
 */
function isHeadTurned(landmarks) {
  const nose = landmarks[1];
  const left = landmarks[234];
  const right = landmarks[454];
  const top = landmarks[10];
  const bottom = landmarks[152];
  if (!nose || !left || !right || !top || !bottom) return false;

  const faceWidth = Math.abs(right.x - left.x) || 0.001;
  const faceHeight = Math.abs(bottom.y - top.y) || 0.001;
  const midX = (left.x + right.x) / 2;
  const midY = (top.y + bottom.y) / 2;

  const yawOffset = Math.abs(nose.x - midX) / faceWidth;
  const pitchOffset = Math.abs(nose.y - midY) / faceHeight;

  return yawOffset > YAW_THRESHOLD || pitchOffset > PITCH_THRESHOLD;
}

export default function CameraProctor({ active, onViolation, onStatusChange, compact = false }) {
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const landmarkerRef = useRef(null);
  const timerRef = useRef(null);
  const onViolationRef = useRef(onViolation);
  const onStatusChangeRef = useRef(onStatusChange);
  const issueStartRef = useRef(null);
  const issueKindRef = useRef(null);
  const lastStrikeRef = useRef(0);

  const [status, setStatus] = useState('initializing'); // initializing | ok | head | missing | multi | error
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    onViolationRef.current = onViolation;
  }, [onViolation]);

  useEffect(() => {
    onStatusChangeRef.current = onStatusChange;
  }, [onStatusChange]);

  useEffect(() => {
    if (typeof onStatusChangeRef.current === 'function') {
      onStatusChangeRef.current(status);
    }
  }, [status]);

  useEffect(() => {
    let cancelled = false;

    const cleanup = () => {
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      }
      if (videoRef.current) {
        videoRef.current.srcObject = null;
      }
      if (landmarkerRef.current) {
        try {
          landmarkerRef.current.close();
        } catch (_e) {
          // ignore close errors
        }
        landmarkerRef.current = null;
      }
    };

    if (!active) {
      cleanup();
      return cleanup;
    }

    const start = async () => {
      setStatus('initializing');
      setErrorMsg('');

      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        setStatus('error');
        setErrorMsg('Camera API is not supported in this browser.');
        return;
      }

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'user', width: { ideal: 320 }, height: { ideal: 240 } },
          audio: false,
        });

        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }

        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => {});
        }
      } catch (_err) {
        if (!cancelled) {
          setStatus('error');
          setErrorMsg('Camera access denied or unavailable. Please allow camera permission.');
        }
        return;
      }

      try {
        const vision = await FilesetResolver.forVisionTasks(WASM_URL);
        if (cancelled) return;

        const landmarker = await FaceLandmarker.createFromOptions(vision, {
          baseOptions: {
            modelAssetPath: MODEL_URL,
            delegate: 'CPU',
          },
          runningMode: 'VIDEO',
          numFaces: 2,
          minFaceDetectionConfidence: 0.5,
          minFacePresenceConfidence: 0.5,
          minTrackingConfidence: 0.5,
        });

        if (cancelled) {
          landmarker.close();
          return;
        }

        landmarkerRef.current = landmarker;
        setStatus('ok');

        let lastVideoTime = -1;
        timerRef.current = setInterval(() => {
          if (cancelled || !videoRef.current || !landmarkerRef.current) return;
          const video = videoRef.current;
          if (video.readyState < 2 || video.currentTime === lastVideoTime) return;
          lastVideoTime = video.currentTime;

          let results;
          try {
            results = landmarkerRef.current.detectForVideo(video, performance.now());
          } catch (_e) {
            return;
          }

          const faces = results?.faceLandmarks || [];
          let kind = 'ok';
          let reason = '';

          if (faces.length === 0) {
            kind = 'missing';
            reason = 'Face moved out of camera frame';
          } else if (faces.length > 1) {
            kind = 'multi';
            reason = 'Multiple faces detected in camera';
          } else if (isHeadTurned(faces[0])) {
            kind = 'head';
            reason = 'Head moved / looked away from the screen';
          }

          setStatus(kind);

          const now = Date.now();
          if (kind === 'ok') {
            issueKindRef.current = null;
            issueStartRef.current = null;
            return;
          }

          if (issueKindRef.current !== kind) {
            issueKindRef.current = kind;
            issueStartRef.current = now;
            return;
          }

          const elapsed = now - (issueStartRef.current || now);
          const sinceLastStrike = now - lastStrikeRef.current;
          if (elapsed >= ISSUE_GRACE_MS && sinceLastStrike >= STRIKE_COOLDOWN_MS) {
            lastStrikeRef.current = now;
            issueStartRef.current = now;
            if (typeof onViolationRef.current === 'function') {
              onViolationRef.current(reason);
            }
          }
        }, 250);
      } catch (_err) {
        if (!cancelled) {
          setStatus('error');
          setErrorMsg('Face detection model failed to load. Check internet connection.');
        }
      }
    };

    start();

    return () => {
      cancelled = true;
      cleanup();
    };
  }, [active]);

  const meta = {
    initializing: { color: '#4f46e5', badge: 'badge-info', label: 'Starting camera...', text: 'Initializing face monitor' },
    ok: { color: '#059669', badge: 'badge-success', label: 'Face OK', text: 'Face centered · Looking at screen' },
    head: { color: '#d97706', badge: 'badge-warning', label: 'Head Turned', text: 'Keep your head facing the screen!' },
    missing: { color: '#dc2626', badge: 'badge-danger', label: 'No Face', text: 'Face not detected in camera frame!' },
    multi: { color: '#dc2626', badge: 'badge-danger', label: '2+ Faces', text: 'Multiple faces detected!' },
    error: { color: '#64748b', badge: 'badge-neutral', label: 'Camera Off', text: errorMsg || 'Camera unavailable' },
  }[status];

  return (
    <div className={compact ? '' : 'card'} style={compact ? { marginTop: 12 } : { marginTop: 16 }}>
      <div className="flex-row" style={{ justifyContent: 'space-between', marginBottom: 10 }}>
        <div className="flex-row" style={{ gap: 6, fontWeight: 700, fontSize: 14 }}>
          {status === 'error' ? <CameraOff size={16} color="#64748b" /> : <Camera size={16} color="#4f46e5" />}
          <span>{compact ? 'Pre-Exam Face Check' : 'Live Camera'}</span>
        </div>
        <span className={`badge ${meta.badge}`} style={{ fontSize: 11 }}>
          {status === 'initializing' && <Loader2 size={11} className="spin" />}
          {status === 'ok' && <ShieldCheck size={11} />}
          {(status === 'head' || status === 'missing' || status === 'multi') && <ShieldAlert size={11} />}
          {meta.label}
        </span>
      </div>

      <div
        style={{
          position: 'relative',
          borderRadius: 12,
          overflow: 'hidden',
          border: `2px solid ${meta.color}`,
          background: '#0f172a',
          aspectRatio: '4 / 3',
          maxHeight: compact ? 220 : undefined,
          margin: compact ? '0 auto' : undefined,
        }}
      >
        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted
          style={{
            width: '100%',
            height: '100%',
            objectFit: 'cover',
            transform: 'scaleX(-1)',
            display: status === 'error' ? 'none' : 'block',
          }}
        />
        {status === 'error' && (
          <div
            style={{
              height: '100%',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              padding: 12,
              textAlign: 'center',
              color: '#cbd5e1',
              fontSize: 12,
              gap: 6,
            }}
          >
            <CameraOff size={22} color="#94a3b8" />
            <span>{errorMsg}</span>
          </div>
        )}
        <div
          style={{
            position: 'absolute',
            left: 8,
            right: 8,
            bottom: 8,
            padding: '4px 8px',
            borderRadius: 8,
            background: 'rgba(15, 23, 42, 0.78)',
            color: '#f8fafc',
            fontSize: 11,
            fontWeight: 600,
            textAlign: 'center',
          }}
        >
          {meta.text}
        </div>
      </div>

      {!compact && (
        <div style={{ fontSize: 11, color: '#64748b', marginTop: 8, lineHeight: 1.45 }}>
          Processed locally in your browser. Leaving frame, turning head, or multiple faces count toward the <strong>3-violation limit</strong>.
        </div>
      )}
    </div>
  );
}
