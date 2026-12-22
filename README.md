# Sahitya Bhavan

A modern, light-blue glassmorphism MERN platform for **Sahitya Bhavan**, a personalised coaching and tutoring institute for students from **Class 1 to Class 10**.

---

## Tech Stack

- **Frontend (`/client`):** React 18 (Vite), React Router, Tailwind CSS, Framer Motion, React Hook Form, Zod, Axios, `react-hot-toast`, `lucide-react`
- **Backend (`/server`):** Node.js, Express.js (MVC architecture), Mongoose, JWT in `httpOnly` cookies, `bcryptjs`, Nodemailer, Zod validation
- **Security:** `helmet`, strict `cors` origin whitelist, `express-rate-limit` (strict on OTP & login routes), `express-mongo-sanitize`, centralized error handler, role-based auth (`protectStudent`, `protectTeacher`)
- **Database:** MongoDB

---

## Monorepo Layout

```text
Sahitya Bhaban/
├── client/                  # React + Vite frontend
│   ├── public/
│   │   ├── favicon.svg
│   │   └── teacher.jpg      # Replace with real teacher portrait
│   ├── src/
│   │   ├── components/
│   │   │   ├── auth/        # AuthModal & ProtectedRoute
│   │   │   └── ui/          # Reusable glassmorphism design system
│   │   ├── config/
│   │   │   └── teacherProfile.js  # Single-file editable teacher & landing copy
│   │   ├── context/
│   │   │   └── AuthContext.jsx
│   │   ├── pages/           # LandingPage, StudentSignupPage, StudentPortal, TeacherDashboard, NotFoundPage
│   │   ├── services/
│   │   │   └── api.js
│   │   └── utils/
│   ├── .env.example
│   └── package.json
├── server/                  # Express + Mongoose REST API
│   ├── src/
│   │   ├── config/          # env.js, db.js
│   │   ├── controllers/     # authController.js, teacherController.js
│   │   ├── middleware/      # auth.js, validate.js, rateLimiters.js, errorHandler.js
│   │   ├── models/          # Student.js, Teacher.js, Otp.js
│   │   ├── routes/          # authRoutes.js, teacherRoutes.js
│   │   ├── services/        # emailService.js (HTML OTP & status templates)
│   │   ├── utils/           # AppError, asyncHandler, apiResponse, seedTeacher
│   │   ├── validators/      # Zod request schemas
│   │   ├── app.js
│   │   └── server.js
│   ├── .env.example
│   └── package.json
└── README.md
```

---

## Prerequisites

- **Node.js** v18+ (tested on v24.14.1)
- **npm** v9+
- **MongoDB** running locally (`mongodb://127.0.0.1:27017`) or a MongoDB Atlas connection URI

---

## Setup Instructions

### 1. Configure Backend Environment

```bash
cd server
cp .env.example .env
```

Edit `server/.env`:
- Set `MONGO_URI` (e.g. `mongodb://127.0.0.1:27017/sahitya_bhavan`)
- Set a strong random `JWT_SECRET`
- Configure SMTP credentials (`SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `EMAIL_FROM`)
- Optionally customize `TEACHER_DEFAULT_USERNAME` and `TEACHER_DEFAULT_PASSWORD` (default: `teacher` / `teacher`, seeded automatically on first server start)

### 2. Configure Frontend Environment

```bash
cd client
cp .env.example .env
```

Verify `client/.env`:
```env
VITE_API_URL=http://localhost:5000/api
```

### 3. Install Dependencies

```bash
cd server && npm install
cd ../client && npm install
```

### 4. Run in Development

Start the backend API (in terminal 1):
```bash
cd server
npm run dev
```

Start the frontend Vite dev server (in terminal 2):
```bash
cd client
npm run dev
```

Open **http://localhost:5173** in your browser.

---

## How to Create a Gmail App Password for SMTP

Google no longer permits regular Gmail account passwords for third-party SMTP clients. To send real OTP and admission notification emails through Gmail:

1. Sign in to your Google Account at **https://myaccount.google.com/**.
2. Go to **Security** -> enable **2-Step Verification** (required before App Passwords become available).
3. After enabling 2-Step Verification, visit **https://myaccount.google.com/apppasswords** (or search **"App passwords"** inside Google Account search).
4. Enter an app name such as **Sahitya Bhavan** and click **Create**.
5. Google will display a **16-character password** (e.g., `abcd efgh ijkl mnop`). Copy it without spaces.
6. Update `server/.env`:
   ```env
   SMTP_HOST=smtp.gmail.com
   SMTP_PORT=587
   SMTP_USER=your_gmail_address@gmail.com
   SMTP_PASS=abcdefghijklmnop
   EMAIL_FROM="Sahitya Bhavan <your_gmail_address@gmail.com>"
   ```

> **Development Note:** When `SMTP_USER` / `SMTP_PASS` are left blank in `NODE_ENV=development`, the server uses Nodemailer's JSON transport fallback and prints the generated OTP in the backend console so you can still test the full registration and password-reset flows locally.

---

## Customizing Teacher Content & Photo

- Edit all landing-page copy, subjects, qualifications, testimonials, and contact info in:
  `client/src/config/teacherProfile.js`
- Replace the placeholder teacher portrait image at:
  `client/public/teacher.jpg`

---

## Default Teacher Login

- **Username:** `teacher` (from `TEACHER_DEFAULT_USERNAME`)
- **Password:** `teacher` (from `TEACHER_DEFAULT_PASSWORD`)

> A security banner appears in the Teacher Dashboard until you change the default password via **Settings -> Change Password**.

---

## Available Scripts

| Location | Command | Purpose |
| --- | --- | --- |
| `server/` | `npm run dev` | Start API with watch reload |
| `server/` | `npm start` | Start API in production |
| `server/` | `npm run lint` | Run ESLint on server source |
| `client/` | `npm run dev` | Start Vite frontend dev server |
| `client/` | `npm run build` | Build production bundle (`client/dist`) |
| `client/` | `npm run lint` | Run ESLint on React source |

---

## Cloudinary Media Storage Setup

All uploaded files (student profile photos, doubt images & audio notes, study notes/PDFs, homework attachments, notice attachments) flow through `server/src/services/storageService.js`.

### 1. Create a Cloudinary Account (Free Tier)
1. Sign up at **https://cloudinary.com/** (free tier includes generous storage, bandwidth, and automatic `f_auto,q_auto` optimization).
2. Open your **Dashboard** and copy:
   - `Cloud Name`
   - `API Key`
   - `API Secret`
3. Add them to `server/.env`:
   ```env
   CLOUDINARY_CLOUD_NAME=your_cloud_name
   CLOUDINARY_API_KEY=your_api_key
   CLOUDINARY_API_SECRET=your_api_secret
   CLOUDINARY_FOLDER=sahitya-bhavan
   ```
   > **Security:** Never put `CLOUDINARY_API_SECRET` in `client/.env` or expose it in frontend code.

### 2. Enable PDF Delivery (Important)
On newer Cloudinary free accounts, PDF delivery may be restricted by default:
1. Go to **Settings -> Security** in your Cloudinary Dashboard.
2. Under **PDF and ZIP files delivery**, check **"Allow delivery of PDF and ZIP files"** and save.

### 3. Folder Structure
- `{FOLDER}/students/profile` — 512×512 face-cropped avatars (unlinked signup photos older than 24h are cleaned up daily by `node-cron`).
- `{FOLDER}/doubts/images` — max 1600px optimized images
- `{FOLDER}/doubts/audio` — voice recordings (`resource_type: 'video'`)
- `{FOLDER}/notes`, `{FOLDER}/homework`, `{FOLDER}/notices`, `{FOLDER}/misc`

### 4. Swapping the Storage Provider
If `CLOUDINARY_*` variables are missing, the server logs a warning and automatically falls back to local disk storage (`/server/uploads`). To swap to AWS S3 or another provider, implement `{ upload(file, category), delete(publicId, resourceType) }` in `server/src/services/storageService.js` and assign it as `activeProvider`.
