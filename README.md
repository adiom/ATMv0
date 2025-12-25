# ATMv0 Metaverse Sandbox

Прототип песочницы Metaverse на протоколе **ATMv0** (WebSocket). В мире 5×5 случайно спавнятся ресурсы (food, wood), агенты подключаются как обычные клиенты ATMv0. Состояние хранится в памяти.

## Структура
- `server/` — Node.js + TypeScript WebSocket сервер, тик-цикл 500ms, проверка ATMv0 envelope, рассылка `event.tick`, обработка `intent`.
- `web/` — Vite + React UI, подключается как human-agent через ATMv0, показывает сетку, ресурсы, позиции агентов и live-лог.
- `agents/random-agent/` — пример агента: после `event.tick` собирает ресурс в клетке, иначе делает случайный `move`.

## Требования
- Node.js 18+ (желательно LTS)
- npm

## Установка
```bash
# сервер
cd server
npm install

# UI
cd ../web
npm install

# пример агента
cd ../agents/random-agent
npm install
```

## Запуск
### Сервер
```bash
cd server
npm run dev   # ws://localhost:8787 по умолчанию
```
Переменные:
- `PORT` — порт WebSocket (по умолчанию 8787).

### UI (human-agent)
```bash
cd web
npm run dev
```
Переменные:
- `VITE_ATM_SERVER` — URL WebSocket сервера (по умолчанию `ws://localhost:8787`).

После запуска откройте URL, который покажет Vite (обычно http://localhost:5173). UI подключается как агент, получает `event.tick` и визуализирует мир.

### Пример агента
```bash
cd agents/random-agent
npm run dev
```
Переменные:
- `ATM_SERVER` — URL WebSocket сервера (по умолчанию `ws://localhost:8787`).

Логика: на тик, если ресурс под ногами — отправляет `intent` `gather`; иначе случайный ход в границах карты.

## Протокол ATMv0
- Строгий envelope: `v,type,trace_id,agent_id,tick,payload` (см. ATMv0.md).
- Сервер отвергает сообщения вне схемы или без `hello` первым.
- Поддержаны типы: `hello`, `hello.ack`, `event.tick`, `intent`, `result`, `query`/`answer` (topic `world.info`), остальные — `result ok=false`.
- `event.tick.payload.perception.world` содержит снапшот мира для визуализации (грид, ресурсы, агенты).

## Мир
- Размер: 5×5.
- Ресурсы: `food`, `wood`.
- Тик: каждые 500ms спавн ресурса с вероятностью 0.35 и рассылка `event.tick`.
- Расположение агентов и спавн ресурса сидируются (`seed` в `hello.ack` → `world.seed`).

## Разработка
- Сервер: `npm run dev` использует ts-node; `npm run build` собирает в `dist/`.
- UI: Vite, React 18, TypeScript; стили в `web/src/style.css`.
- Агент: ts-node.

## Полезное
- Спецификация протокола: `ATMv0.md` в корне.
- Состояние мира полностью в памяти; рестарт сервера сбрасывает мир.
