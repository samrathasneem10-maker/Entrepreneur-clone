# United States Today - Backend API Server

This is the dedicated **Backend Service** for the United States Today publication platform.

## Architecture
- **Framework**: Express.js (Node.js ES Modules)
- **Database**: MySQL 8.x / MariaDB (`entreprenuer_db` on 127.0.0.1:3306)
- **Port**: `5000` (http://localhost:5000)
- **File Uploads**: Native Multer disk storage in `backend/uploads/` synced with `frontend/public/uploads/`

---

## Backend API Endpoints

### 1. Health & Database Status
- `GET /api/health` — Verifies MySQL connection, active database name, table names, and row counts.
- `GET /api/db-status` — Detailed database status.

### 2. Admin Desk & Statistics
- `GET /api/admin/stats` — Real-time metrics for:
  - `activeReviews` (Articles awaiting review)
  - `completedReleases` (Approved & published articles)
  - `newsletterSubs` (Subscribers count)
  - `totalUsers` (Registered users count)
- `GET /api/admin/users` — User management and role access control.

### 3. Articles (Complete CRUD & Editorial Workflow)
- `GET /api/articles` — Query published, pending, draft, or trashed articles with pagination, category filter, author filter, placement filter, search keywords, and `counts=true` summary.
- `GET /api/articles/:slug` — Fetch article by slug/ID and increment views.
- `POST /api/articles` — Create new articles with slugification and placement order logic.
- `PUT /api/articles` — Update article details, approve/publish, reject, or assign homepage placement.
- `DELETE /api/articles` — Soft delete (trash) or permanently remove articles.

### 4. Categories & Authors
- `GET /api/categories` — Editorial categories and subcategories.
- `GET /api/authors` — Contributor directory.
- `GET /api/authors/:slug` — Individual author profile and authored articles.

### 5. Media & File Uploads
- `POST /api/upload` — Multi-part image upload handling with automatic static serving at `/uploads/[filename]`.

### 6. Authentication & User Profiles
- `POST /api/auth/login` — Secure bcrypt password verification.
- `GET /api/user/profile` — Fetch author/reader profile by email, slug, or ID.
- `PUT /api/user/profile` — Update user profile information.

### 7. Interactive Features
- `GET /api/comments` & `POST /api/comments` — Article reader comments.
- `POST /api/newsletter` — Newsletter subscriptions.

---

## Getting Started

1. **Install dependencies**:
   ```bash
   cd backend
   npm install
   ```

2. **Environment configuration** (`backend/.env`):
   ```env
   PORT=5000
   DB_HOST=127.0.0.1
   DB_PORT=3306
   DB_USER=root
   DB_PASSWORD=
   DB_NAME=entreprenuer_db
   CLIENT_URL=http://localhost:3000
   ```

3. **Start the backend server**:
   ```bash
   npm run dev
   ```
