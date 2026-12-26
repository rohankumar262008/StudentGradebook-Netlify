# 🎓 KSIT Student Gradebook

An online academic grade management system designed for KSIT students to manage semester marks, calculate SGPA and CGPA, and view academic performance.

## 🌐 Live Website

**[Open KSIT Student Gradebook](https://ksit-student-gradebook-rohan.netlify.app)**

## ✨ Features

- Student registration and login
- Secure authentication using JWT
- Semester management
- Subject management
- Internal and external marks entry
- Automatic grade calculation
- SGPA calculation
- Cumulative CGPA calculation
- Academic performance dashboard
- Printable results and marksheets

## 🛠️ Technologies Used

| Technology | Purpose |
|---|---|
| React | Frontend |
| TypeScript | Application logic and type safety |
| Vite | Development and production builds |
| Node.js | Backend runtime |
| Netlify Functions | Serverless backend APIs |
| Supabase | PostgreSQL database |
| JWT | Authentication |
| bcryptjs | Password hashing |
| decimal.js | Accurate grade calculations |

## 📂 Project Structure

```text
StudentGradebook-Netlify/
│
├── netlify/
│   └── functions/
│       ├── auth-register.ts
│       ├── auth-login.ts
│       ├── auth-logout.ts
│       ├── auth-me.ts
│       └── ...
│
├── src/
│   └── shared/
│       ├── types.ts
│       └── gradeCalculationService.ts
│
├── supabase/
│   └── migrations/
│
├── public/
├── index.html
├── netlify.toml
├── package.json
├── .env.example
└── README.md
```

## 🚀 Run Locally

### Prerequisites

- Node.js
- npm
- Supabase project

### 1. Clone the repository

```bash
git clone https://github.com/rohankumar262008/StudentGradebook-Netlify.git
```

### 2. Navigate to the project

```bash
cd StudentGradebook-Netlify
```

### 3. Install dependencies

```bash
npm install
```

### 4. Configure environment variables

Create a `.env` file in the project root using `.env.example` as a reference.

Configure these variables:

```env
SUPABASE_URL=your_supabase_project_url
SUPABASE_SERVICE_ROLE_KEY=your_supabase_service_role_key
JWT_SECRET=your_long_random_secret
APP_ORIGIN=http://localhost:8888
```

**Security:** Never upload `.env` or expose your Supabase service-role key or JWT secret in frontend code or GitHub.

### 5. Start the development server

```bash
npx netlify dev
```

Open:

```text
http://localhost:8888
```

### 6. Build for production

```bash
npm run build
```

## 🗄️ Database

The project uses Supabase PostgreSQL.

Database migration files are available in:

```text
supabase/migrations/
```

Apply the migrations to configure the required database tables and security policies when setting up a new database.

## ☁️ Deployment

The application is deployed using Netlify and connected to GitHub.

- **GitHub:** https://github.com/rohankumar262008/StudentGradebook-Netlify
- **Live Application:** https://ksit-student-gradebook-rohan.netlify.app

Pushing changes to the connected `main` branch triggers automatic Netlify deployment.

## 🔐 Security

- Password hashing with bcryptjs
- JWT-based authentication
- HttpOnly authentication cookies
- Environment-based secret management
- Supabase Row Level Security (RLS)

## 👨‍💻 Project Information

**Project:** KSIT Student Gradebook  
**Category:** Web Application / Academic Management  
**Institution:** KSIT, Bengaluru  
**Academic Regulations:** KSIT Autonomous UG Academic Regulations (2025–26)

---

⭐ If you find this project useful, feel free to explore the repository and try the live application.