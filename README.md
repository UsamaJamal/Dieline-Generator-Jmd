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
