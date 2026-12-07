import React, { useState } from 'react';
import {
  Archive,
  CheckCircle2,
  Download,
  FileText,
  Film,
  Image,
  Layers,
  Package,
} from 'lucide-react';
import { useComicStore } from '../modules/desktop/projectStore';
import { assetLibrary } from '../modules/assets/library';
import {
  exportAnimaticToGif,
  exportAnimaticToMp4BrowserFallback,
  exportPageImage,
  exportPageToOra,
  exportPageToSvg,
  exportProjectToCbz,
  exportProjectToPdf,
  exportProjectToWebtoonSlices,
  renderAnimaticFrames,
} from '../modules/export';
import { serializePortableComicProj } from '../modules/storage/portableFormat';
import {
  base64ToUint8,
  getElectronBridge,
  saveExportedBytes,
  uint8ToBase64,
} from '../modules/desktop/electronBridge';

export const PublishView: React.FC<{ onStatus: (msg: string) => void }> = ({ onStatus }) => {
  const { project, activePageId, dispatchCommand } = useComicStore();
  const [busy, setBusy] = useState(false);
  const [progressMsg, setProgressMsg] = useState('');
  const [lastExportResult, setLastExportResult] = useState('');

  const page = project.pages.find((p) => p.id === activePageId) ?? project.pages[0];
  const licenseInfo = assetLibrary.getLicenseSummary();

  const runExport = async (
    label: string,
    fn: () => Promise<{ filename: string; bytes: Uint8Array; ext: string; mime: string }>
  ) => {
    setBusy(true);
    setProgressMsg(`Выполняется экспорт: ${label}...`);
    try {
      const res = await fn();
      const saved = await saveExportedBytes(res.filename, res.bytes, res.ext, res.mime);
      const summary = `${label}: ${res.bytes.length.toLocaleString()} байт → ${saved.savedPath ?? res.filename}`;
      setLastExportResult(summary);
      onStatus(summary);
    } catch (err) {
      const msg = `Ошибка экспорта (${label}): ${err instanceof Error ? err.message : String(err)}`;
      setLastExportResult(msg);
      onStatus(msg);
    } finally {
      setBusy(false);
      setProgressMsg('');
    }
  };

  return (
    <div style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 12, overflowY: 'auto' }}>
      <div className="row" style={{ justifyContent: 'space-between' }}>
        <h2 style={{ margin: 0, fontSize: 16 }}>Публикация и экспорт готового комикса</h2>
        {busy && <span className="badge">{progressMsg}</span>}
      </div>

      {/* Print & Publication Settings */}
      <div className="card col">
        <div className="section-title" style={{ marginTop: 0 }}>
          Параметры печати и публикации
        </div>
        <div className="field-grid">
          <div>
            <label>Название публикации</label>
            <input
              type="text"
              value={project.publication.title}
              onChange={(e) =>
                dispatchCommand('Название публикации', 'Publication title', (d) => {
                  d.publication.title = e.target.value;
                })
              }
            />
          </div>
          <div>
            <label>Автор</label>
            <input
              type="text"
              value={project.publication.author}
              onChange={(e) =>
                dispatchCommand('Автор публикации', 'Publication author', (d) => {
                  d.publication.author = e.target.value;
                })
              }
            />
          </div>
          <div>
            <label>Разрешение (DPI)</label>
            <select
              value={project.publication.dpi}
              onChange={(e) =>
                dispatchCommand('DPI публикации', 'Publication DPI', (d) => {
                  d.publication.dpi = Number(e.target.value);
                })
              }
            >
              <option value={150}>150 DPI (Экран)</option>
              <option value={300}>300 DPI (Полиграфическая печать)</option>
              <option value={600}>600 DPI (Ч/Б манга печать)</option>
            </select>
          </div>
          <div>
            <label>Цветовой профиль</label>
            <select
              value={project.publication.colorProfile}
              onChange={(e) =>
                dispatchCommand('Цветовой профиль', 'Color profile', (d) => {
                  d.publication.colorProfile = e.target.value as never;
                })
              }
            >
              <option value="sRGB">sRGB (Стандарт / Web)</option>
              <option value="CMYK-simulated">CMYK (Имитация печати)</option>
              <option value="Grayscale">Оттенки серого (Манга)</option>
            </select>
          </div>
          <div>
            <label>Обрезные припуски (Bleed, мм)</label>
            <input
              type="number"
              min={0}
              max={15}
              value={project.publication.bleedMm}
              onChange={(e) =>
                dispatchCommand('Припуски', 'Bleed mm', (d) => {
                  d.publication.bleedMm = Number(e.target.value) || 0;
                })
              }
            />
          </div>
          <div className="row" style={{ alignItems: 'flex-end' }}>
            <label>
              <input
                type="checkbox"
                checked={project.publication.includeTrimMarks}
                onChange={(e) =>
                  dispatchCommand('Метки реза', 'Trim marks', (d) => {
                    d.publication.includeTrimMarks = e.target.checked;
                  })
                }
              />{' '}
              Метки обреза в PDF
            </label>
          </div>
        </div>
      </div>

      {/* Export Buttons Grid */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))',
          gap: 10,
        }}
      >
        <button
          className="primary"
          disabled={busy}
          data-testid="btn-export-pdf"
          onClick={() =>
            runExport('Многостраничный PDF', async () => ({
              filename: `${project.metadata.title}.pdf`,
              bytes: await exportProjectToPdf(project, 0.7),
              ext: 'pdf',
              mime: 'application/pdf',
            }))
          }
        >
          <FileText size={15} /> Экспорт PDF ({project.pages.length} стр.)
        </button>

        <button
          disabled={busy}
          data-testid="btn-export-cbz"
          onClick={() =>
            runExport('Архив комикса CBZ', async () => ({
              filename: `${project.metadata.title}.cbz`,
              bytes: exportProjectToCbz(project, 0.7),
              ext: 'cbz',
              mime: 'application/zip',
            }))
          }
        >
          <Archive size={15} /> Экспорт CBZ (с ComicInfo.xml)
        </button>

        <button
          disabled={busy || !page}
          data-testid="btn-export-png"
          onClick={() =>
            runExport('Страница PNG', async () => ({
              filename: `${page.title}.png`,
              bytes: await exportPageImage(project, page, 'png', 0.8),
              ext: 'png',
              mime: 'image/png',
            }))
          }
        >
          <Image size={15} /> Страница PNG (300 DPI)
        </button>

        <button
          disabled={busy || !page}
          onClick={() =>
            runExport('Страница JPEG', async () => ({
              filename: `${page.title}.jpg`,
              bytes: await exportPageImage(project, page, 'jpeg', 0.8),
              ext: 'jpg',
              mime: 'image/jpeg',
            }))
          }
        >
          <Image size={15} /> Страница JPEG
        </button>

        <button
          disabled={busy || !page}
          onClick={() =>
            runExport('Страница WebP', async () => ({
              filename: `${page.title}.webp`,
              bytes: await exportPageImage(project, page, 'webp', 0.8),
              ext: 'webp',
              mime: 'image/webp',
            }))
          }
        >
          <Image size={15} /> Страница WebP
        </button>

        <button
          disabled={busy || !page}
          onClick={() =>
            runExport('Векторный SVG', async () => ({
              filename: `${page.title}.svg`,
              bytes: new TextEncoder().encode(exportPageToSvg(project, page)),
              ext: 'svg',
              mime: 'image/svg+xml',
            }))
          }
        >
          <Download size={15} /> Экспорт SVG (кириллица)
        </button>

        <button
          disabled={busy || !page}
          onClick={() =>
            runExport('Многослойный OpenRaster (.ora)', async () => ({
              filename: `${page.title}.ora`,
              bytes: exportPageToOra(project, page, 0.6),
              ext: 'ora',
              mime: 'image/openraster',
            }))
          }
        >
          <Layers size={15} /> Экспорт OpenRaster (.ora)
        </button>

        <button
          disabled={busy}
          onClick={() =>
            runExport('Вертикальный Webtoon', async () => {
              const slices = exportProjectToWebtoonSlices(project, 800, 1280);
              return {
                filename: slices[0]?.filename ?? 'webtoon_001.png',
                bytes: slices[0]?.pngBytes ?? new Uint8Array(),
                ext: 'png',
                mime: 'image/png',
              };
            })
          }
        >
          <Download size={15} /> Вертикальный Webtoon
        </button>

        <button
          disabled={busy}
          onClick={() =>
            runExport('Аниматик GIF', async () => ({
              filename: `${project.metadata.title}-animatic.gif`,
              bytes: exportAnimaticToGif(project, 320, 180, 6),
              ext: 'gif',
              mime: 'image/gif',
            }))
          }
        >
          <Film size={15} /> Аниматик GIF89a
        </button>

        <button
          disabled={busy}
          data-testid="btn-export-mp4"
          onClick={() =>
            runExport('Аниматик MP4', async () => {
              const bridge = getElectronBridge();
              if (bridge) {
                const frames = renderAnimaticFrames(project, 640, 360, 8);
                const res = await bridge.encodeMp4WithFfmpeg(
                  frames.map((f) => uint8ToBase64(f.pngBytes)),
                  8
                );
                if (res.ok && res.base64) {
                  return {
                    filename: `${project.metadata.title}-animatic.mp4`,
                    bytes: base64ToUint8(res.base64),
                    ext: 'mp4',
                    mime: 'video/mp4',
                  };
                }
              }
              return {
                filename: `${project.metadata.title}-animatic.mp4`,
                bytes: exportAnimaticToMp4BrowserFallback(project, 320, 180, 6),
                ext: 'mp4',
                mime: 'video/mp4',
              };
            })
          }
        >
          <Film size={15} /> Аниматик MP4 (FFmpeg)
        </button>

        <button
          disabled={busy}
          onClick={() =>
            runExport('Переносимый проект (.comicproj)', async () => ({
              filename: `${project.metadata.title}-portable.comicproj`,
              bytes: serializePortableComicProj(project),
              ext: 'comicproj',
              mime: 'application/zip',
            }))
          }
        >
          <Package size={15} /> Переносимый пакет проекта
        </button>
      </div>

      {lastExportResult && (
        <div className="card row" style={{ borderColor: 'var(--success)' }} data-testid="export-result-banner">
          <CheckCircle2 size={16} color="var(--success)" />
          <span>{lastExportResult}</span>
        </div>
      )}

      {/* License Audit Summary */}
      <div className="card col">
        <div className="section-title" style={{ marginTop: 0 }}>
          Аудит встроенной библиотеки и лицензий
        </div>
        <div style={{ fontSize: 12 }}>
          Персонажи: <strong>{licenseInfo.characters}</strong> · Позы: <strong>{licenseInfo.poses}</strong> ·
          Локации: <strong>{licenseInfo.locations}</strong> · Предметы: <strong>{licenseInfo.props}</strong> ·
          Шаблоны страниц: <strong>{licenseInfo.pageTemplates}</strong> · Звуки: <strong>{licenseInfo.audio}</strong> ·
          Лицензии проверены: <strong>{licenseInfo.allLicensesVerified ? 'Да (CC0 / MIT)' : 'Требуется проверка'}</strong>
        </div>
      </div>
    </div>
  );
};
