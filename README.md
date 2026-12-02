# LearnSphere

LearnSphere is a personalized learning and collaborative study platform where students can assess their knowledge, identify weak areas, follow structured learning paths, and study with other students.

The platform includes personalized roadmaps, topic-based video playlists, progress analysis, and peer-to-peer study rooms with real-time communication features.

## Features

- **Personalized Learning Roadmap:** Generates learning paths based on assessment results, subtopic performance, and difficulty levels.
- **Knowledge Gap Analysis:** Identifies weak subtopics based on assessment performance and helps students focus on areas that need improvement.
- **Adaptive Video Playlists:** Organizes instructional videos from beginner to advanced levels according to students' assessment results.
- **Study Buddies and Peer Rooms:** Allows students to study together through video calls, audio, screen sharing, and group chat.
- **Gaze Attention Tracking:** Uses MediaPipe Face Mesh to track visual attention during video lessons.
- **Admin Dashboard:** Provides options to manage subjects, subtopics, assessment questions, and video content.

## Technology Stack

**Frontend**
- React 19
- Vite
- React Router v7
- Lucide Icons
- Simple-Peer
- Socket.IO Client
- MediaPipe Face Mesh

**Backend**
- Node.js
- Express.js
- Sequelize ORM
- Socket.IO
- Groq API
- JWT Authentication

**Database**
- PostgreSQL

## Getting Started

### Prerequisites

Make sure the following software is installed:

- Node.js (v18 or higher)
- PostgreSQL (v14 or higher)
- Git

### Installation

**1. Clone the repository**

```bash
git clone https://github.com/<your-username>/LearnSphere.git
cd LearnSphere
```

**2. Set up environment variables**

Navigate to the server directory:

```bash
cd server
cp .env.example .env
```

Open `server/.env` and configure the following variables:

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

Replace the placeholder values with your local configuration.

**3. Create the database**

Make sure PostgreSQL is running, then create a database named `learnsphere`:

```sql
CREATE DATABASE learnsphere;
```

**4. Install dependencies and set up the database**

Install the backend dependencies:

```bash
cd server
npm install
```

Run the following commands to create the database tables and insert the initial data:

```bash
npm run sync-db
npm run db:seed
```

Now install the frontend dependencies:

```bash
cd ../client
npm install
```

**5. Run the application**

Open two terminal windows.

In the first terminal, start the backend:

```bash
cd server
npm run dev
```

In the second terminal, start the frontend:

```bash
cd client
npm run dev
```

### Application URLs

- **Frontend:** http://localhost:3000
- **Backend API:** http://localhost:5000

## Demo Credentials

After running the database seeder, use the following credentials to access the application.

**Student Account**

| Field | Value |
|---|---|
| Email | `student@learnsphere.dev` |
| Password | `Student@123` |

**Administrator Account**

| Field | Value |
|---|---|
| Email | `admin@learnsphere.com` |
| Password | `Admin@123` |

These accounts are provided for local development and testing.

## Author

Ifat Jahan Lubna  
SPL-2, 5th Semester, Software Engineering
