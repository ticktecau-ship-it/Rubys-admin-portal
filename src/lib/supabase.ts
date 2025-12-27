import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseAnonKey) {
  throw new Error('Missing Supabase environment variables');
}

export const supabase = createClient(supabaseUrl, supabaseAnonKey);

// Types for our database
export type UserRole = 'admin' | 'captain' | 'staff';

export interface Profile {
  id: string;
  email: string | null;
  phone_number: string | null;
  employee_id: string | null;
  full_name: string | null;
  role: UserRole;
  location_id: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface Location {
  id: string;
  name: string;
  created_at: string;
}

export interface Shift {
  id: string;
  user_id: string;
  location_id: string;
  start_time: string;
  end_time: string | null;
  profiles?: Profile;
}

export interface Break {
  id: string;
  shift_id: string;
  start_time: string;
  end_time: string | null;
}









