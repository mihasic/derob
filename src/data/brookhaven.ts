export type AvatarScalePreset = 'adult' | 'teen' | 'kid';

export type AvatarOutfitPreset =
  | 'bacon'
  | 'police'
  | 'doctor'
  | 'firefighter'
  | 'barista'
  | 'tuxedo'
  | 'racer'
  | 'hoodie';

export type AvatarHatPreset = 'none' | 'police_cap' | 'fire_helmet' | 'crown' | 'cap' | 'headphones';

export type BackpackToolId =
  | 'none'
  | 'phone'
  | 'flashlight'
  | 'c4'
  | 'extinguisher'
  | 'coffee'
  | 'soda'
  | 'burger'
  | 'pizza'
  | 'donut'
  | 'icecream'
  | 'guitar'
  | 'skateboard'
  | 'balloon'
  | 'stethoscope';

export type EmoteId = 'none' | 'wave' | 'dance' | 'sit' | 'sleep' | 'cheer' | 'salute' | 'backflip';

export type BrookhavenJobId =
  | 'citizen'
  | 'police'
  | 'firefighter'
  | 'doctor'
  | 'barista'
  | 'student'
  | 'outlaw'
  | 'racer';

export interface RpAvatarProfile {
  rpName: string;
  rpBio: string;
  scale: AvatarScalePreset;
  outfit: AvatarOutfitPreset;
  hat: AvatarHatPreset;
  skinColor: string;
  jacketColor: string;
  pantsColor: string;
}

export const DEFAULT_RP_PROFILE: RpAvatarProfile = {
  rpName: 'Игрок',
  rpBio: '',
  scale: 'adult',
  outfit: 'bacon',
  hat: 'none',
  skinColor: '#ead7c7',
  jacketColor: '#1b1d22',
  pantsColor: '#1e2724',
};

export const OUTFIT_PRESETS: { id: AvatarOutfitPreset; label: string; jacket: string; pants: string }[] = [
  { id: 'bacon', label: 'Классическая куртка', jacket: '#1b1d22', pants: '#1e2724' },
  { id: 'police', label: 'Форма полиции', jacket: '#1d4ed8', pants: '#0f172a' },
  { id: 'doctor', label: 'Форма врача', jacket: '#f8fafc', pants: '#0ea5e9' },
  { id: 'firefighter', label: 'Форма пожарного', jacket: '#dc2626', pants: '#18181b' },
  { id: 'barista', label: 'Фартук бариста', jacket: '#065f46', pants: '#1e293b' },
  { id: 'tuxedo', label: 'VIP смокинг', jacket: '#09090b', pants: '#09090b' },
  { id: 'racer', label: 'Гоночный комбинезон', jacket: '#f97316', pants: '#111827' },
  { id: 'hoodie', label: 'Уличное худи', jacket: '#7c3aed', pants: '#1e293b' },
];

export const HAT_PRESETS: { id: AvatarHatPreset; label: string }[] = [
  { id: 'none', label: 'Без головного убора' },
  { id: 'cap', label: 'Кепка' },
  { id: 'headphones', label: 'Наушники' },
  { id: 'police_cap', label: 'Фуражка полиции' },
  { id: 'fire_helmet', label: 'Каска пожарного' },
  { id: 'crown', label: 'Золотая корона' },
];

export const BACKPACK_TOOLS: {
  id: BackpackToolId;
  label: string;
  emoji: string;
  desc: string;
  actionHint: string;
}[] = [
  { id: 'none', label: 'Пустые руки', emoji: '✋', desc: 'Убрать предмет из рук.', actionHint: '' },
  { id: 'phone', label: 'Смартфон', emoji: '📱', desc: 'Смартфон со светящимся экраном.', actionHint: 'Сделать селфи' },
  { id: 'flashlight', label: 'Фонарик LED', emoji: '🔦', desc: '3D-луч света для ночных прогулок и секретов.', actionHint: 'Вкл/Выкл свет' },
  { id: 'c4', label: 'Бомба C4', emoji: '💣', desc: 'Взрывает хранилище банка или домашние сейфы!', actionHint: 'Взорвать C4!' },
  { id: 'extinguisher', label: 'Огнетушитель', emoji: '🧯', desc: 'Тушит пожар в доме (+€5 000!).', actionHint: 'Тушить пеной' },
  { id: 'coffee', label: 'Кофе', emoji: '☕', desc: 'Тёплый ароматный кофе (+ускорение бега на 15 с!).', actionHint: 'Выпить кофе' },
  { id: 'soda', label: 'Газировка', emoji: '🥤', desc: 'Холодная шипучая газировка с трубочкой!', actionHint: 'Выпить газировку' },
  { id: 'burger', label: 'Бургер', emoji: '🍔', desc: 'Сочный бургер с сыром и зеленью.', actionHint: 'Съесть бургер' },
  { id: 'pizza', label: 'Пицца', emoji: '🍕', desc: 'Горячий кусочек пиццы с пепперони.', actionHint: 'Съесть пиццу' },
  { id: 'donut', label: 'Пончик', emoji: '🍩', desc: 'Сладкий глазированный пончик из пекарни.', actionHint: 'Съесть пончик' },
  { id: 'icecream', label: 'Мороженое', emoji: '🍦', desc: 'Сливочное мороженое в хрустящем рожке.', actionHint: 'Съесть мороженое' },
  { id: 'guitar', label: 'Гитара', emoji: '🎸', desc: 'Играть живые аккорды на набережной.', actionHint: 'Сыграть аккорд' },
  { id: 'skateboard', label: 'Скейтборд', emoji: '🛹', desc: 'Быстрая езда по городу (2x скорость)!', actionHint: 'Трюк!' },
  { id: 'balloon', label: 'Воздушный шар', emoji: '🎈', desc: 'Высокие прыжки с низкой гравитацией!', actionHint: 'Суперпрыжок' },
  { id: 'stethoscope', label: 'Стетоскоп', emoji: '🩺', desc: 'Лечите жителей города за €1 500!', actionHint: 'Вылечить' },
];

export const EMOTE_LIST: { id: EmoteId; label: string; emoji: string }[] = [
  { id: 'none', label: 'Остановить', emoji: '⏹️' },
  { id: 'wave', label: 'Помахать', emoji: '👋' },
  { id: 'dance', label: 'Танец', emoji: '🕺' },
  { id: 'sit', label: 'Сесть', emoji: '🪑' },
  { id: 'sleep', label: 'Прилечь / Сон', emoji: '😴' },
  { id: 'cheer', label: 'Победа', emoji: '🙌' },
  { id: 'salute', label: 'Честь', emoji: '🫡' },
  { id: 'backflip', label: 'Сальто назад', emoji: '🤸' },
];

export const BROOKHAVEN_JOBS: { id: BrookhavenJobId; label: string; badge: string; desc: string; defaultOutfit: AvatarOutfitPreset }[] = [
  { id: 'citizen', label: 'Житель', badge: '#38bdf8', desc: 'Свободные поездки, гонки, обустройство домов и прогулки.', defaultOutfit: 'bacon' },
  { id: 'police', label: 'Полиция', badge: '#3b82f6', desc: 'Сирена, радар скорости, камеры и погони по шоссе.', defaultOutfit: 'police' },
  { id: 'firefighter', label: 'Пожарный', badge: '#f97316', desc: 'Тушение пожаров в домах и пожарная машина.', defaultOutfit: 'firefighter' },
  { id: 'doctor', label: 'Врач', badge: '#ef4444', desc: 'Лечение горожан и дежурство в больнице.', defaultOutfit: 'doctor' },
  { id: 'barista', label: 'Бариста', badge: '#10b981', desc: 'Подача кофе и вафель в кофейне на канале.', defaultOutfit: 'barista' },
  { id: 'student', label: 'Ученик', badge: '#facc15', desc: 'Занятия в лицее и футбол на школьном поле.', defaultOutfit: 'hoodie' },
  { id: 'outlaw', label: 'Взломщик', badge: '#f43f5e', desc: 'Взлом банковского хранилища с C4, банкоматы и уход от полиции!', defaultOutfit: 'tuxedo' },
  { id: 'racer', label: 'Гонщик', badge: '#a855f7', desc: 'Побеждайте во всех 6 гонках, трамплинах и радарах скорости.', defaultOutfit: 'racer' },
];
