import { Camera, CheckCircle2, RefreshCw, Upload } from 'lucide-react';
import { useEffect, useRef, useState, type RefObject } from 'react';

import type { PerfilProfissional } from '@quero-cuidar/shared';

import { Button } from '@/components/ui/button';
import { uploadPerfilMedia } from './perfil-media-api';

interface PhotoCaptureProps {
  perfil: PerfilProfissional;
  onUploaded: (perfil: PerfilProfissional) => void;
}

function PhotoPreview({
  cameraActive,
  preview,
  savedUrl,
  videoRef,
}: {
  cameraActive: boolean;
  preview?: string;
  savedUrl: string | null;
  videoRef: RefObject<HTMLVideoElement | null>;
}) {
  if (cameraActive) {
    return <video ref={videoRef} autoPlay muted playsInline className="size-full object-cover" />;
  }
  const source = preview ?? savedUrl;
  if (source)
    return <img className="size-full object-cover" src={source} alt="Foto profissional" />;
  return (
    <div className="flex size-full items-center justify-center text-text-muted">
      <Camera aria-hidden="true" className="size-10" />
    </div>
  );
}

interface PhotoActionsProps {
  cameraActive: boolean;
  captured?: Blob;
  complete: boolean;
  uploading: boolean;
  onStart: () => void;
  onCapture: () => void;
  onReset: () => void;
  onUpload: () => void;
}

function PhotoActions(props: PhotoActionsProps) {
  if (props.cameraActive) {
    return (
      <Button type="button" onClick={props.onCapture}>
        <Camera aria-hidden="true" className="size-4" />
        Tirar foto
      </Button>
    );
  }
  if (!props.captured) {
    return (
      <Button type="button" variant="outline" onClick={props.onStart}>
        <Camera aria-hidden="true" className="size-4" />
        {props.complete ? 'Capturar novamente' : 'Ativar camera'}
      </Button>
    );
  }
  return (
    <>
      <Button type="button" variant="outline" onClick={props.onReset}>
        <RefreshCw aria-hidden="true" className="size-4" />
        Refazer
      </Button>
      <Button disabled={props.uploading} type="button" onClick={props.onUpload}>
        <Upload aria-hidden="true" className="size-4" />
        {props.uploading ? 'Enviando...' : 'Usar esta foto'}
      </Button>
    </>
  );
}

export function ProfessionalPhotoCapture({ perfil, onUploaded }: PhotoCaptureProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const previewRef = useRef<string | undefined>(undefined);
  const [captured, setCaptured] = useState<Blob>();
  const [preview, setPreview] = useState<string>();
  const [cameraActive, setCameraActive] = useState(false);
  const [streamVersion, setStreamVersion] = useState(0);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string>();
  const complete = !perfil.pendencias.includes('foto_ao_vivo');

  function stopCamera() {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    setCameraActive(false);
  }

  useEffect(() => {
    previewRef.current = preview;
  }, [preview]);

  useEffect(() => {
    if (!cameraActive || !videoRef.current || !streamRef.current) return;
    videoRef.current.srcObject = streamRef.current;
    void videoRef.current.play().catch(() => undefined);
  }, [cameraActive, streamVersion]);

  useEffect(
    () => () => {
      stopCamera();
      if (previewRef.current) URL.revokeObjectURL(previewRef.current);
    },
    [],
  );

  async function startCamera() {
    setError(undefined);
    if (!navigator.mediaDevices?.getUserMedia) {
      setError('A camera nao esta disponivel neste navegador.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: false,
      });
      streamRef.current = stream;
      setCameraActive(true);
      setStreamVersion((version) => version + 1);
    } catch {
      setError('Permita o acesso a camera para tirar a foto ao vivo.');
    }
  }

  async function capture() {
    const video = videoRef.current;
    if (!video?.videoWidth || !video.videoHeight) return;
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    canvas.getContext('2d')?.drawImage(video, 0, 0);
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, 'image/jpeg', 0.9),
    );
    if (!blob) return;
    if (preview) URL.revokeObjectURL(preview);
    setCaptured(blob);
    setPreview(URL.createObjectURL(blob));
    stopCamera();
  }

  async function upload() {
    if (!captured) return;
    if (captured.size > 5 * 1024 * 1024) {
      setError('A foto deve ter no maximo 5 MB.');
      return;
    }
    setUploading(true);
    setError(undefined);
    try {
      onUploaded(
        await uploadPerfilMedia(
          { tipo: 'foto_ao_vivo', mimeType: 'image/jpeg', tamanhoBytes: captured.size },
          captured,
        ),
      );
      setCaptured(undefined);
    } catch (uploadError) {
      setError(
        uploadError instanceof Error ? uploadError.message : 'Nao foi possivel enviar a foto.',
      );
    } finally {
      setUploading(false);
    }
  }

  function reset() {
    if (preview) URL.revokeObjectURL(preview);
    setCaptured(undefined);
    setPreview(undefined);
  }

  return (
    <section className="grid gap-4 border-b border-border pb-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h3 className="font-semibold">Foto ao vivo</h3>
          <p className="mt-1 text-sm text-text-muted">
            Capturada agora pela camera deste dispositivo.
          </p>
        </div>
        {complete ? <CheckCircle2 aria-label="Concluida" className="size-6 text-success" /> : null}
      </div>
      <div className="mx-auto aspect-[4/3] w-full max-w-lg overflow-hidden rounded-md border border-border bg-surface">
        <PhotoPreview
          cameraActive={cameraActive}
          preview={preview}
          savedUrl={perfil.fotoUrl}
          videoRef={videoRef}
        />
      </div>
      {error ? (
        <p className="text-sm text-danger" role="alert">
          {error}
        </p>
      ) : null}
      <div className="flex flex-wrap gap-3">
        <PhotoActions
          cameraActive={cameraActive}
          captured={captured}
          complete={complete}
          uploading={uploading}
          onStart={() => void startCamera()}
          onCapture={() => void capture()}
          onReset={reset}
          onUpload={() => void upload()}
        />
      </div>
    </section>
  );
}
