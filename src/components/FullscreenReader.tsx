import React, { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import { useComicStore } from '../modules/desktop/projectStore';
import { renderComicPageToPng } from '../modules/lettering/pageCompositor';
import { pngBytesToDataUrl } from '../modules/render/pngEncoder';

export const FullscreenReader: React.FC = () => {
  const { project, fullscreenReaderOpen, setFullscreenReaderOpen } = useComicStore();
  const [pageIndex, setPageIndex] = useState(0);

  const orderedPages = useMemo(
    () => [...project.pages].sort((a, b) => a.pageNumber - b.pageNumber),
    [project.pages]
  );

  const currentPage = orderedPages[pageIndex] ?? orderedPages[0];
  const dataUrl = useMemo(() => {
    if (!fullscreenReaderOpen || !currentPage) return '';
    const res = renderComicPageToPng(project, currentPage, 0.72);
    return pngBytesToDataUrl(res.pngBytes);
  }, [fullscreenReaderOpen, currentPage, project]);

  if (!fullscreenReaderOpen || !currentPage) return null;

  return (
    <div
      className="modal-backdrop"
      style={{ background: 'rgba(6, 8, 12, 0.96)', zIndex: 1100 }}
      data-testid="fullscreen-reader-modal"
    >
      <div className="col" style={{ width: '94vw', height: '94vh', alignItems: 'center' }}>
        <div
          className="row"
          style={{ width: '100%', justifyContent: 'space-between', color: '#f1f5f9', padding: '6px 0' }}
        >
          <strong>
            {project.metadata.title} — Страница {currentPage.pageNumber} из {orderedPages.length} (
            {project.publication.readingDirection.toUpperCase()})
          </strong>
          <div className="row">
            <button
              disabled={pageIndex <= 0}
              onClick={() => setPageIndex((i) => Math.max(0, i - 1))}
            >
              <ChevronLeft size={15} /> Пред.
            </button>
            <button
              disabled={pageIndex >= orderedPages.length - 1}
              onClick={() => setPageIndex((i) => Math.min(orderedPages.length - 1, i + 1))}
            >
              След. <ChevronRight size={15} />
            </button>
            <button onClick={() => setFullscreenReaderOpen(false)}>
              <X size={15} /> Закрыть
            </button>
          </div>
        </div>
        <div
          style={{
            flex: 1,
            minHeight: 0,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            overflow: 'auto',
          }}
        >
          {dataUrl && (
            <img
              src={dataUrl}
              alt={currentPage.title}
              style={{
                maxHeight: '85vh',
                maxWidth: '90vw',
                boxShadow: '0 20px 60px rgba(0,0,0,0.8)',
                borderRadius: 4,
              }}
            />
          )}
        </div>
      </div>
    </div>
  );
};
