import { Camera, RefreshCw } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

import { Button } from '@/components/ui/button';

export function CapturaFotoAoVivo({ onChange }: { onChange: (foto?: Blob) => void }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const previewRef = useRef<string | undefined>(undefined);
  const [cameraAtiva, setCameraAtiva] = useState(false);
  const [preview, setPreview] = useState<string>();
  const [erro, setErro] = useState<string>();

  function pararCamera() {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    setCameraAtiva(false);
  }

  useEffect(() => {
    previewRef.current = preview;
  }, [preview]);

  useEffect(() => {
    if (cameraAtiva && videoRef.current && streamRef.current) {
      videoRef.current.srcObject = streamRef.current;
      void videoRef.current.play().catch(() => undefined);
    }
  }, [cameraAtiva]);

  useEffect(
    () => () => {
      streamRef.current?.getTracks().forEach((track) => track.stop());
      if (previewRef.current) URL.revokeObjectURL(previewRef.current);
    },
    [],
  );

  async function ativarCamera() {
    setErro(undefined);
    if (!navigator.mediaDevices?.getUserMedia) {
      setErro('A camera nao esta disponivel neste navegador.');
      return;
    }
    try {
      streamRef.current = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: false,
      });
      setCameraAtiva(true);
    } catch {
      setErro('Permita o acesso a camera para capturar a foto ao vivo.');
    }
  }

  async function capturar() {
    const video = videoRef.current;
    if (!video?.videoWidth || !video.videoHeight) return;
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    canvas.getContext('2d')?.drawImage(video, 0, 0);
    const foto = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, 'image/jpeg', 0.9),
    );
    if (!foto) return;
    if (preview) URL.revokeObjectURL(preview);
    const url = URL.createObjectURL(foto);
    setPreview(url);
    onChange(foto);
    pararCamera();
  }

  function refazer() {
    if (preview) URL.revokeObjectURL(preview);
    setPreview(undefined);
    onChange(undefined);
    void ativarCamera();
  }

  return (
    <section className="grid gap-4">
      <div>
        <h3 className="font-semibold">Foto ao vivo</h3>
        <p className="mt-1 text-sm text-text-muted">
          Use a camera agora; arquivos da galeria nao sao aceitos.
        </p>
      </div>
      <div className="mx-auto aspect-[4/3] w-full max-w-xl overflow-hidden rounded-md border border-border bg-surface">
        {cameraAtiva ? (
          <video ref={videoRef} autoPlay muted playsInline className="size-full object-cover" />
        ) : null}
        {!cameraAtiva && preview ? (
          <img
            alt="Foto capturada para registro de presenca"
            className="size-full object-cover"
            src={preview}
          />
        ) : null}
        {!cameraAtiva && !preview ? (
          <div className="flex size-full items-center justify-center text-text-muted">
            <Camera aria-hidden="true" className="size-12" />
          </div>
        ) : null}
      </div>
      {erro ? (
        <p className="text-sm text-danger" role="alert">
          {erro}
        </p>
      ) : null}
      <div className="flex flex-wrap gap-3">
        {cameraAtiva ? (
          <Button type="button" onClick={() => void capturar()}>
            <Camera aria-hidden="true" className="size-4" />
            Tirar foto
          </Button>
        ) : preview ? (
          <Button type="button" variant="outline" onClick={refazer}>
            <RefreshCw aria-hidden="true" className="size-4" />
            Refazer foto
          </Button>
        ) : (
          <Button type="button" onClick={() => void ativarCamera()}>
            <Camera aria-hidden="true" className="size-4" />
            Ativar camera
          </Button>
        )}
      </div>
    </section>
  );
}
