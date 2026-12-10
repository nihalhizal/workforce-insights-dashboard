# Workforce Insights Dashboard

Privacy-aware, accessible workforce analytics for **Kestrel Works**, a fictional company. All people and numbers are synthetic, generated from a fixed seed.

> Work in progress — the full README (features, architecture decisions, screenshots, benchmarks and live demo link) arrives as the app is built.

## Getting started

Requires Node.js 24 (see `.nvmrc`).

```bash
nvm use
npm ci
npm run dev        # API on :8789, web app on http://localhost:5175
```

## Scripts

| Command         | What it does                                        |
| --------------- | --------------------------------------------------- |
| `npm run dev`   | API and Vite dev server together                    |
| `npm run check` | Typecheck, lint, format check, unit tests and build |
| `npm test`      | Unit and component tests (Vitest)                   |
| `npm run build` | Production build into `dist/`                       |
| `npm start`     | Serves the built app and the API on :4175           |

## License

[MIT](LICENSE)
