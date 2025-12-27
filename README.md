# Ruby's Kitchen - Admin Dashboard

Admin web portal for managing employees, viewing analytics, and controlling the Ruby's Kitchen system.

## Setup

### 1. Install Dependencies

```bash
cd rubys-kitchen-admin
npm install
```

### 2. Environment Variables

Create a `.env` file in the root:

```env
VITE_SUPABASE_URL=https://lghfgbosvskhyskijhwe.supabase.co
VITE_SUPABASE_ANON_KEY=your_anon_key_here
```

### 3. Development

```bash
npm run dev
```

The app will be available at `http://localhost:5173`

### 4. Build for Production

```bash
npm run build
```

### 5. Deploy to Vercel

1. Push code to GitHub
2. Import project in Vercel
3. Add environment variables
4. Deploy!

## Features

- **Employee Management**: Create, edit, deactivate employees
- **Analytics Dashboard**: View employee performance metrics
- **Role-Based Access**: Admin-only access
- **Phone-Based Employee IDs**: Create employees with phone numbers as IDs

## Admin Login

Use your admin email and password to log in. Only users with `admin` role can access this portal.

## Tech Stack

- React 18
- TypeScript
- Vite
- Tailwind CSS
- Supabase
- React Router
- TanStack Table
- Recharts









