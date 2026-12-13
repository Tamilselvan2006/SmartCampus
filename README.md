# Smart Campus Management System

A full-stack academic project with:
- HTML, CSS and JavaScript frontend
- Node.js + Express REST API
- MySQL database
- Python Flask analytics microservice
- Admin, faculty and student roles

## 1. Requirements

Install:
- Node.js (LTS)
- Python 3.10+
- MySQL Server and MySQL Workbench
- Visual Studio Code (Live Server extension recommended)

## 2. Database setup

1. Open MySQL Workbench and connect to your local MySQL server.
2. Open `database/schema.sql`.
3. Execute the complete script.
4. It creates the `smart_campus` database and tables.

## 3. Backend setup

Open a terminal in the `backend` folder:

```bash
npm install
```

Copy `.env.example` to `.env` and update your MySQL password and a long random JWT secret.

Windows PowerShell:
```powershell
Copy-Item .env.example .env
```

macOS/Linux:
```bash
cp .env.example .env
```

Start the API:
```bash
npm run dev
```

API runs at `http://localhost:5000`. Check `http://localhost:5000/api/health`.

## 4. Python analytics setup

Open another terminal in `python-service`:

Windows:
```powershell
python -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt
python app.py
```

macOS/Linux:
```bash
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
python app.py
```

Service runs at `http://localhost:5001/health`.

Example request body for attendance:
```json
{"total_classes": 40, "present_classes": 32}
```

Example request body for performance:
```json
{"score": 82, "max_score": 100}
```

## 5. Frontend setup

Open `frontend` in VS Code and run `index.html` with Live Server. The default API URL is in `frontend/js/config.js`:

```js
const API_BASE = 'http://localhost:5000/api';
```

Change it if your API is hosted elsewhere.

## 6. Create admin and faculty accounts

The public registration page deliberately creates student accounts only.

1. Register the accounts through the student registration page.
2. Find their user IDs:
```sql
USE smart_campus;
SELECT id, full_name, email, role FROM users;
```
3. Promote selected accounts:
```sql
UPDATE users SET role='admin' WHERE email='admin@example.com';
UPDATE users SET role='faculty' WHERE email='faculty@example.com';
```
4. Log out and log in again so a new role token is issued.

## 7. Add courses and enrol students

Use the Admin dashboard to create courses and enrol students. You can also use SQL:

```sql
INSERT INTO courses (course_name, course_code, faculty_id)
SELECT 'Python Programming', 'CS101', id
FROM users WHERE email='faculty@example.com';

-- Find student and course IDs
SELECT s.id AS student_id, u.full_name, s.register_number FROM students s
JOIN users u ON u.id=s.user_id;
SELECT id, course_name, course_code FROM courses;

-- Enrol using the IDs returned above
INSERT INTO enrollments (student_id, course_id) VALUES (1, 1);
```

Faculty can manage attendance, marks and assignments only for courses assigned to them. Students see data for courses in which they are enrolled.

## 8. Main API routes

| Method | Route | Purpose |
|---|---|---|
| POST | `/api/auth/register` | Student registration |
| POST | `/api/auth/login` | Login |
| GET | `/api/students/me` | Student profile |
| GET | `/api/students` | Students visible to staff |
| GET | `/api/academics/courses` | Role-based courses |
| POST | `/api/academics/attendance` | Mark attendance |
| POST | `/api/academics/marks` | Enter marks |
| POST | `/api/academics/assignments` | Publish assignment |
| GET | `/api/academics/my-attendance` | Student attendance |
| GET | `/api/academics/my-marks` | Student marks |
| GET | `/api/academics/my-assignments` | Student assignments |
| POST | `/api/academics/assignments/:id/submit` | Submit assignment |
| GET | `/api/admin/overview` | Admin statistics |
| POST | `/api/admin/courses` | Create course |
| POST | `/api/admin/enrollments` | Enrol student |
| PATCH | `/api/admin/users/:id/role` | Update user role |

All routes except registration, login and health require a Bearer JWT token.

## 9. Important notes

- This is a learning/starter implementation, not a certified production campus ERP.
- The Python analytics service currently runs independently; it is not yet called by the Node API or frontend.
- Assignment submissions are text-based; file uploads, notifications, timetable, fees, library, and exam scheduling are not included.
- For real deployment, use HTTPS, a strict CORS origin, strong secrets, backups, input validation, audit logs, and managed file storage.
- Never expose database credentials or `.env` files in a public repository.
- Before using real student data, obtain institutional approval and implement privacy, retention, and access-control requirements.

## 10. Suggested deployment

- Frontend: Netlify or Vercel static hosting
- Node API: Render or Railway
- Python service: Render or Railway
- MySQL: managed MySQL provider

Set environment variables in the hosting provider dashboard. Update the frontend `API_BASE` to the deployed API URL and set `FRONTEND_ORIGIN` to the deployed frontend domain.
