import React, { useEffect, useRef, useState } from 'react';
import {
  Brush,
  Circle,
  Eraser,
  ImagePlus,
  Layers,
  Minus,
  PaintBucket,
  Pencil,
  Plus,
  Spline,
  Square,
  Type,
  X,
} from 'lucide-react';
import type { RetouchBlendMode, RetouchLayer, RetouchStroke } from '../modules/core/types';
import { useComicStore } from '../modules/desktop/projectStore';
import { renderSceneStateToRgba } from '../modules/render/software3d';
import { createId } from '../modules/core/ids';

type ToolKind = RetouchStroke['tool'];

export const PaintRetouchOverlay: React.FC = () => {
  const { project, retouchModalShotId, setRetouchModalShotId, dispatchCommand } = useComicStore();
  const shot = project.shots.find((s) => s.id === retouchModalShotId);
  const scene = shot ? project.scenes.find((s) => s.id === shot.sceneId) : undefined;
  const state = scene?.states.find((st) => st.id === shot?.stateId);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [tool, setTool] = useState<ToolKind>('brush');
  const [color, setColor] = useState('#f97316');
  const [size, setSize] = useState(5);
  const [opacity, setOpacity] = useState(0.9);
  const [activeLayerId, setActiveLayerId] = useState<string>('');
  const [textInput, setTextInput] = useState('Эффект!');
  const [drawingPoints, setDrawingPoints] = useState<Array<{ x: number; y: number }>>([]);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (shot && shot.retouchLayers.length > 0 && !activeLayerId) {
      setActiveLayerId(shot.retouchLayers[0].id);
    }
  }, [shot, activeLayerId]);

  useEffect(() => {
    if (!shot || !scene || !state || !canvasRef.current) return;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    const base = renderSceneStateToRgba(scene, state, project.characters, w, h, {
      cameraId: shot.cameraId,
      artStyleOverride: shot.artStyleOverride,
    });
    ctx.putImageData(new ImageData(new Uint8ClampedArray(base.rgba), w, h), 0, 0);

    // Draw retouch layers strictly on top without altering the 3D scene
    for (const layer of shot.retouchLayers) {
      if (!layer.visible) continue;
      ctx.save();
      ctx.globalAlpha = layer.opacity;
      ctx.globalCompositeOperation =
        layer.blendMode === 'normal'
          ? 'source-over'
          : (layer.blendMode as GlobalCompositeOperation);

      if (layer.importedImageDataUrl) {
        const img = new Image();
        img.src = layer.importedImageDataUrl;
        if (img.complete) {
          ctx.drawImage(img, layer.offset.x * w, layer.offset.y * h, w * layer.scale.x, h * layer.scale.y);
        } else {
          img.onload = () => {
            ctx.drawImage(img, layer.offset.x * w, layer.offset.y * h, w * layer.scale.x, h * layer.scale.y);
          };
        }
      }

      for (const st of layer.strokes) {
        drawStroke2D(ctx, w, h, st);
      }
      ctx.restore();
    }

    // Live preview stroke
    if (drawingPoints.length > 0) {
      drawStroke2D(ctx, w, h, {
        id: 'preview',
        tool,
        color,
        size,
        opacity,
        points: drawingPoints,
        text: textInput,
      });
    }
  }, [shot, scene, state, project.characters, drawingPoints, tool, color, size, opacity, textInput]);

  if (!shot || !scene || !state) return null;

  const ensureLayer = (): string => {
    if (activeLayerId && shot.retouchLayers.some((l) => l.id === activeLayerId)) {
      return activeLayerId;
    }
    const newId = createId('rlayer');
    const newLayer: RetouchLayer = {
      id: newId,
      name: `Слой ${shot.retouchLayers.length + 1}`,
      visible: true,
      opacity: 1,
      blendMode: 'normal',
      maskedToPanel: true,
      strokes: [],
      offset: { x: 0, y: 0 },
      scale: { x: 1, y: 1 },
    };
    dispatchCommand('Создать слой 2D-ретуши', 'Add 2D retouch layer', (d) => {
      const s = d.shots.find((x) => x.id === shot.id);
      if (s) s.retouchLayers.push(newLayer);
    });
    setActiveLayerId(newId);
    return newId;
  };

  const getNormCoords = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    return {
      x: Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width)),
      y: Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height)),
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const pt = getNormCoords(e);
    if (tool === 'text' || tool === 'fill') {
      const targetLayerId = ensureLayer();
      dispatchCommand('Добавить элемент 2D-ретуши', 'Add 2D retouch element', (d) => {
        const l = d.shots
          .find((x) => x.id === shot.id)
          ?.retouchLayers.find((x) => x.id === targetLayerId);
        if (l) {
          l.strokes.push({
            id: createId('str'),
            tool,
            color,
            size,
            opacity,
            points: [pt],
            text: tool === 'text' ? textInput : undefined,
            fontSize: 24,
          });
        }
      });
      return;
    }
    setDrawingPoints([pt]);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (drawingPoints.length === 0) return;
    const pt = getNormCoords(e);
    if (tool === 'line' || tool === 'rect' || tool === 'ellipse' || tool === 'bezier') {
      setDrawingPoints([drawingPoints[0], pt]);
    } else {
      setDrawingPoints([...drawingPoints, pt]);
    }
  };

  const handlePointerUp = () => {
    if (drawingPoints.length === 0) return;
    const targetLayerId = ensureLayer();
    const committedPoints = [...drawingPoints];
    setDrawingPoints([]);
    dispatchCommand('Штрих 2D-ретуши', '2D retouch stroke', (d) => {
      const l = d.shots
        .find((x) => x.id === shot.id)
        ?.retouchLayers.find((x) => x.id === targetLayerId);
      if (l) {
        l.strokes.push({
          id: createId('str'),
          tool,
          color,
          size,
          opacity,
          points: committedPoints,
        });
      }
    });
  };

  const handleImportImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result);
      const newId = createId('rlayer');
      dispatchCommand(`Импорт слоя ${file.name}`, 'Import 2D image layer', (d) => {
        const s = d.shots.find((x) => x.id === shot.id);
        if (s) {
          s.retouchLayers.push({
            id: newId,
            name: file.name,
            visible: true,
            opacity: 1,
            blendMode: 'normal',
            maskedToPanel: true,
            strokes: [],
            importedImageDataUrl: dataUrl,
            offset: { x: 0, y: 0 },
            scale: { x: 1, y: 1 },
          });
        }
      });
      setActiveLayerId(newId);
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const currentLayer = shot.retouchLayers.find((l) => l.id === activeLayerId);

  return (
    <div className="modal-backdrop">
      <div className="modal-box" style={{ width: 960, height: 640 }}>
        <div
          className="row"
          style={{
            padding: '10px 14px',
            borderBottom: '1px solid var(--border-subtle)',
            justifyContent: 'space-between',
          }}
        >
          <strong>2D-ретушь поверх кадра: «{shot.title}» (3D-сцена сохраняется отдельно)</strong>
          <button onClick={() => setRetouchModalShotId(null)}>
            <X size={14} /> Закрыть
          </button>
        </div>

        <div className="row" style={{ flex: 1, minHeight: 0, alignItems: 'stretch', gap: 0 }}>
          {/* Left Tools */}
          <div
            className="col"
            style={{
              width: 190,
              padding: 10,
              borderRight: '1px solid var(--border-subtle)',
              overflowY: 'auto',
            }}
          >
            <div className="section-title" style={{ marginTop: 0 }}>
              Инструменты
            </div>
            <div className="field-grid">
              {[
                { id: 'brush', label: 'Кисть', icon: <Brush size={12} /> },
                { id: 'pencil', label: 'Карандаш', icon: <Pencil size={12} /> },
                { id: 'eraser', label: 'Ластик', icon: <Eraser size={12} /> },
                { id: 'fill', label: 'Заливка', icon: <PaintBucket size={12} /> },
                { id: 'line', label: 'Линия', icon: <Minus size={12} /> },
                { id: 'bezier', label: 'Безье', icon: <Spline size={12} /> },
                { id: 'rect', label: 'Прямоуг.', icon: <Square size={12} /> },
                { id: 'ellipse', label: 'Эллипс', icon: <Circle size={12} /> },
                { id: 'text', label: 'Текст', icon: <Type size={12} /> },
              ].map((item) => (
                <button
                  key={item.id}
                  className={tool === item.id ? 'active-tab' : ''}
                  style={{ fontSize: 11 }}
                  onClick={() => setTool(item.id as ToolKind)}
                >
                  {item.icon} {item.label}
                </button>
              ))}
            </div>

            <label>Цвет</label>
            <input type="color" value={color} onChange={(e) => setColor(e.target.value)} />

            <label>Размер: {size}px</label>
            <input type="range" min={1} max={32} value={size} onChange={(e) => setSize(Number(e.target.value))} />

            <label>Непрозрачность: {Math.round(opacity * 100)}%</label>
            <input
              type="range"
              min={0.1}
              max={1}
              step={0.05}
              value={opacity}
              onChange={(e) => setOpacity(Number(e.target.value))}
            />

            {tool === 'text' && (
              <>
                <label>Надпись</label>
                <input type="text" value={textInput} onChange={(e) => setTextInput(e.target.value)} />
              </>
            )}

            <button onClick={() => fileRef.current?.click()}>
              <ImagePlus size={13} /> Импорт PNG/SVG
            </button>
            <input
              ref={fileRef}
              type="file"
              accept="image/png,image/svg+xml,image/jpeg,image/webp"
              style={{ display: 'none' }}
              onChange={handleImportImage}
            />
          </div>

          {/* Center Canvas */}
          <div
            style={{
              flex: 1,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              background: '#090d16',
              padding: 12,
            }}
          >
            <canvas
              ref={canvasRef}
              width={640}
              height={420}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              style={{
                maxWidth: '100%',
                maxHeight: '100%',
                border: '1px solid var(--border-subtle)',
                cursor: 'crosshair',
              }}
            />
          </div>

          {/* Right Layers */}
          <div
            className="col"
            style={{
              width: 210,
              padding: 10,
              borderLeft: '1px solid var(--border-subtle)',
              overflowY: 'auto',
            }}
          >
            <div className="row" style={{ justifyContent: 'space-between' }}>
              <span className="section-title" style={{ margin: 0 }}>
                <Layers size={12} /> Слои ({shot.retouchLayers.length})
              </span>
              <button
                style={{ padding: '2px 6px' }}
                onClick={() => {
                  const id = createId('rlayer');
                  dispatchCommand('Новый слой ретуши', 'New retouch layer', (d) => {
                    const s = d.shots.find((x) => x.id === shot.id);
                    if (s) {
                      s.retouchLayers.push({
                        id,
                        name: `Слой ${s.retouchLayers.length + 1}`,
                        visible: true,
                        opacity: 1,
                        blendMode: 'normal',
                        maskedToPanel: true,
                        strokes: [],
                        offset: { x: 0, y: 0 },
                        scale: { x: 1, y: 1 },
                      });
                    }
                  });
                  setActiveLayerId(id);
                }}
              >
                <Plus size={12} />
              </button>
            </div>

            {shot.retouchLayers.map((l) => (
              <div
                key={l.id}
                className={`list-item ${l.id === activeLayerId ? 'selected' : ''}`}
                onClick={() => setActiveLayerId(l.id)}
              >
                <span style={{ fontSize: 12 }}>{l.name}</span>
                <input
                  type="checkbox"
                  checked={l.visible}
                  onChange={(e) =>
                    dispatchCommand('Видимость слоя', 'Layer visibility', (d) => {
                      const lay = d.shots
                        .find((x) => x.id === shot.id)
                        ?.retouchLayers.find((x) => x.id === l.id);
                      if (lay) lay.visible = e.target.checked;
                    })
                  }
                />
              </div>
            ))}

            {currentLayer && (
              <div className="card col" style={{ marginTop: 8 }}>
                <label>Режим смешивания</label>
                <select
                  value={currentLayer.blendMode}
                  onChange={(e) =>
                    dispatchCommand('Режим смешивания слоя', 'Blend mode', (d) => {
                      const lay = d.shots
                        .find((x) => x.id === shot.id)
                        ?.retouchLayers.find((x) => x.id === currentLayer.id);
                      if (lay) lay.blendMode = e.target.value as RetouchBlendMode;
                    })
                  }
                >
                  <option value="normal">Обычный (Normal)</option>
                  <option value="multiply">Умножение (Multiply)</option>
                  <option value="screen">Экран (Screen)</option>
                  <option value="overlay">Перекрытие (Overlay)</option>
                </select>
                <label>Прозрачность: {Math.round(currentLayer.opacity * 100)}%</label>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={currentLayer.opacity}
                  onChange={(e) =>
                    dispatchCommand('Прозрачность слоя', 'Layer opacity', (d) => {
                      const lay = d.shots
                        .find((x) => x.id === shot.id)
                        ?.retouchLayers.find((x) => x.id === currentLayer.id);
                      if (lay) lay.opacity = Number(e.target.value);
                    })
                  }
                />
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

function drawStroke2D(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  st: RetouchStroke
): void {
  ctx.save();
  ctx.globalAlpha *= st.opacity;
  ctx.strokeStyle = st.tool === 'eraser' ? '#ffffff' : st.color;
  ctx.fillStyle = st.color;
  ctx.lineWidth = st.tool === 'pencil' ? Math.max(1, st.size * 0.6) : st.size;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  if (st.tool === 'fill') {
    ctx.globalAlpha *= 0.25;
    ctx.fillRect(0, 0, w, h);
  } else if (st.tool === 'text' && st.points[0] && st.text) {
    ctx.font = `bold ${st.fontSize ?? 24}px Segoe UI, sans-serif`;
    ctx.fillText(st.text, st.points[0].x * w, st.points[0].y * h);
  } else if (st.tool === 'rect' && st.points.length >= 2) {
    const a = st.points[0];
    const b = st.points[1];
    ctx.strokeRect(
      Math.min(a.x, b.x) * w,
      Math.min(a.y, b.y) * h,
      Math.abs(b.x - a.x) * w,
      Math.abs(b.y - a.y) * h
    );
  } else if (st.tool === 'ellipse' && st.points.length >= 2) {
    const a = st.points[0];
    const b = st.points[1];
    ctx.beginPath();
    ctx.ellipse(
      ((a.x + b.x) / 2) * w,
      ((a.y + b.y) / 2) * h,
      Math.max(2, (Math.abs(b.x - a.x) * w) / 2),
      Math.max(2, (Math.abs(b.y - a.y) * h) / 2),
      0,
      0,
      Math.PI * 2
    );
    ctx.stroke();
  } else if (st.tool === 'bezier' && st.points.length >= 2) {
    const a = st.points[0];
    const b = st.points[st.points.length - 1];
    ctx.beginPath();
    ctx.moveTo(a.x * w, a.y * h);
    ctx.quadraticCurveTo(((a.x + b.x) / 2) * w, Math.min(a.y, b.y) * h - 40, b.x * w, b.y * h);
    ctx.stroke();
  } else if (st.points.length >= 2) {
    ctx.beginPath();
    ctx.moveTo(st.points[0].x * w, st.points[0].y * h);
    for (let i = 1; i < st.points.length; i++) {
      ctx.lineTo(st.points[i].x * w, st.points[i].y * h);
    }
    ctx.stroke();
  }
  ctx.restore();
}
