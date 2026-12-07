import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import type {
  CameraConfig,
  CompositionGuide,
  Project,
  Scene,
  SceneState,
} from '../modules/core/types';
import {
  buildThreeCamera,
  populateThreeScene,
  renderSceneStateToRgba,
} from '../modules/render';
import { projectWorldToCamera2D } from '../modules/camera';

interface StageViewportProps {
  project: Project;
  scene: Scene;
  state: SceneState;
  cameraIdOverride?: string;
  interactive?: boolean;
  showGuides?: boolean;
  onSelectCharacter?: (characterId: string) => void;
  onSelectProp?: (propId: string) => void;
  onOrbitCamera?: (camId: string, nextPos: { x: number; y: number; z: number }) => void;
  onMoveCharacter?: (characterId: string, pos: { x: number; y: number; z: number }) => void;
  heightCss?: string;
}

function GuideOverlay({ guide }: { guide: CompositionGuide }) {
  if (guide === 'none') return null;
  return (
    <svg
      style={{
        position: 'absolute',
        inset: 0,
        width: '100%',
        height: '100%',
        pointerEvents: 'none',
      }}
      viewBox="0 0 100 100"
      preserveAspectRatio="none"
    >
      {/* Safe frame */}
      <rect x="4" y="4" width="92" height="92" fill="none" stroke="rgba(249,115,22,0.35)" strokeWidth="0.35" strokeDasharray="2 1" />
      {guide === 'thirds' && (
        <>
          <line x1="33.33" y1="0" x2="33.33" y2="100" stroke="rgba(255,255,255,0.45)" strokeWidth="0.35" />
          <line x1="66.66" y1="0" x2="66.66" y2="100" stroke="rgba(255,255,255,0.45)" strokeWidth="0.35" />
          <line x1="0" y1="33.33" x2="100" y2="33.33" stroke="rgba(255,255,255,0.45)" strokeWidth="0.35" />
          <line x1="0" y1="66.66" x2="100" y2="66.66" stroke="rgba(255,255,255,0.45)" strokeWidth="0.35" />
        </>
      )}
      {guide === 'golden' && (
        <>
          <line x1="38.2" y1="0" x2="38.2" y2="100" stroke="rgba(249,115,22,0.55)" strokeWidth="0.35" />
          <line x1="61.8" y1="0" x2="61.8" y2="100" stroke="rgba(249,115,22,0.55)" strokeWidth="0.35" />
          <line x1="0" y1="38.2" x2="100" y2="38.2" stroke="rgba(249,115,22,0.55)" strokeWidth="0.35" />
          <line x1="0" y1="61.8" x2="100" y2="61.8" stroke="rgba(249,115,22,0.55)" strokeWidth="0.35" />
        </>
      )}
      {guide === 'diagonals' && (
        <>
          <line x1="0" y1="0" x2="100" y2="100" stroke="rgba(255,255,255,0.4)" strokeWidth="0.35" />
          <line x1="100" y1="0" x2="0" y2="100" stroke="rgba(255,255,255,0.4)" strokeWidth="0.35" />
        </>
      )}
      {guide === 'center' && (
        <>
          <line x1="50" y1="0" x2="50" y2="100" stroke="rgba(249,115,22,0.55)" strokeWidth="0.35" />
          <line x1="0" y1="50" x2="100" y2="50" stroke="rgba(249,115,22,0.55)" strokeWidth="0.35" />
        </>
      )}
    </svg>
  );
}

export const StageViewport: React.FC<StageViewportProps> = ({
  project,
  scene,
  state,
  cameraIdOverride,
  interactive = true,
  showGuides = true,
  onSelectCharacter,
  onSelectProp,
  onOrbitCamera,
  onMoveCharacter,
  heightCss = '100%',
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const glCanvasRef = useRef<HTMLCanvasElement>(null);
  const swCanvasRef = useRef<HTMLCanvasElement>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const threeSceneRef = useRef<THREE.Scene>(new THREE.Scene());
  const [contextMode, setContextMode] = useState<'webgl' | 'software'>('webgl');
  const dragRef = useRef<{
    active: boolean;
    button: number;
    startX: number;
    startY: number;
    draggingCharId?: string;
    startPos?: { x: number; y: number; z: number };
  }>({ active: false, button: 0, startX: 0, startY: 0 });

  const activeCamera: CameraConfig =
    state.cameras.find((c) => c.id === (cameraIdOverride ?? state.activeCameraId)) ??
    state.cameras[0];

  const needsSoftwareFilter =
    state.artStyle.halftoneEnabled ||
    state.artStyle.crossHatchEnabled ||
    state.artStyle.styleId === 'noir' ||
    state.artStyle.styleId === 'minimal-line' ||
    state.artStyle.styleId === 'pencil-sketch' ||
    state.artStyle.styleId === 'watercolor';

  const showSoftware = needsSoftwareFilter || contextMode === 'software';

  // Render scene (Three.js WebGL with seamless fallback to deterministic software 3D rasterizer)
  useEffect(() => {
    const container = containerRef.current;
    const glCanvas = glCanvasRef.current;
    const swCanvas = swCanvasRef.current;
    if (!container || !glCanvas || !swCanvas) return;

    const width = Math.max(320, container.clientWidth || 640);
    const height = Math.max(220, container.clientHeight || 400);
    const aspect = width / height;

    if (!showSoftware) {
      try {
        if (!rendererRef.current) {
          const glRenderer = new THREE.WebGLRenderer({
            canvas: glCanvas,
            antialias: true,
            preserveDrawingBuffer: true,
          });
          glRenderer.shadowMap.enabled = true;
          glCanvas.addEventListener('webglcontextlost', (e) => {
            e.preventDefault();
            rendererRef.current = null;
            setContextMode('software');
          });
          glCanvas.addEventListener('webglcontextrestored', () => {
            setContextMode('webgl');
          });
          rendererRef.current = glRenderer;
        }
        const renderer = rendererRef.current;
        renderer.setSize(width, height, false);
        populateThreeScene(threeSceneRef.current, scene, state, project.characters);
        const cam = buildThreeCamera(state, aspect, cameraIdOverride);
        renderer.render(threeSceneRef.current, cam);
        return;
      } catch {
        setContextMode('software');
      }
    }

    // Software 3D fallback / full pixel-stylized render on dedicated 2D canvas
    const renderW = Math.min(640, Math.max(320, Math.round(width * 0.75)));
    const renderH = Math.max(180, Math.round(renderW / aspect));
    swCanvas.width = renderW;
    swCanvas.height = renderH;
    const ctx = swCanvas.getContext('2d');
    if (ctx) {
      const buf = renderSceneStateToRgba(scene, state, project.characters, renderW, renderH, {
        cameraId: cameraIdOverride,
      });
      const imgData = new ImageData(new Uint8ClampedArray(buf.rgba), renderW, renderH);
      ctx.putImageData(imgData, 0, 0);
    }
  }, [project.characters, scene, state, cameraIdOverride, showSoftware]);

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const activeCanvas = showSoftware ? swCanvasRef.current : glCanvasRef.current;
    if (!interactive || !activeCanvas) return;
    const rect = activeCanvas.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / Math.max(1, rect.width);
    const ny = (e.clientY - rect.top) / Math.max(1, rect.height);
    const aspect = rect.width / Math.max(1, rect.height);

    // Hit-test characters via projected 2D bounding center
    let hitCharId: string | undefined;
    let bestDist = 0.14;
    for (const cs of state.characters) {
      const proj = projectWorldToCamera2D(
        { x: cs.position.x, y: cs.position.y + 1.0, z: cs.position.z },
        activeCamera,
        aspect
      );
      if (proj.visible) {
        const d = Math.hypot(proj.x - nx, proj.y - ny);
        if (d < bestDist) {
          bestDist = d;
          hitCharId = cs.characterId;
        }
      }
    }

    if (hitCharId && e.button === 0) {
      onSelectCharacter?.(hitCharId);
      const cs = state.characters.find((c) => c.characterId === hitCharId);
      dragRef.current = {
        active: true,
        button: e.button,
        startX: e.clientX,
        startY: e.clientY,
        draggingCharId: hitCharId,
        startPos: cs ? { ...cs.position } : undefined,
      };
      return;
    }

    // Hit-test props
    let hitPropId: string | undefined;
    let bestPropDist = 0.12;
    for (const p of scene.props) {
      const proj = projectWorldToCamera2D(
        { x: p.position.x, y: p.position.y + p.scale.y * 0.5, z: p.position.z },
        activeCamera,
        aspect
      );
      if (proj.visible) {
        const d = Math.hypot(proj.x - nx, proj.y - ny);
        if (d < bestPropDist) {
          bestPropDist = d;
          hitPropId = p.id;
        }
      }
    }
    if (hitPropId && e.button === 0) {
      onSelectProp?.(hitPropId);
    }

    dragRef.current = {
      active: true,
      button: e.button,
      startX: e.clientX,
      startY: e.clientY,
      startPos: { ...activeCamera.position },
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!interactive || !dragRef.current.active || !dragRef.current.startPos) return;
    const dx = (e.clientX - dragRef.current.startX) / 140;
    const dy = (e.clientY - dragRef.current.startY) / 140;

    if (dragRef.current.draggingCharId && onMoveCharacter) {
      const p = dragRef.current.startPos;
      onMoveCharacter(dragRef.current.draggingCharId, {
        x: Number((p.x + dx * 2).toFixed(2)),
        y: p.y,
        z: Number((p.z + dy * 2).toFixed(2)),
      });
    } else if (onOrbitCamera && activeCamera) {
      const p = dragRef.current.startPos;
      onOrbitCamera(activeCamera.id, {
        x: Number((p.x - dx * 3).toFixed(2)),
        y: Number(Math.max(0.3, p.y + dy * 2).toFixed(2)),
        z: p.z,
      });
    }
  };

  const handlePointerUp = () => {
    dragRef.current.active = false;
  };

  const handleWheel = (e: React.WheelEvent<HTMLCanvasElement>) => {
    if (!interactive || !onOrbitCamera || !activeCamera) return;
    const factor = e.deltaY > 0 ? 0.35 : -0.35;
    const dx = activeCamera.position.x - activeCamera.target.x;
    const dy = activeCamera.position.y - activeCamera.target.y;
    const dz = activeCamera.position.z - activeCamera.target.z;
    const dist = Math.max(0.6, Math.hypot(dx, dy, dz));
    const nextScale = Math.max(0.5, dist + factor) / dist;
    onOrbitCamera(activeCamera.id, {
      x: Number((activeCamera.target.x + dx * nextScale).toFixed(2)),
      y: Number((activeCamera.target.y + dy * nextScale).toFixed(2)),
      z: Number((activeCamera.target.z + dz * nextScale).toFixed(2)),
    });
  };

  return (
    <div
      ref={containerRef}
      style={{
        position: 'relative',
        width: '100%',
        height: heightCss,
        minHeight: 220,
        background: '#090d16',
        borderRadius: 6,
        overflow: 'hidden',
        userSelect: 'none',
      }}
    >
      <canvas
        ref={glCanvasRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerLeave={handlePointerUp}
        onWheel={handleWheel}
        style={{
          width: '100%',
          height: '100%',
          display: showSoftware ? 'none' : 'block',
          cursor: interactive ? 'grab' : 'default',
        }}
      />
      <canvas
        ref={swCanvasRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerLeave={handlePointerUp}
        onWheel={handleWheel}
        style={{
          width: '100%',
          height: '100%',
          display: showSoftware ? 'block' : 'none',
          cursor: interactive ? 'grab' : 'default',
        }}
      />
      {showGuides && activeCamera && <GuideOverlay guide={activeCamera.guide} />}
      <div
        style={{
          position: 'absolute',
          left: 8,
          bottom: 8,
          background: 'rgba(15, 18, 24, 0.78)',
          color: '#e2e8f0',
          padding: '3px 8px',
          borderRadius: 4,
          fontSize: 11,
          pointerEvents: 'none',
        }}
      >
        {activeCamera?.name} · {activeCamera?.focalLengthMm}мм · {state.artStyle.name}
      </div>
    </div>
  );
};
