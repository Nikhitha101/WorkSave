# WorkSave (SNH WD-01: StateSync Web)

**Tagline:** *Never lose your work. Resume exactly where you left off.*

WorkSave is a cross-device state recovery web application built for **SNH WD-01**. It automatically captures a user's document content, workflow stage, cursor position, and scroll position, persists changes locally during network interruptions (`LocalStorage` + `IndexedDB`), and synchronizes across devices via **Firebase Authentication** and **Cloud Firestore**.

## Features Implemented
- **User Login & Registration** (`Firebase Authentication` + Local-First Demo fallback)
- **Workspace Dashboard** with instant "Resume Where You Left Off" banner
- **Auto-Saving Document Editor** capturing text, workflow stage, cursor position, and scroll position
- **Offline Support & Sync Queue** (`IndexedDB` + `LocalStorage`) that automatically flushes when internet returns
- **Cross-Device Conflict Detection & Resolution** (Keep Local, Keep Cloud, or Merge Both)
- **Activity & Version History** with one-click snapshot restoration

## Tech Stack
- React.js 18 + Vite
- CSS3
- Firebase Authentication & Cloud Firestore
- IndexedDB & LocalStorage
- Lucide React Icons

## Getting Started

1. **Install dependencies**
   ```bash
   npm install
   ```

2. **Configure Firebase (for Cross-Device Cloud Sync)**
   - Create a project at [Firebase Console](https://console.firebase.google.com/)
   - Enable **Authentication** (Email/Password) and **Cloud Firestore**
   - Copy `.env.example` to `.env` and paste your Firebase Web App config keys
   - *(Optional: You can run `npm run dev` immediately without `.env` to test in Local-First Demo Mode)*

3. **Run locally**
   ```bash
   npm run dev
   ```

4. **Build for production / Deploy to Vercel**
   - Push this repository to GitHub (`.env` is gitignored)
   - Import the repo in [Vercel](https://vercel.com), add your `VITE_FIREBASE_*` environment variables, and deploy.
