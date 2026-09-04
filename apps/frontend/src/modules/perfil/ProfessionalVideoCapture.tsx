import { CheckCircle2, CircleStop, RefreshCw, Upload, Video } from 'lucide-react';
import { useEffect, useRef, useState, type RefObject } from 'react';

import type { PerfilProfissional } from '@quero-cuidar/shared';

import { Button } from '@/components/ui/button';
import { uploadPerfilMedia } from './perfil-media-api';

interface VideoCaptureProps {
  perfil: PerfilProfissional;
  onUploaded: (perfil: PerfilProfissional) => void;
}

function recorderMime() {
  return ['video/webm', 'video/mp4'].find((type) => MediaRecorder.isTypeSupported(type)) ?? '';
}

function formatTime(seconds: number) {
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

function VideoPreview({
  recording,
  preview,
  savedUrl,
  videoRef,
}: {
  recording: boolean;
  preview?: string;
  savedUrl: string | null;
  videoRef: RefObject<HTMLVideoElement | null>;
}) {
  if (recording)
    return <video ref={videoRef} autoPlay muted playsInline className="size-full object-cover" />;
  const source = preview ?? savedUrl;
  if (source) return <video controls className="size-full object-cover" src={source} />;
  return (
    <div className="flex size-full items-center justify-center text-text-muted">
      <Video aria-hidden="true" className="size-10" />
    </div>
  );
}

interface VideoActionsProps {
  complete: boolean;
  recorded?: Blob;
  recording: boolean;
  seconds: number;
  uploading: boolean;
  onStart: () => void;
  onStop: () => void;
  onReset: () => void;
  onUpload: () => void;
}

function VideoActions(props: VideoActionsProps) {
  if (props.recording)
    return (
      <Button type="button" variant="outline" onClick={props.onStop}>
        <CircleStop aria-hidden="true" className="size-4" />
        Encerrar gravacao
      </Button>
    );
  if (!props.recorded)
    return (
      <Button type="button" variant="outline" onClick={props.onStart}>
        <Video aria-hidden="true" className="size-4" />
        {props.complete ? 'Gravar novamente' : 'Iniciar gravacao'}
      </Button>
    );
  return (
    <>
      <Button type="button" variant="outline" onClick={props.onReset}>
        <RefreshCw aria-hidden="true" className="size-4" />
        Refazer
      </Button>
      <Button
        disabled={props.uploading || props.seconds < 60}
        type="button"
        onClick={props.onUpload}
      >
        <Upload aria-hidden="true" className="size-4" />
        {props.uploading ? 'Enviando...' : 'Usar este video'}
      </Button>
    </>
  );
}

export function ProfessionalVideoCapture({ perfil, onUploaded }: VideoCaptureProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const secondsRef = useRef(0);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const previewRef = useRef<string | undefined>(undefined);
  const [recording, setRecording] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [recorded, setRecorded] = useState<Blob>();
  const [preview, setPreview] = useState<string>();
  const [streamVersion, setStreamVersion] = useState(0);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string>();
  const complete = !perfil.pendencias.includes('video_apresentacao');

  function stopStream() {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    if (timerRef.current) clearInterval(timerRef.current);
    timerRef.current = null;
  }

  function stopRecording() {
    if (recorderRef.current?.state === 'recording') recorderRef.current.stop();
  }

  useEffect(() => {
    previewRef.current = preview;
  }, [preview]);

  useEffect(() => {
    if (!recording || !videoRef.current || !streamRef.current) return;
    videoRef.current.srcObject = streamRef.current;
    void videoRef.current.play().catch(() => undefined);
  }, [recording, streamVersion]);

  useEffect(
    () => () => {
      stopRecording();
      stopStream();
      if (previewRef.current) URL.revokeObjectURL(previewRef.current);
    },
    [],
  );

  async function startRecording() {
    setError(undefined);
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setError('A gravacao de video nao esta disponivel neste navegador.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
      const mimeType = recorderMime();
      const recorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
      streamRef.current = stream;
      recorderRef.current = recorder;
      chunksRef.current = [];
      secondsRef.current = 0;
      setSeconds(0);
      setRecorded(undefined);
      if (preview) URL.revokeObjectURL(preview);
      setPreview(undefined);
      recorder.ondataavailable = (event) => {
        if (event.data.size) chunksRef.current.push(event.data);
      };
      recorder.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || 'video/webm' });
        setRecorded(blob);
        setPreview(URL.createObjectURL(blob));
        setRecording(false);
        stopStream();
      };
      recorder.start(1000);
      setRecording(true);
      setStreamVersion((version) => version + 1);
      timerRef.current = setInterval(() => {
        secondsRef.current += 1;
        setSeconds(secondsRef.current);
        if (secondsRef.current >= 180) stopRecording();
      }, 1000);
    } catch {
      setError('Permita camera e microfone para gravar o video.');
    }
  }

  async function upload() {
    if (!recorded || seconds < 60 || seconds > 180) {
      setError('O video deve ter entre 1 e 3 minutos.');
      return;
    }
    if (recorded.size > 150 * 1024 * 1024) {
      setError('O video deve ter no maximo 150 MB.');
      return;
    }
    const mimeType = recorded.type === 'video/mp4' ? 'video/mp4' : 'video/webm';
    setUploading(true);
    setError(undefined);
    try {
      onUploaded(
        await uploadPerfilMedia(
          {
            tipo: 'video_apresentacao',
            mimeType,
            tamanhoBytes: recorded.size,
            duracaoSegundos: seconds,
          },
          recorded,
        ),
      );
      setRecorded(undefined);
    } catch (uploadError) {
      setError(
        uploadError instanceof Error ? uploadError.message : 'Nao foi possivel enviar o video.',
      );
    } finally {
      setUploading(false);
    }
  }

  function reset() {
    if (preview) URL.revokeObjectURL(preview);
    setPreview(undefined);
    setRecorded(undefined);
    setSeconds(0);
  }

  return (
    <section className="grid gap-4 border-b border-border py-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h3 className="font-semibold">Video de apresentacao</h3>
          <p className="mt-1 text-sm text-text-muted">
            Grave entre 1 e 3 minutos com camera e microfone.
          </p>
        </div>
        {complete ? <CheckCircle2 aria-label="Concluido" className="size-6 text-success" /> : null}
      </div>
      <div className="mx-auto aspect-video w-full max-w-2xl overflow-hidden rounded-md border border-border bg-surface">
        <VideoPreview
          recording={recording}
          preview={preview}
          savedUrl={perfil.videoApresentacaoUrl}
          videoRef={videoRef}
        />
      </div>
      <p className="font-mono text-sm">Duracao: {formatTime(seconds)} / 3:00</p>
      {error ? (
        <p className="text-sm text-danger" role="alert">
          {error}
        </p>
      ) : null}
      <div className="flex flex-wrap gap-3">
        <VideoActions
          complete={complete}
          recorded={recorded}
          recording={recording}
          seconds={seconds}
          uploading={uploading}
          onStart={() => void startRecording()}
          onStop={stopRecording}
          onReset={reset}
          onUpload={() => void upload()}
        />
      </div>
    </section>
  );
}
