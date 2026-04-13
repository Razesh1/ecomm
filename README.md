# Ecommerce Project

Full-stack ecommerce application with a React frontend and an Express/MySQL backend. The app includes JWT authentication, Google OAuth login, product and category management, cart flow, order management, admin pages, email verification, and eSewa payment support.

## Tech Stack

- Frontend: React, React Router, Context API
- Backend: Express, MySQL, JWT, Passport Google OAuth
- Payments: eSewa
- Email: Nodemailer

## Project Structure

```text
my-app/
|-- src/                  # React frontend
|-- public/               # Static frontend assets
|-- backend/
|   |-- src/              # Express API source
|   |-- sql/              # SQL schema/update scripts
|   |-- .env.example      # Backend environment template
|-- .env.example          # Frontend environment template
```

## Local Setup

### 1. Install dependencies

```bash
npm install
cd backend
npm install
```

### 2. Create environment files

Frontend:

Copy `.env.example` to `.env`.

Backend:

Inside `backend/`, copy `.env.example` to `.env`.

The backend loader also supports `backend/src/.env`, but `backend/.env` is the preferred location going forward.

### 3. Configure the database

Create your MySQL database, then run the SQL files inside `backend/sql/` that match the features you want enabled.

### 4. Start the app

Frontend:

```bash
npm start
```

Backend:

```bash
cd backend
npm start
```

Default local URLs:

- Frontend: `http://localhost:3000`
- Backend: `http://localhost:5000`

## Environment Variables

Frontend `.env`:

- `REACT_APP_API_URL`

Backend `.env`:

- `PORT`
- `FRONTEND_URL`
- `BACKEND_URL`
- `CORS_ORIGINS`
- `DB_HOST`
- `DB_USER`
- `DB_PASSWORD`
- `DB_NAME`
- `JWT_SECRET`
- `JWT_REFRESH_SECRET`
- `SESSION_SECRET`
- `GOOGLE_SESSION_SECRET`
- `GOOGLE_CLIENT_ID`
- `GOOGLE_CLIENT_SECRET`
- `GOOGLE_CALLBACK_URL`
- `SMTP_HOST`
- `SMTP_PORT`
- `SMTP_USER`
- `SMTP_PASS`
- `SUPER_ADMIN_NAME`
- `SUPER_ADMIN_EMAIL`
- `SUPER_ADMIN_PASSWORD`
- `UPLOAD_MAX_FILE_SIZE_BYTES`
- `API_RATE_LIMIT_MAX`
- `ESEWA_SCD`
- `ESEWA_SECRET_KEY`
- `ESEWA_BASE_URL`
- `ESEWA_FORM_URL`
- `ESEWA_STATUS_URL`

## GitHub Push Checklist

This repo is already configured to ignore `node_modules`, build output, uploads, and local `.env` files so secrets and generated files do not get pushed.

Use these commands from the `my-app` folder after creating an empty GitHub repository:

```bash
git branch -M main
git add .
git commit -m "Add full-stack ecommerce application"
git remote add origin https://github.com/<your-username>/<your-repo>.git
git push -u origin main
```

If you already added a remote before, use `git remote set-url origin <repo-url>` instead of `git remote add origin`.
