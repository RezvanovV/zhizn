# Жизнь

Личное приложение: сохранённые Reels, Shorts и видео YouTube → карточки знаний (рецепты, упражнения, правила, идеи) → дела на день.

- Цели, стек и правила: [CLAUDE.md](CLAUDE.md)
- Этапы: [docs/ROADMAP.md](docs/ROADMAP.md)
- Архитектура и данные: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)
- Макет экранов: [docs/design/Жизнь-экраны.html](docs/design/Жизнь-экраны.html)

## Запуск
- [Веб-приложение](https://rezvanovv.github.io/zhizn/#/inbox) → «Входящие» → вставить ссылку YouTube.
- `python worker/youtube.py` на домашнем ПК забирает ожидающие ссылки и сохраняет расшифровку и черновики карточек.
- `python worker/youtube.py --test-url "https://www.youtube.com/watch?v=…"` проверяет обработку без записи в базу.

Обработчик берёт настройки из `D:\GigaAM\config\zhizn-worker.json` (`GIGAAM_ROOT` меняет корневую папку). Нужны yt-dlp, FFmpeg, Node.js, GigaAM-v4 ONNX и локальная Qwen через llama.cpp. Перед первым запуском открой окно входа командой `python worker/youtube.py --sign-in` и войди под своей учётной записью «Жизни». Windows шифрует сохранённую сессию для текущего пользователя. В Supabase остаются исходная ссылка, метаданные, расшифровка с таймкодами и карточки. Временное аудио удаляется после обработки.

## Секреты
Скопировать `.env.example` в `.env` и заполнить. `.env` в git не попадает.
