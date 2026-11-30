# Dieline Generator (JMD)

A web application for generating and previewing packaging **dielines**, built with Laravel, Inertia.js and React. It includes interactive 3D packaging previews powered by Three.js and QR code generation.

## Tech Stack

- **Backend:** Laravel (PHP), Inertia.js
- **Frontend:** React 19 + TypeScript, Vite
- **UI:** Tailwind CSS, Radix UI / shadcn components
- **3D & Extras:** Three.js, QRCode
- **Testing:** Vitest (frontend), PHPUnit (backend)

## Requirements

- PHP 8.2+ and Composer
- Node.js 18+ and npm

## Setup

```bash
# 1. Clone
git clone https://github.com/UsamaJamal/Dieline-Generator-Jmd.git
cd Dieline-Generator-Jmd

# 2. Install dependencies
composer install
npm install

# 3. Environment
cp .env.example .env
php artisan key:generate
php artisan migrate

# 4. Run (two terminals)
php artisan serve
npm run dev
```

## Useful Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start the Vite dev server |
| `npm run build` | Build frontend assets for production |
| `npm run lint` | Lint and auto-fix with ESLint |
| `npm run format` | Format code with Prettier |
| `npm run test` | Run frontend tests (Vitest) |
| `php artisan test` | Run backend tests (PHPUnit) |

## License

This project is private and intended for internal use.

## Run with Docker

The project ships with a Docker setup (PHP-FPM, Nginx, MySQL, and a Vite dev server). The MySQL container auto-imports the dump in `docker/mysql/init/` on first boot.

```bash
# 1. Build and start the containers
docker compose up -d --build

# 2. Generate the app key (first run only)
docker compose exec app php artisan key:generate
```

Then open:

| Service | URL |
| --- | --- |
| App (Nginx) | http://localhost:8080 |
| Vite dev server | http://localhost:5173 |
| MySQL | localhost:3306 (db `dieline_generator`, user `dieline` / `secret`) |

Common commands:

```bash
docker compose exec app php artisan migrate   # run migrations
docker compose logs -f app                     # view app logs
docker compose down                            # stop containers (add -v to wipe the DB)
```
