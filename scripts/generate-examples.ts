import fs from 'node:fs';
import path from 'node:path';
import { createDemoProject } from '../src/modules/desktop/demoProject';
import { saveProjectToSqliteAtomic, exportPortablePackageToFile } from '../src/modules/storage/sqliteStore';
import {
  exportAnimaticToGif,
  exportPageImage,
  exportPageToOra,
  exportPageToSvg,
  exportProjectToCbz,
  exportProjectToPdf,
} from '../src/modules/export';
import { exportAnimaticToMp4Node } from '../src/modules/export/ffmpegExporter';

async function main(): Promise<void> {
  const outDir = path.resolve('examples');
  fs.mkdirSync(outDir, { recursive: true });

  const project = createDemoProject();

  // 1. SQLite .comicproj & Portable .comicproj
  saveProjectToSqliteAtomic(path.join(outDir, 'neo-moscow-demo.comicproj'), project);
  exportPortablePackageToFile(path.join(outDir, 'neo-moscow-portable.comicproj'), project);

  // 2. Published Comic (PDF, CBZ, PNG, SVG, ORA)
  const pdfBytes = await exportProjectToPdf(project, 0.7);
  fs.writeFileSync(path.join(outDir, 'neo-moscow-demo.pdf'), pdfBytes);

  const cbzBytes = exportProjectToCbz(project, 0.7);
  fs.writeFileSync(path.join(outDir, 'neo-moscow-demo.cbz'), cbzBytes);

  const pngBytes = await exportPageImage(project, project.pages[0], 'png', 0.8);
  fs.writeFileSync(path.join(outDir, 'neo-moscow-page1.png'), pngBytes);

  const svgText = exportPageToSvg(project, project.pages[0]);
  fs.writeFileSync(path.join(outDir, 'neo-moscow-page1.svg'), svgText, 'utf8');

  const oraBytes = exportPageToOra(project, project.pages[0], 0.6);
  fs.writeFileSync(path.join(outDir, 'neo-moscow-page1.ora'), oraBytes);

  // 3. Animatic (GIF89a + MP4 via FFmpeg)
  const gifBytes = exportAnimaticToGif(project, 320, 180, 6);
  fs.writeFileSync(path.join(outDir, 'neo-moscow-animatic.gif'), gifBytes);

  exportAnimaticToMp4Node(project, path.join(outDir, 'neo-moscow-animatic.mp4'), 640, 360, 8);

  console.log('Generated all examples in:', outDir);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
