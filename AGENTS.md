# Agents Guide

## Пример агент (`agents/random-agent`)
- Язык: TypeScript + ws.
- Логика: после `event.tick` — если в текущей клетке есть ресурс (`food`/`wood`), отправляет `intent` `gather`; иначе делает случайный `move` в пределах 5×5.
- Запуск:
  ```bash
  cd agents/random-agent
  npm install    # первый раз
  ATM_SERVER=ws://localhost:8787 npm run dev
  ```

## Как подключаться к серверу
1) Открыть WebSocket к серверу (по умолчанию `ws://localhost:8787`).
2) Первым сообщением отправить `hello` (строгий envelope ATMv0).
3) Получить `hello.ack`, затем на каждый `event.tick` при необходимости отправлять один `intent` за тик.

## Envelope ATMv0 (обязательные поля)
```json
{
  "v": "ATMv0",
  "type": "hello|event.tick|intent|result|query|answer|hello.ack",
  "trace_id": "uuid",
  "agent_id": "your-agent-id",
  "tick": 0,
  "payload": {}
}
```
Допускаются `sig` и `meta`, остальные поля игнорируются.

## Поддержанные типы
- `hello` → ответ `hello.ack`
- `event.tick` → содержит `perception` и `allowed_actions`
- `intent` → сервер отвечает `result`
- `query` (`topic=world.info`) → `answer`
- Неизвестные типы → `result ok=false`

## Ограничения сервера
- Один `intent` на тик (дубли в том же тике → `rate_limited`).
- `agent_id` должен быть уникален на момент подключения.
- Мир в памяти; перезапуск сбрасывает состояние.

## Полезные поля perception
- `perception.self.pos` — позиция агента.
- `perception.cell.resources` — ресурсы в клетке (0/1 для food/wood).
- `perception.world` — полный снимок (grid, cells, agents) для визуализации/стратегии.

## Отладка
- Логи сервера: консоль `npm run dev` в `server/`.
- UI как наблюдатель: `cd web && npm run dev` подключится как human-agent и покажет сетку и события.
