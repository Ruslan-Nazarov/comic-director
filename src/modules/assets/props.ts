import type { PropGeometryKind, Vec3 } from '../core/types';

export interface PropAsset {
  id: string;
  nameRu: string;
  nameEn: string;
  category:
    | 'furniture'
    | 'electronics'
    | 'everyday'
    | 'architecture'
    | 'urban'
    | 'nature'
    | 'scifi-lab'
    | 'detective-evidence';
  geometry: PropGeometryKind;
  defaultScale: Vec3;
  color: string;
  secondaryColor?: string;
  roughness: number;
  metalness: number;
  tags: string[];
  license: 'CC0-1.0';
  provenance: string;
}

interface PropSeed {
  nameRu: string;
  nameEn: string;
  category: PropAsset['category'];
  geometry: PropGeometryKind;
  scale: Vec3;
  color: string;
  secondaryColor?: string;
  roughness?: number;
  metalness?: number;
  tags: string[];
}

const PROP_SEEDS: PropSeed[] = [
  // Furniture (20)
  { nameRu: 'Письменный стол дубовый', nameEn: 'Oak Desk', category: 'furniture', geometry: 'desk', scale: { x: 1.6, y: 0.78, z: 0.8 }, color: '#6b4423', secondaryColor: '#3f2814', tags: ['стол', 'кабинет'] },
  { nameRu: 'Офисный стол металлический', nameEn: 'Metal Office Desk', category: 'furniture', geometry: 'desk', scale: { x: 1.5, y: 0.76, z: 0.75 }, color: '#475569', secondaryColor: '#1e293b', metalness: 0.5, tags: ['стол', 'офис'] },
  { nameRu: 'Журнальный столик', nameEn: 'Coffee Table', category: 'furniture', geometry: 'table', scale: { x: 1.0, y: 0.45, z: 0.6 }, color: '#8b5a2b', tags: ['стол', 'гостиная'] },
  { nameRu: 'Обеденный стол', nameEn: 'Dining Table', category: 'furniture', geometry: 'table', scale: { x: 1.8, y: 0.76, z: 1.0 }, color: '#7c4d2b', tags: ['стол', 'кухня'] },
  { nameRu: 'Кофейный столик круглый', nameEn: 'Cafe Round Table', category: 'furniture', geometry: 'table', scale: { x: 0.8, y: 0.74, z: 0.8 }, color: '#d6d3d1', secondaryColor: '#1f2937', tags: ['стол', 'кафе'] },
  { nameRu: 'Офисное кресло', nameEn: 'Office Chair', category: 'furniture', geometry: 'chair', scale: { x: 0.6, y: 1.05, z: 0.6 }, color: '#1e293b', secondaryColor: '#f97316', tags: ['стул', 'офис'] },
  { nameRu: 'Деревянный стул', nameEn: 'Wooden Chair', category: 'furniture', geometry: 'chair', scale: { x: 0.5, y: 0.92, z: 0.5 }, color: '#78350f', tags: ['стул', 'дерево'] },
  { nameRu: 'Стул кафе', nameEn: 'Cafe Chair', category: 'furniture', geometry: 'chair', scale: { x: 0.5, y: 0.88, z: 0.5 }, color: '#991b1b', secondaryColor: '#374151', tags: ['стул', 'кафе'] },
  { nameRu: 'Барный табурет', nameEn: 'Bar Stool', category: 'furniture', geometry: 'chair', scale: { x: 0.42, y: 0.78, z: 0.42 }, color: '#27272a', metalness: 0.6, tags: ['стул', 'бар'] },
  { nameRu: 'Трёхместный диван', nameEn: 'Three-Seat Sofa', category: 'furniture', geometry: 'sofa', scale: { x: 2.2, y: 0.85, z: 0.95 }, color: '#334155', secondaryColor: '#1e293b', tags: ['диван', 'гостиная'] },
  { nameRu: 'Кожаный диван нуар', nameEn: 'Noir Leather Sofa', category: 'furniture', geometry: 'sofa', scale: { x: 2.0, y: 0.82, z: 0.9 }, color: '#451a03', tags: ['диван', 'кабинет'] },
  { nameRu: 'Кресло для отдыха', nameEn: 'Armchair', category: 'furniture', geometry: 'sofa', scale: { x: 0.95, y: 0.88, z: 0.9 }, color: '#7f1d1d', tags: ['кресло', 'гостиная'] },
  { nameRu: 'Книжный шкаф высокий', nameEn: 'Tall Bookshelf', category: 'furniture', geometry: 'bookshelf', scale: { x: 1.2, y: 2.2, z: 0.4 }, color: '#5c3a21', secondaryColor: '#d97706', tags: ['шкаф', 'книги'] },
  { nameRu: 'Архивный стеллаж', nameEn: 'Archive Rack', category: 'furniture', geometry: 'bookshelf', scale: { x: 1.4, y: 2.1, z: 0.45 }, color: '#64748b', metalness: 0.5, tags: ['шкаф', 'архив'] },
  { nameRu: 'Односпальная кровать', nameEn: 'Single Bed', category: 'furniture', geometry: 'bed', scale: { x: 1.1, y: 0.65, z: 2.0 }, color: '#cbd5e1', secondaryColor: '#1e3a8a', tags: ['кровать', 'спальня'] },
  { nameRu: 'Больничная койка', nameEn: 'Hospital Bed', category: 'furniture', geometry: 'bed', scale: { x: 1.05, y: 0.78, z: 2.1 }, color: '#f8fafc', secondaryColor: '#94a3b8', tags: ['кровать', 'больница'] },
  { nameRu: 'Прикроватная тумбочка', nameEn: 'Nightstand', category: 'furniture', geometry: 'box', scale: { x: 0.5, y: 0.55, z: 0.45 }, color: '#7c2d12', tags: ['тумба', 'спальня'] },
  { nameRu: 'Школьная парта', nameEn: 'School Desk', category: 'furniture', geometry: 'desk', scale: { x: 1.2, y: 0.74, z: 0.55 }, color: '#d97706', secondaryColor: '#475569', tags: ['парта', 'школа'] },
  { nameRu: 'Трибуна судьи', nameEn: 'Judge Bench', category: 'furniture', geometry: 'desk', scale: { x: 2.4, y: 1.2, z: 0.9 }, color: '#451a03', tags: ['суд', 'трибуна'] },
  { nameRu: 'Верстак мастерской', nameEn: 'Workbench', category: 'furniture', geometry: 'table', scale: { x: 1.9, y: 0.88, z: 0.8 }, color: '#78350f', secondaryColor: '#334155', tags: ['мастерская', 'стол'] },

  // Electronics & Lighting (15)
  { nameRu: 'Настольная лампа зелёная', nameEn: 'Banker Desk Lamp', category: 'electronics', geometry: 'lamp', scale: { x: 0.3, y: 0.45, z: 0.3 }, color: '#15803d', secondaryColor: '#ca8a04', tags: ['лампа', 'детектив'] },
  { nameRu: 'Торшер современный', nameEn: 'Floor Lamp', category: 'electronics', geometry: 'lamp', scale: { x: 0.4, y: 1.75, z: 0.4 }, color: '#f8fafc', secondaryColor: '#1e293b', tags: ['лампа', 'интерьер'] },
  { nameRu: 'Монитор компьютера', nameEn: 'Desktop Monitor', category: 'electronics', geometry: 'monitor', scale: { x: 0.65, y: 0.45, z: 0.15 }, color: '#0f172a', secondaryColor: '#38bdf8', tags: ['компьютер', 'экран'] },
  { nameRu: 'Двойной экран хакера', nameEn: 'Dual Hacker Screen', category: 'electronics', geometry: 'monitor', scale: { x: 1.2, y: 0.5, z: 0.18 }, color: '#020617', secondaryColor: '#22c55e', tags: ['компьютер', 'киберпанк'] },
  { nameRu: 'Голографическая панель', nameEn: 'Hologram Display', category: 'electronics', geometry: 'monitor', scale: { x: 1.4, y: 0.85, z: 0.08 }, color: '#0284c7', secondaryColor: '#38bdf8', tags: ['голограмма', 'фантастика'] },
  { nameRu: 'Ноутбук открытый', nameEn: 'Open Laptop', category: 'electronics', geometry: 'monitor', scale: { x: 0.38, y: 0.28, z: 0.26 }, color: '#94a3b8', secondaryColor: '#60a5fa', tags: ['ноутбук', 'офис'] },
  { nameRu: 'Старый телевизор', nameEn: 'Retro TV', category: 'electronics', geometry: 'monitor', scale: { x: 0.7, y: 0.55, z: 0.45 }, color: '#3f3f46', secondaryColor: '#9ca3af', tags: ['ретро', 'экран'] },
  { nameRu: 'Серверная стойка', nameEn: 'Server Rack', category: 'electronics', geometry: 'bookshelf', scale: { x: 0.8, y: 2.0, z: 0.8 }, color: '#09090b', secondaryColor: '#22c55e', metalness: 0.7, tags: ['сервер', 'лаборатория'] },
  { nameRu: 'Рентгеновский негатоскоп', nameEn: 'Medical Lightbox', category: 'electronics', geometry: 'monitor', scale: { x: 0.9, y: 0.65, z: 0.1 }, color: '#e2e8f0', secondaryColor: '#bae6fd', tags: ['больница', 'экран'] },
  { nameRu: 'Камера видеонаблюдения', nameEn: 'Security Camera', category: 'electronics', geometry: 'box', scale: { x: 0.2, y: 0.15, z: 0.32 }, color: '#e2e8f0', secondaryColor: '#ef4444', tags: ['охрана', 'улица'] },
  { nameRu: 'Радиоприёмник ретро', nameEn: 'Vintage Radio', category: 'electronics', geometry: 'box', scale: { x: 0.38, y: 0.25, z: 0.2 }, color: '#78350f', secondaryColor: '#fbbf24', tags: ['радио', 'ретро'] },
  { nameRu: 'Микрофон студии', nameEn: 'Studio Microphone', category: 'electronics', geometry: 'lamp', scale: { x: 0.22, y: 0.4, z: 0.22 }, color: '#27272a', metalness: 0.8, tags: ['звук', 'интервью'] },
  { nameRu: 'Смартфон на подставке', nameEn: 'Smartphone', category: 'electronics', geometry: 'monitor', scale: { x: 0.09, y: 0.17, z: 0.03 }, color: '#18181b', secondaryColor: '#38bdf8', tags: ['телефон', 'повседневное'] },
  { nameRu: 'Проектор потолочный', nameEn: 'Projector', category: 'electronics', geometry: 'box', scale: { x: 0.35, y: 0.14, z: 0.32 }, color: '#f1f5f9', tags: ['кино', 'офис'] },
  { nameRu: 'Электрощиток', nameEn: 'Power Breaker Box', category: 'electronics', geometry: 'box', scale: { x: 0.5, y: 0.7, z: 0.18 }, color: '#64748b', secondaryColor: '#f59e0b', tags: ['бункер', 'техника'] },

  // Everyday Items (20)
  { nameRu: 'Керамическая чашка кофе', nameEn: 'Coffee Mug', category: 'everyday', geometry: 'cup', scale: { x: 0.1, y: 0.12, z: 0.1 }, color: '#f8fafc', secondaryColor: '#451a03', tags: ['посуда', 'кафе'] },
  { nameRu: 'Бокал воды', nameEn: 'Water Glass', category: 'everyday', geometry: 'cup', scale: { x: 0.08, y: 0.14, z: 0.08 }, color: '#bae6fd', tags: ['посуда', 'вода'] },
  { nameRu: 'Бумажный стаканчик', nameEn: 'Takeaway Cup', category: 'everyday', geometry: 'cup', scale: { x: 0.09, y: 0.15, z: 0.09 }, color: '#f97316', secondaryColor: '#ffffff', tags: ['кофе', 'улица'] },
  { nameRu: 'Книга в твёрдом переплёте', nameEn: 'Hardcover Book', category: 'everyday', geometry: 'book', scale: { x: 0.22, y: 0.05, z: 0.3 }, color: '#991b1b', secondaryColor: '#fef3c7', tags: ['книга', 'библиотека'] },
  { nameRu: 'Стопка книг', nameEn: 'Book Stack', category: 'everyday', geometry: 'book', scale: { x: 0.28, y: 0.22, z: 0.34 }, color: '#1e3a8a', secondaryColor: '#f59e0b', tags: ['книга', 'школа'] },
  { nameRu: 'Дневник / Записная книжка', nameEn: 'Notebook', category: 'everyday', geometry: 'book', scale: { x: 0.16, y: 0.03, z: 0.22 }, color: '#0f172a', tags: ['журналист', 'заметки'] },
  { nameRu: 'Папка с документами', nameEn: 'Document Folder', category: 'everyday', geometry: 'book', scale: { x: 0.24, y: 0.04, z: 0.32 }, color: '#d97706', tags: ['офис', 'дело'] },
  { nameRu: 'Чемодан кожаный', nameEn: 'Leather Suitcase', category: 'everyday', geometry: 'crate', scale: { x: 0.65, y: 0.45, z: 0.24 }, color: '#78350f', tags: ['багаж', 'путешествие'] },
  { nameRu: 'Рюкзак школьный', nameEn: 'Backpack', category: 'everyday', geometry: 'crate', scale: { x: 0.36, y: 0.46, z: 0.22 }, color: '#2563eb', tags: ['школа', 'сумка'] },
  { nameRu: 'Термос', nameEn: 'Thermos Flask', category: 'everyday', geometry: 'cup', scale: { x: 0.1, y: 0.28, z: 0.1 }, color: '#16a34a', metalness: 0.6, tags: ['поход', 'лес'] },
  { nameRu: 'Бутылка', nameEn: 'Glass Bottle', category: 'everyday', geometry: 'cup', scale: { x: 0.09, y: 0.28, z: 0.09 }, color: '#15803d', tags: ['бар', 'посуда'] },
  { nameRu: 'Тарелка с ужином', nameEn: 'Dinner Plate', category: 'everyday', geometry: 'cup', scale: { x: 0.28, y: 0.04, z: 0.28 }, color: '#f8fafc', tags: ['кухня', 'еда'] },
  { nameRu: 'Чайник заварочный', nameEn: 'Teapot', category: 'everyday', geometry: 'cup', scale: { x: 0.2, y: 0.18, z: 0.2 }, color: '#b45309', tags: ['кухня', 'кафе'] },
  { nameRu: 'Ваза с цветами', nameEn: 'Flower Vase', category: 'everyday', geometry: 'cup', scale: { x: 0.16, y: 0.32, z: 0.16 }, color: '#0284c7', secondaryColor: '#f43f5e', tags: ['интерьер', 'декор'] },
  { nameRu: 'Комнатное растение в горшке', nameEn: 'Potted Plant', category: 'everyday', geometry: 'tree', scale: { x: 0.45, y: 0.9, z: 0.45 }, color: '#166534', secondaryColor: '#9a3412', tags: ['растение', 'офис'] },
  { nameRu: 'Настенные часы', nameEn: 'Wall Clock', category: 'everyday', geometry: 'cup', scale: { x: 0.36, y: 0.36, z: 0.06 }, color: '#f8fafc', secondaryColor: '#0f172a', tags: ['время', 'интерьер'] },
  { nameRu: 'Зонт сложенный', nameEn: 'Closed Umbrella', category: 'everyday', geometry: 'pillar', scale: { x: 0.08, y: 0.85, z: 0.08 }, color: '#1e293b', tags: ['дождь', 'улица'] },
  { nameRu: 'Фонарик ручной', nameEn: 'Flashlight', category: 'everyday', geometry: 'pillar', scale: { x: 0.06, y: 0.22, z: 0.06 }, color: '#334155', secondaryColor: '#facc15', metalness: 0.7, tags: ['свет', 'поиск'] },
  { nameRu: 'Коробка картонная', nameEn: 'Cardboard Box', category: 'everyday', geometry: 'crate', scale: { x: 0.5, y: 0.4, z: 0.5 }, color: '#b45309', tags: ['переезд', 'склад'] },
  { nameRu: 'Мусорная корзина', nameEn: 'Trash Bin', category: 'everyday', geometry: 'cup', scale: { x: 0.32, y: 0.45, z: 0.32 }, color: '#475569', metalness: 0.5, tags: ['офис', 'улица'] },

  // Architecture (15)
  { nameRu: 'Стена бетонная', nameEn: 'Concrete Wall', category: 'architecture', geometry: 'wall', scale: { x: 4.0, y: 3.0, z: 0.2 }, color: '#94a3b8', tags: ['стена', 'комната'] },
  { nameRu: 'Стена кирпичная', nameEn: 'Brick Wall', category: 'architecture', geometry: 'wall', scale: { x: 4.0, y: 3.0, z: 0.22 }, color: '#7f1d1d', tags: ['стена', 'улица'] },
  { nameRu: 'Деревянная дверь', nameEn: 'Wooden Door', category: 'architecture', geometry: 'door', scale: { x: 0.95, y: 2.15, z: 0.1 }, color: '#78350f', secondaryColor: '#fbbf24', tags: ['дверь', 'вход'] },
  { nameRu: 'Бронированная дверь бункера', nameEn: 'Bunker Blast Door', category: 'architecture', geometry: 'door', scale: { x: 1.3, y: 2.2, z: 0.2 }, color: '#334155', secondaryColor: '#f97316', metalness: 0.8, tags: ['дверь', 'бункер'] },
  { nameRu: 'Панорамное окно', nameEn: 'Panoramic Window', category: 'architecture', geometry: 'window', scale: { x: 2.2, y: 1.6, z: 0.1 }, color: '#bae6fd', secondaryColor: '#334155', tags: ['окно', 'вид'] },
  { nameRu: 'Окно с решёткой', nameEn: 'Grated Window', category: 'architecture', geometry: 'window', scale: { x: 1.2, y: 1.2, z: 0.1 }, color: '#93c5fd', secondaryColor: '#1e293b', tags: ['окно', 'тюрьма'] },
  { nameRu: 'Лестничный пролёт', nameEn: 'Staircase', category: 'architecture', geometry: 'stairs', scale: { x: 1.4, y: 1.8, z: 2.6 }, color: '#64748b', tags: ['лестница', 'подъём'] },
  { nameRu: 'Колонна мраморная', nameEn: 'Marble Pillar', category: 'architecture', geometry: 'pillar', scale: { x: 0.5, y: 3.2, z: 0.5 }, color: '#e2e8f0', tags: ['колонна', 'суд'] },
  { nameRu: 'Бетонная опора', nameEn: 'Concrete Column', category: 'architecture', geometry: 'pillar', scale: { x: 0.55, y: 3.0, z: 0.55 }, color: '#64748b', tags: ['колонна', 'метро'] },
  { nameRu: 'Подиум / Сцена', nameEn: 'Stage Platform', category: 'architecture', geometry: 'floor', scale: { x: 3.0, y: 0.3, z: 2.0 }, color: '#475569', tags: ['пол', 'сцена'] },
  { nameRu: 'Барная стойка', nameEn: 'Bar Counter', category: 'architecture', geometry: 'desk', scale: { x: 2.8, y: 1.1, z: 0.7 }, color: '#451a03', secondaryColor: '#d97706', tags: ['кафе', 'бар'] },
  { nameRu: 'Перила крыши', nameEn: 'Roof Railing', category: 'architecture', geometry: 'wall', scale: { x: 3.5, y: 1.0, z: 0.1 }, color: '#334155', metalness: 0.6, tags: ['крыша', 'ограда'] },
  { nameRu: 'Школьная доска', nameEn: 'Chalkboard', category: 'architecture', geometry: 'wall', scale: { x: 2.6, y: 1.2, z: 0.08 }, color: '#14532d', secondaryColor: '#92400e', tags: ['школа', 'класс'] },
  { nameRu: 'Доска улик с фото', nameEn: 'Evidence Corkboard', category: 'architecture', geometry: 'wall', scale: { x: 1.8, y: 1.1, z: 0.06 }, color: '#b45309', secondaryColor: '#f8fafc', tags: ['детектив', 'расследование'] },
  { nameRu: 'Вентиляционная шахта', nameEn: 'Ventilation Duct', category: 'architecture', geometry: 'box', scale: { x: 0.8, y: 0.6, z: 2.2 }, color: '#94a3b8', metalness: 0.7, tags: ['крыша', 'бункер'] },

  // Urban & Vehicles (15)
  { nameRu: 'Уличный фонарь', nameEn: 'Streetlight', category: 'urban', geometry: 'streetlight', scale: { x: 0.5, y: 4.2, z: 0.5 }, color: '#1e293b', secondaryColor: '#fde047', tags: ['улица', 'свет'] },
  { nameRu: 'Неоновая вывеска', nameEn: 'Neon Sign', category: 'urban', geometry: 'monitor', scale: { x: 1.6, y: 0.6, z: 0.12 }, color: '#0f172a', secondaryColor: '#f97316', tags: ['улица', 'неон'] },
  { nameRu: 'Седан городской', nameEn: 'City Sedan Car', category: 'urban', geometry: 'car', scale: { x: 1.9, y: 1.45, z: 4.3 }, color: '#334155', secondaryColor: '#38bdf8', metalness: 0.5, tags: ['машина', 'улица'] },
  { nameRu: 'Патрульная машина', nameEn: 'Patrol Car', category: 'urban', geometry: 'car', scale: { x: 1.95, y: 1.5, z: 4.4 }, color: '#0f172a', secondaryColor: '#ef4444', tags: ['полиция', 'машина'] },
  { nameRu: 'Фургон доставки', nameEn: 'Delivery Van', category: 'urban', geometry: 'car', scale: { x: 2.1, y: 2.2, z: 4.8 }, color: '#f8fafc', secondaryColor: '#f97316', tags: ['транспорт', 'улица'] },
  { nameRu: 'Парковая скамейка', nameEn: 'Park Bench', category: 'urban', geometry: 'sofa', scale: { x: 1.7, y: 0.85, z: 0.65 }, color: '#78350f', secondaryColor: '#1e293b', tags: ['парк', 'сидеть'] },
  { nameRu: 'Почтовый ящик', nameEn: 'Mailbox', category: 'urban', geometry: 'box', scale: { x: 0.45, y: 1.2, z: 0.45 }, color: '#1d4ed8', tags: ['улица', 'почта'] },
  { nameRu: 'Телефонная будка', nameEn: 'Phone Booth', category: 'urban', geometry: 'window', scale: { x: 1.0, y: 2.3, z: 1.0 }, color: '#dc2626', secondaryColor: '#bae6fd', tags: ['улица', 'нуар'] },
  { nameRu: 'Мусорный контейнер', nameEn: 'Dumpster', category: 'urban', geometry: 'crate', scale: { x: 1.6, y: 1.2, z: 1.1 }, color: '#14532d', tags: ['переулок', 'улица'] },
  { nameRu: 'Пожарный гидрант', nameEn: 'Fire Hydrant', category: 'urban', geometry: 'pillar', scale: { x: 0.35, y: 0.75, z: 0.35 }, color: '#dc2626', tags: ['улица', 'деталь'] },
  { nameRu: 'Дорожный знак «Стоп»', nameEn: 'Stop Road Sign', category: 'urban', geometry: 'streetlight', scale: { x: 0.55, y: 2.4, z: 0.1 }, color: '#dc2626', secondaryColor: '#ffffff', tags: ['дорога', 'знак'] },
  { nameRu: 'Светофор', nameEn: 'Traffic Light', category: 'urban', geometry: 'streetlight', scale: { x: 0.4, y: 3.5, z: 0.4 }, color: '#18181b', secondaryColor: '#22c55e', tags: ['улица', 'дорога'] },
  { nameRu: 'Остановка транспорта', nameEn: 'Bus Shelter', category: 'urban', geometry: 'window', scale: { x: 2.8, y: 2.4, z: 1.2 }, color: '#475569', secondaryColor: '#93c5fd', tags: ['улица', 'город'] },
  { nameRu: 'Ящик с инструментами', nameEn: 'Toolbox', category: 'urban', geometry: 'crate', scale: { x: 0.5, y: 0.28, z: 0.25 }, color: '#b91c1c', tags: ['гараж', 'инструменты'] },
  { nameRu: 'Поручень вагона метро', nameEn: 'Subway Handrail', category: 'urban', geometry: 'pillar', scale: { x: 0.06, y: 2.2, z: 0.06 }, color: '#cbd5e1', metalness: 0.9, tags: ['метро', 'транспорт'] },

  // Nature (10)
  { nameRu: 'Лиственное дерево', nameEn: 'Deciduous Tree', category: 'nature', geometry: 'tree', scale: { x: 2.2, y: 4.5, z: 2.2 }, color: '#15803d', secondaryColor: '#78350f', tags: ['природа', 'парк'] },
  { nameRu: 'Осеннее дерево', nameEn: 'Autumn Tree', category: 'nature', geometry: 'tree', scale: { x: 2.1, y: 4.2, z: 2.1 }, color: '#ea580c', secondaryColor: '#5c3a21', tags: ['природа', 'осень'] },
  { nameRu: 'Сосна высокая', nameEn: 'Pine Tree', category: 'nature', geometry: 'tree', scale: { x: 1.8, y: 5.5, z: 1.8 }, color: '#14532d', secondaryColor: '#451a03', tags: ['лес', 'природа'] },
  { nameRu: 'Парковый куст', nameEn: 'Park Bush', category: 'nature', geometry: 'tree', scale: { x: 1.2, y: 0.95, z: 1.2 }, color: '#16a34a', tags: ['природа', 'куст'] },
  { nameRu: 'Валун гранитный', nameEn: 'Granite Boulder', category: 'nature', geometry: 'crate', scale: { x: 1.1, y: 0.75, z: 0.9 }, color: '#64748b', tags: ['природа', 'камень'] },
  { nameRu: 'Бревно лесное', nameEn: 'Fallen Log', category: 'nature', geometry: 'pillar', scale: { x: 0.4, y: 2.4, z: 0.4 }, color: '#5c3a21', tags: ['лес', 'природа'] },
  { nameRu: 'Клумба с цветами', nameEn: 'Flower Bed', category: 'nature', geometry: 'floor', scale: { x: 1.8, y: 0.25, z: 1.0 }, color: '#166534', secondaryColor: '#f43f5e', tags: ['парк', 'цветы'] },
  { nameRu: 'Сакура цветущая', nameEn: 'Cherry Blossom Tree', category: 'nature', geometry: 'tree', scale: { x: 2.3, y: 4.0, z: 2.3 }, color: '#f9a8d4', secondaryColor: '#451a03', tags: ['манга', 'парк'] },
  { nameRu: 'Указатель лесной тропы', nameEn: 'Trail Signpost', category: 'nature', geometry: 'streetlight', scale: { x: 0.4, y: 1.9, z: 0.12 }, color: '#78350f', secondaryColor: '#fef3c7', tags: ['лес', 'тропа'] },
  { nameRu: 'Кострище каменное', nameEn: 'Stone Campfire Ring', category: 'nature', geometry: 'cup', scale: { x: 0.9, y: 0.25, z: 0.9 }, color: '#475569', secondaryColor: '#f97316', tags: ['лес', 'лагерь'] },

  // Sci-Fi, Lab & Detective Evidence (10)
  { nameRu: 'Лабораторная капсула', nameEn: 'Bio Containment Pod', category: 'scifi-lab', geometry: 'pillar', scale: { x: 1.1, y: 2.4, z: 1.1 }, color: '#0ea5e9', secondaryColor: '#334155', tags: ['лаборатория', 'фантастика'] },
  { nameRu: 'Микроскоп исследовательский', nameEn: 'Research Microscope', category: 'scifi-lab', geometry: 'lamp', scale: { x: 0.22, y: 0.38, z: 0.26 }, color: '#e2e8f0', secondaryColor: '#0284c7', tags: ['лаборатория', 'наука'] },
  { nameRu: 'Колба с реагентом', nameEn: 'Reagent Flask', category: 'scifi-lab', geometry: 'cup', scale: { x: 0.12, y: 0.24, z: 0.12 }, color: '#22d3ee', tags: ['химия', 'лаборатория'] },
  { nameRu: 'Пульт управления звездолётом', nameEn: 'Starship Console', category: 'scifi-lab', geometry: 'desk', scale: { x: 2.2, y: 1.0, z: 0.9 }, color: '#1e293b', secondaryColor: '#38bdf8', tags: ['космос', 'пульт'] },
  { nameRu: 'Капитанское кресло', nameEn: 'Captain Command Chair', category: 'scifi-lab', geometry: 'chair', scale: { x: 0.8, y: 1.25, z: 0.8 }, color: '#0f172a', secondaryColor: '#f97316', tags: ['космос', 'кресло'] },
  { nameRu: 'Кейс с уликами', nameEn: 'Forensic Evidence Case', category: 'detective-evidence', geometry: 'crate', scale: { x: 0.48, y: 0.16, z: 0.36 }, color: '#94a3b8', metalness: 0.8, tags: ['детектив', 'улики'] },
  { nameRu: 'Лупа криминалиста', nameEn: 'Magnifying Glass', category: 'detective-evidence', geometry: 'cup', scale: { x: 0.12, y: 0.03, z: 0.24 }, color: '#d97706', secondaryColor: '#bae6fd', tags: ['детектив', 'поиск'] },
  { nameRu: 'Сейф стальной', nameEn: 'Steel Safe', category: 'detective-evidence', geometry: 'crate', scale: { x: 0.65, y: 0.85, z: 0.55 }, color: '#334155', secondaryColor: '#cbd5e1', metalness: 0.85, tags: ['детектив', 'сейф'] },
  { nameRu: 'Тактический жезл / меч', nameEn: 'Tactical Baton / Blade', category: 'detective-evidence', geometry: 'weapon', scale: { x: 0.08, y: 0.85, z: 0.08 }, color: '#1e293b', secondaryColor: '#f97316', metalness: 0.9, tags: ['оружие', 'экшен'] },
  { nameRu: 'Энергетический щит / кристалл', nameEn: 'Energy Artifact', category: 'scifi-lab', geometry: 'weapon', scale: { x: 0.35, y: 0.65, z: 0.35 }, color: '#f97316', secondaryColor: '#fde047', tags: ['артефакт', 'фантастика'] },
];

export const BUILTIN_PROPS: PropAsset[] = PROP_SEEDS.map((seed, index) => ({
  id: `prop_asset_${String(index + 1).padStart(3, '0')}`,
  nameRu: seed.nameRu,
  nameEn: seed.nameEn,
  category: seed.category,
  geometry: seed.geometry,
  defaultScale: seed.scale,
  color: seed.color,
  secondaryColor: seed.secondaryColor,
  roughness: seed.roughness ?? 0.65,
  metalness: seed.metalness ?? 0.15,
  tags: seed.tags,
  license: 'CC0-1.0',
  provenance: 'Comic Director Built-in Prop Pack',
}));
