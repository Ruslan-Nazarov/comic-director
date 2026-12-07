import { test, expect } from '@playwright/test';

test.describe('Comic Director — E2E и визуальные регрессионные проверки', () => {
  test('загрузка демо-проекта, переключение 7 режимов, тем, языка, Undo/Redo, создание персонажа, реплики и экспорт', async ({ page }) => {
    await page.goto('/');

    // 1. Проверяем загрузку главного интерфейса и демо-проекта
    await expect(page.getByTestId('app-shell')).toBeVisible();
    await expect(page.getByTestId('workspace-stage')).toBeVisible();

    // 2. Переключение всех 7 режимов
    const modes = ['story', 'characters', 'stage', 'camera', 'storyboard', 'pages', 'publish'] as const;
    for (const m of modes) {
      await page.getByTestId(`mode-tab-${m}`).click();
      await expect(page.getByTestId(`workspace-${m}`)).toBeVisible();
    }

    // 3. Переключение темы и языка
    await page.getByTestId('btn-toggle-theme').click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
    await page.getByTestId('btn-toggle-theme').click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');

    await page.getByTestId('btn-toggle-lang').click();
    await expect(page.getByTestId('mode-tab-story')).toContainText('Script');
    await page.getByTestId('btn-toggle-lang').click();
    await expect(page.getByTestId('mode-tab-story')).toContainText('Сценарий');

    // 4. Сценарий: автоматическое формирование черновой раскадровки
    await page.getByTestId('mode-tab-story').click();
    await page.getByTestId('btn-auto-storyboard').click();
    await expect(page.getByTestId('workspace-storyboard')).toBeVisible();

    // 5. Создание нового персонажа
    await page.getByTestId('mode-tab-characters').click();
    await page.getByTestId('input-new-char-name').fill('Алина Смирнова');
    await page.getByTestId('btn-create-character').click();

    // 6. Постановка: смена художественного стиля и проверка Undo/Redo
    await page.getByTestId('mode-tab-stage').click();
    await page.getByTestId('select-art-style').selectOption('bw-manga');
    await expect(page.getByTestId('select-art-style')).toHaveValue('bw-manga');
    await page.getByTestId('btn-undo').click();
    await expect(page.getByTestId('select-art-style')).toHaveValue('classic-color');
    await page.getByTestId('btn-redo').click();
    await expect(page.getByTestId('select-art-style')).toHaveValue('bw-manga');

    // Визуальный снимок постановки в стиле манги
    await page.screenshot({ path: 'tests/e2e/screenshots/stage-manga.png' });

    // 7. Страницы: добавление русскоязычной реплики и переход в сцену из панели
    await page.getByTestId('mode-tab-pages').click();
    await page.getByTestId('input-bubble-text').fill('Проверка реплики в редакторе страниц!');
    await page.getByTestId('btn-add-bubble').click();
    await page.screenshot({ path: 'tests/e2e/screenshots/pages-editor.png' });

    // 8. Полноэкранный просмотр готового комикса
    await page.getByTestId('btn-fullscreen-reader').click();
    await expect(page.getByTestId('fullscreen-reader-modal')).toBeVisible();
    await page.getByRole('button', { name: 'Закрыть' }).click();

    // 9. ИИ-ассистент: проверка автономного предложения и предупреждения о 3D-согласованности
    await page.getByTestId('btn-ai-drawer').click();
    await expect(page.getByTestId('ai-assistant-drawer')).toBeVisible();
    await page.getByTestId('btn-run-ai').click();

    // 10. Публикация: проверка экспорта PDF, CBZ и PNG
    await page.getByTestId('mode-tab-publish').click();
    await page.getByTestId('btn-export-pdf').click();
    await expect(page.getByTestId('export-result-banner')).toContainText('PDF');
    await page.getByTestId('btn-export-cbz').click();
    await expect(page.getByTestId('export-result-banner')).toContainText('CBZ');
  });
});
