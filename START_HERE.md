# ✅ START HERE - New Proper API Setup

## You need to do 3 simple things:

### 1️⃣ Get Your Service Role Key (2 minutes)

Open this link: **https://supabase.com/dashboard/project/lghfgbosvskhyskijhwe/settings/api**

Look for "**service_role**" key → Copy it

### 2️⃣ Add the Key to .env File

Open: `/api/.env`

Replace `YOUR_SERVICE_ROLE_KEY_HERE` with the key you just copied

### 3️⃣ Start Both Servers

**Terminal 1 - Start API:**
```bash
cd "/Users/mawais/Documents/Client Work/rubys-kitchen-admin"
npm run api
```

**Terminal 2 - Start Frontend:**
```bash
cd "/Users/mawais/Documents/Client Work/rubys-kitchen-admin"
npm run dev
```

---

## ✅ Done! Now Test:

1. Open http://localhost:5173
2. Go to Employees
3. Click "Add Employee"
4. Fill in the form
5. It should work perfectly! 🎉

---

## 🐛 If it doesn't work:

**Check API is running:**
- Open: http://localhost:3001/api/health
- Should say: `{"status":"ok"}`

**Check service role key:**
- Make sure you copied the **service_role** key, not anon key
- Make sure there's no extra spaces

**Still stuck?**
- Check the API terminal for error messages
- Check browser console for errors
- Let me know the exact error!

---

## 📖 Full Documentation

See `SETUP_NEW_API.md` for complete details and troubleshooting.








