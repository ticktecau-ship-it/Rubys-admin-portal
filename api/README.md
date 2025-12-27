# Ruby's Kitchen Admin API

Backend API server for the admin panel. Uses Supabase Admin API with service role key.

## Setup

1. Install dependencies:
```bash
cd api
npm install
```

2. Create `.env` file:
```env
SUPABASE_URL=your-supabase-url
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key
PORT=3001
FRONTEND_URL=http://localhost:5173
```

**IMPORTANT:** Get the `SUPABASE_SERVICE_ROLE_KEY` from your Supabase project settings > API. This key has full access - NEVER expose it to the frontend!

3. Start the server:
```bash
npm run dev
```

The API will run on `http://localhost:3001`

## Endpoints

### POST /api/admin/create-employee
Creates a new employee

**Body:**
```json
{
  "phone_number": "081138018886",
  "password": "password123",
  "full_name": "John Doe",
  "role": "staff",
  "location_id": "uuid-or-null"
}
```

### DELETE /api/admin/delete-employee/:userId
Deletes an employee

### PUT /api/admin/reset-password
Resets employee password

**Body:**
```json
{
  "user_id": "uuid",
  "new_password": "newpassword123"
}
```

### GET /api/health
Health check endpoint

## How It Works

1. Uses Supabase Admin API with service role key (server-side only)
2. Creates users with synthetic email: `{phone_number}@internal.rubyskitchen.local`
3. Lets the database trigger auto-create basic profile
4. Updates profile with role, location, and phone number
5. No complex SQL functions needed!

## Security

- Service role key is only used on the server
- CORS is configured to only allow requests from the frontend
- Never expose the service role key to the browser








