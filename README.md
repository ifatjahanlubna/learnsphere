# LearnSphere 🎓

**LearnSphere** is an AI-powered personalized learning and collaborative study platform. It features adaptive learning path generation, automated knowledge gap diagnosis, live peer-to-peer study rooms (with WebRTC video calling & group chat), and real-time gaze attention tracking using MediaPipe.

---

## ✨ Features

- **🎯 Personalized Roadmap Generation:** Dynamic sorting and scoping of course playlists based on diagnostic subtopic assessments and difficulty levels.
- **📊 Knowledge Gap Diagnosis:** Identifies weak subtopics and creates targeted practice playlists to address learning deficits.
- **🎥 Adaptive Video Playlists:** Auto-orders instructional content from beginner to advanced based on assessment results.
- **👥 Study Buddies & Peer Rooms:** Real-time collaborative study rooms with video, audio, screen share, and instant chat via WebRTC and Socket.IO.
- **👀 Real-Time Gaze Attention Tracking:** Tracks student engagement during video lessons using computer vision (MediaPipe).
- **🛡️ Admin & Curriculum Management:** Comprehensive dashboard for admins to manage subjects, subtopics, assessment questions, and video contents.

---

## 🛠️ Tech Stack

- **Frontend:** React 19, Vite, React Router v7, Lucide Icons, Simple-Peer, Socket.IO Client, MediaPipe Face Mesh
- **Backend:** Node.js, Express, Sequelize ORM, PostgreSQL, Socket.IO, Groq API (AI gap analysis & recommendations), JWT Authentication
- **Database:** PostgreSQL (with automated schema sync and curriculum seeders)

---

## 🚀 Getting Started

### Prerequisites
- **Node.js** (v18 or higher)
- **PostgreSQL** (v14 or higher)

### Setup Steps

1. **Clone the repository**
   ```bash
   git clone https://github.com/<your-username>/LearnSphere.git
   cd LearnSphere
   ```

2. **Configure environment variables**
   - Copy the example file and fill in your own values:
     ```bash
     cd server
     cp .env.example .env
     ```
   - Edit `server/.env`:
     ```env
     PORT=5000
     DB_HOST=localhost
     DB_PORT=5432
     DB_NAME=learnsphere
     DB_USER=postgres
     DB_PASSWORD=your_postgres_password
     JWT_SECRET=your_jwt_secret
     YOUTUBE_API_KEY=your_youtube_api_key
     ```

3. **Prepare the database**
   - Ensure your local PostgreSQL service is running.
   - Create the database:
     ```sql
     CREATE DATABASE learnsphere;
     ```

4. **Install dependencies, build the schema, and seed starter data**
   - **Backend:**
     ```bash
     cd server
     npm install
     npm run sync-db   # creates all tables from the current models
     npm run db:seed   # adds an admin user, a student user, and sample content
     ```
   - **Frontend:**
     ```bash
     cd ../client
     npm install
     ```

5. **Run the development servers**
   - **Backend:**
     ```bash
     cd server
     npm run dev
     ```
   - **Frontend:**
     ```bash
     cd client
     npm run dev
     ```

### Access the Application
- **Frontend App:** [http://localhost:3000](http://localhost:3000)
- **Backend API:** [http://localhost:5000](http://localhost:5000)

---

## 🔑 Seeding / Testing Credentials

Once the database is synced and seeded, log in using these preset credentials:

### 🎓 Student Account
- **Email:** `student@learnsphere.dev`
- **Password:** `Student@123`

### 🛠️ Administrator Account
- **Email:** `admin@learnsphere.com`
- **Password:** `Admin@123`