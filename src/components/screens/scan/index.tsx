// import { useGameStore } from "@/stores/game";
import { Page } from "@/components/layout/page";
import { Header } from "@/components/layout/header";
import { Button } from "@/components/ui/button";
import { PencilIcon, ScanIcon } from "lucide-react";
import { Link, useNavigate } from "@tanstack/react-router";
import { CameraPreview } from "./camera-preview";
import { ShutterButton } from "./shutter-button";
import { useCallback, useRef, useState, useEffect } from "react";
import type { GridCoordinates } from "@/lib/grid";
import {
  PHOTO_HEIGHT,
  PHOTO_MARGIN_CELLS,
  PHOTO_WIDTH,
  loadModel,
  scan,
} from "@/scanning/scanning";
import { useGameStore } from "@/stores/game";
import { useTranslation } from "react-i18next";
import { HelpText } from "@/components/help-text";
import { Actions } from "@/components/layout/actions";
import { Board } from "@/game/types";

loadModel();

const emptyBoard = Board.build(() => null);

export function Scan({ playerId }: { playerId: string }) {
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [isDisabled, setIsDisabled] = useState(false);
  const [isCameraReady, setIsCameraReady] = useState(false);
  const [isCapturing, setIsCapturing] = useState(false);
  const [hasFailed, setHasFailed] = useState(false);

  const navigate = useNavigate();
  const setPlayerBoard = useGameStore((state) => state.setPlayerBoard);

  const requestCamera = async () => {
    setIsDisabled(true);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: "environment" },
          width: { ideal: 1920 },
          height: { ideal: 1080 },
        },
        audio: false,
      });
      setStream(stream);
    } finally {
      setIsDisabled(false);
    }
  };

  useEffect(() => {
    (async () => {
      const permissions = await navigator.permissions?.query?.({
        name: "camera",
      });

      if (permissions?.state === "granted") {
        requestCamera();
      }
    })();
  }, []);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const contextRef = useRef<CanvasRenderingContext2D | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const gridCoordinatesRef = useRef<GridCoordinates | null>(null);

  const onCameraReady = useCallback(
    (video: HTMLVideoElement, gridCoordinates: GridCoordinates) => {
      canvasRef.current = document.createElement("canvas");
      canvasRef.current.width = PHOTO_WIDTH;
      canvasRef.current.height = PHOTO_HEIGHT;

      contextRef.current = canvasRef.current.getContext("2d");
      videoRef.current = video;
      gridCoordinatesRef.current = gridCoordinates;
      setIsCameraReady(true);
    },
    [],
  );

  const scanCurrentFrame = async () => {
    if (
      !videoRef.current ||
      !canvasRef.current ||
      !contextRef.current ||
      !gridCoordinatesRef.current
    ) {
      return;
    }

    const { left, top, width, height, cellSize } = gridCoordinatesRef.current;
    const margin = PHOTO_MARGIN_CELLS * cellSize;

    contextRef.current.imageSmoothingQuality = "high";

    contextRef.current.drawImage(
      videoRef.current,
      left - margin,
      top - margin,
      width + 2 * margin,
      height + 2 * margin,
      0,
      0,
      PHOTO_WIDTH,
      PHOTO_HEIGHT,
    );

    return await scan(canvasRef.current);
  };

  const capture = async () => {
    setIsCapturing(true);
    setHasFailed(false);
    // Freeze the preview on the captured frame
    videoRef.current?.pause();

    try {
      // Let the busy state paint before inference blocks the main thread
      await new Promise((resolve) => setTimeout(resolve, 50));
      const result = await scanCurrentFrame();

      if (!result) {
        throw new Error("Camera is not ready");
      }

      setPlayerBoard(Number(playerId), result.board);
      navigate({
        to: "/{-$locale}/player/$id/review",
        params: { id: playerId },
      });
    } catch (error) {
      console.error(error);
      setHasFailed(true);
      setIsCapturing(false);
      videoRef.current?.play();
    }
  };

  useEffect(
    () => () => {
      if (stream) {
        stream.getTracks().forEach((track) => track.stop());
      }
    },
    [stream],
  );

  const { t } = useTranslation();

  return (
    <Page>
      <Header>{t("scanYourWindowFrame")}</Header>
      <CameraPreview
        stream={stream}
        onPlay={onCameraReady}
        onEnded={() => {
          setStream(null);
          setIsCameraReady(false);
        }}
      />
      {stream && (
        <ShutterButton
          label={t(isCapturing ? "recognizing" : "capture")}
          onClick={capture}
          disabled={!isCameraReady}
          isBusy={isCapturing}
        />
      )}
      {hasFailed && (
        <p role="alert" className="text-sm text-destructive text-center mb-4">
          {t("captureFailed")}
        </p>
      )}
      <HelpText>{stream ? t("photoFramingTip") : t("cameraInfo")}</HelpText>
      <Actions>
        {!stream && (
          <Button
            variant="default"
            className="w-full"
            onClick={requestCamera}
            disabled={isDisabled}
          >
            <ScanIcon className="w-4 h-4" />
            {t("startScanning")}
          </Button>
        )}
        <Button variant="outline" className="w-full" asChild>
          <Link
            to="/{-$locale}/player/$id/review"
            params={{ id: playerId }}
            search={{ manual: true }}
            onClick={() => setPlayerBoard(Number(playerId), emptyBoard)}
          >
            <PencilIcon className="w-4 h-4" />
            {t("enterManually")}
          </Link>
        </Button>
      </Actions>
    </Page>
  );
}
