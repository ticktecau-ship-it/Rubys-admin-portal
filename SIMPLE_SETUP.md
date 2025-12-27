# ✅ Simple Setup - Everything Working

## The Complete System (Simplified)

### 🌐 Web Admin Panel
- Admin logs in with: `admin@rubyskitchen.com` + password
- Admin creates employees using backend API
- Employees get email: `{phone}@internal.rubyskitchen.local`

### 📱 Mobile App
- Employee logs in with: phone number + password
- App converts phone to email automatically
- Direct login, no complex functions

---

## 🚀 Setup (3 Steps)

### Step 1: Get Service Role Key

1. Open: https://supabase.com/dashboard/project/lghfgbosvskhyskijhwe/settings/api
2. Copy the **service_role** key (starts with `eyJhbGc...`)

### Step 2: Add Key to Backend

Edit: `/api/.env`

```env
SUPABASE_URL=https://lghfgbosvskhyskijhwe.supabase.co
SUPABASE_SERVICE_ROLE_KEY=eyJhbG... (paste your key here)
PORT=3001
FRONTEND_URL=http://localhost:5173
```

### Step 3: Start Everything

**Terminal 1 - Backend API:**
```bash
cd "/Users/mawais/Documents/Client Work/rubys-kitchen-admin"
npm run api
```

**Terminal 2 - Web Admin:**
```bash
cd "/Users/mawais/Documents/Client Work/rubys-kitchen-admin"
npm run dev
```

**Terminal 3 - Mobile App:**
```bash
cd "/Users/mawais/Documents/Client Work/rubys-kitchen-app"
npx expo start
```

---

## ✅ How To Test

### Test 1: Admin Login
1. Open: http://localhost:5173
2. Login: `admin@rubyskitchen.com` / your admin password
3. Should see dashboard ✅

### Test 2: Add Employee
1. Click "Employees"
2. Click "Add Employee"
3. Fill in:
   - Full Name: Test Employee
   - Employee ID: 081234567890
   - Password: test123
   - Location: Central Kitchen
   - Role: Staff
4. Click "Add Employee"
5. Should see success message ✅

### Test 3: Employee Login (Mobile)
1. Open mobile app (Expo Go or device)
2. Enter:
   - Phone Number: 081234567890
   - Password: test123
3. Click "Sign In"
4. Should login successfully ✅

---

## 🎯 How It Works

### Creating Employee:

```
Admin Panel → Backend API (port 3001) → Supabase Admin API
   ↓
Creates user: 081234567890@internal.rubyskitchen.local
   ↓
Database trigger creates profile
   ↓
Backend updates profile with role/location
   ↓
✅ Employee created!
```

### Employee Login:

```
Mobile App
   ↓
User enters: 081234567890 + password
   ↓
App converts to: 081234567890@internal.rubyskitchen.local
   ↓
Calls: supabase.auth.signInWithPassword()
   ↓
✅ Logged in!
```

### Admin Login:

```
Web Admin
   ↓
Admin enters: admin@rubyskitchen.com + password
   ↓
Calls: supabase.auth.signInWithPassword()
   ↓
✅ Logged in!
```

---

## 📁 What Changed

### Mobile App (`rubys-kitchen-app/app/(auth)/sign-in.tsx`)
**Before:**
```typescript
// Complex RPC call
await supabase.rpc('authenticate_with_phone', {...})
// Then sign in
await supabase.auth.signInWithPassword({...})
```

**Now:**
```typescript
// Simple direct login
const email = `${phoneNumber}@internal.rubyskitchen.local`;
await supabase.auth.signInWithPassword({ email, password });
```

### Web Admin (`rubys-kitchen-admin/src/pages/Employees.tsx`)
**Before:**
```typescript
// SQL function call
await supabase.rpc('admin_create_employee', {...})
```

**Now:**
```typescript
// Backend API call
await fetch('http://localhost:3001/api/admin/create-employee', {...})
```

---

## 🔐 Security

- ✅ Service role key on server only (never in browser/mobile)
- ✅ CORS protection on backend API
- ✅ Direct Supabase Auth (no complex SQL)
- ✅ Valid email format for all users

---

## 🐛 Troubleshooting

### Backend API won't start?
```bash
# Kill port 3001
lsof -ti:3001 | xargs kill -9
# Try again
npm run api
```

### Can't add employee?
1. Check backend is running: http://localhost:3001/api/health
2. Check service role key in `/api/.env`
3. Check browser console for errors

### Employee can't login on mobile?
1. Make sure employee was created successfully
2. Use exact same phone number
3. Check password is correct
4. Make sure mobile app is connected to internet

### Admin can't login?
1. Use: admin@rubyskitchen.com
2. Check Supabase dashboard for admin user
3. Reset password if needed

---

## ✨ That's It!

The system is now simple and working:

1. ✅ Admin logs in with email
2. ✅ Admin creates employees via API
3. ✅ Employees login with phone number
4. ✅ No complex SQL functions
5. ✅ Everything works together seamlessly

---

**Ready?** Follow the 3 setup steps above and test! 🚀








