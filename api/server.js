import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { createClient } from '@supabase/supabase-js';

// Load environment variables
dotenv.config();

const app = express();
const PORT = process.env.PORT || 3001;

// Middleware
app.use(cors({
  origin: process.env.FRONTEND_URL || 'http://localhost:5173',
  credentials: true
}));
app.use(express.json());

// Initialize Supabase Admin Client with SERVICE ROLE KEY
// IMPORTANT: This key has full access - NEVER expose it to the frontend!
const supabaseAdmin = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY,
  {
    auth: {
      autoRefreshToken: false,
      persistSession: false
    }
  }
);

// Health check endpoint
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', message: 'Ruby\'s Kitchen Admin API is running' });
});

/**
 * POST /api/admin/create-employee
 * Creates a new employee user
 * 
 * Body:
 * - phone_number: string (Employee ID)
 * - password: string
 * - full_name: string
 * - role: 'admin' | 'captain' | 'staff'
 * - location_id: string (UUID) or null
 */
app.post('/api/admin/create-employee', async (req, res) => {
  try {
    const { phone_number, password, full_name, role, location_id } = req.body;

    // Validation
    if (!phone_number || !password || !full_name || !role) {
      return res.status(400).json({
        success: false,
        error: 'Missing required fields: phone_number, password, full_name, role'
      });
    }

    if (password.length < 6) {
      return res.status(400).json({
        success: false,
        error: 'Password must be at least 6 characters'
      });
    }

    // Check if phone number already exists
    const { data: existingProfile } = await supabaseAdmin
      .from('profiles')
      .select('phone_number')
      .eq('phone_number', phone_number)
      .single();

    if (existingProfile) {
      return res.status(400).json({
        success: false,
        error: 'Phone number already exists'
      });
    }

    // Create internal email from phone number
    const email = `${phone_number}@internal.rubyskitchen.local`;

    // Step 1: Create user via Supabase Admin API (proper way!)
    const { data: userData, error: userError } = await supabaseAdmin.auth.admin.createUser({
      email: email,
      password: password,
      email_confirm: true, // Auto-confirm email (no verification needed)
      user_metadata: {
        phone_number: phone_number,
        full_name: full_name,
        role: role
      }
    });

    if (userError) {
      console.error('Error creating user:', userError);
      return res.status(500).json({
        success: false,
        error: userError.message
      });
    }

    // Step 2: The trigger auto-creates a basic profile
    // Step 3: Update the profile with complete information
    const { error: profileError } = await supabaseAdmin
      .from('profiles')
      .update({
        phone_number: phone_number,
        employee_id: phone_number,
        full_name: full_name,
        role: role,
        location_id: location_id || null,
        is_active: true
      })
      .eq('id', userData.user.id);

    if (profileError) {
      console.error('Error updating profile:', profileError);
      
      // Rollback: Delete the auth user if profile update fails
      await supabaseAdmin.auth.admin.deleteUser(userData.user.id);
      
      return res.status(500).json({
        success: false,
        error: 'Failed to update profile: ' + profileError.message
      });
    }

    // Success!
    return res.status(201).json({
      success: true,
      data: {
        user_id: userData.user.id,
        employee_id: phone_number,
        phone_number: phone_number,
        full_name: full_name,
        role: role,
        email: email
      }
    });

  } catch (error) {
    console.error('Unexpected error:', error);
    return res.status(500).json({
      success: false,
      error: 'Internal server error: ' + error.message
    });
  }
});

/**
 * DELETE /api/admin/delete-employee/:userId
 * Deletes an employee user
 */
app.delete('/api/admin/delete-employee/:userId', async (req, res) => {
  try {
    const { userId } = req.params;

    console.log('Delete employee request for:', userId);

    // Prevent deleting system admin
    const { data: profile, error: profileFetchError } = await supabaseAdmin
      .from('profiles')
      .select('email, role, full_name')
      .eq('id', userId)
      .single();

    if (profileFetchError) {
      console.error('Error fetching profile:', profileFetchError);
      return res.status(404).json({
        success: false,
        error: 'Employee not found'
      });
    }

    if (profile?.email === 'mrawais006@gmail.com') {
      return res.status(403).json({
        success: false,
        error: 'Cannot delete system administrator'
      });
    }

    console.log('Deleting employee:', profile?.full_name);

    // Step 1: Delete the profile first (foreign keys are now SET NULL)
    const { error: profileDeleteError } = await supabaseAdmin
      .from('profiles')
      .delete()
      .eq('id', userId);

    if (profileDeleteError) {
      console.error('Error deleting profile:', profileDeleteError);
      return res.status(500).json({
        success: false,
        error: 'Failed to delete employee profile: ' + profileDeleteError.message
      });
    }

    console.log('Profile deleted, now deleting auth user...');

    // Step 2: Delete the auth user
    const { error: authDeleteError } = await supabaseAdmin.auth.admin.deleteUser(userId);

    if (authDeleteError) {
      console.error('Error deleting auth user:', authDeleteError);
      // Profile already deleted, log the error but return success with warning
      return res.json({ 
        success: true, 
        warning: 'Profile deleted but auth user cleanup may be incomplete' 
      });
    }

    console.log('Employee fully deleted:', userId);
    return res.json({ success: true });

  } catch (error) {
    console.error('Error deleting employee:', error);
    return res.status(500).json({
      success: false,
      error: 'Internal server error: ' + error.message
    });
  }
});

/**
 * PUT /api/admin/update-employee
 * Updates employee details (name, role, location, status)
 * 
 * Body:
 * - user_id: string (UUID) - required
 * - full_name: string - optional
 * - phone_number: string - optional
 * - role: 'admin' | 'captain' | 'staff' - optional
 * - location_id: string (UUID) or null - optional
 * - is_active: boolean - optional
 */
app.put('/api/admin/update-employee', async (req, res) => {
  try {
    const { user_id, full_name, phone_number, role, location_id, is_active } = req.body;

    if (!user_id) {
      return res.status(400).json({
        success: false,
        error: 'Missing required field: user_id'
      });
    }

    // Check if employee exists
    const { data: existingProfile } = await supabaseAdmin
      .from('profiles')
      .select('email')
      .eq('id', user_id)
      .single();

    if (!existingProfile) {
      return res.status(404).json({
        success: false,
        error: 'Employee not found'
      });
    }

    // Prevent modifying system admin
    if (existingProfile.email === 'mrawais006@gmail.com') {
      return res.status(403).json({
        success: false,
        error: 'Cannot modify system administrator'
      });
    }

    // Build update object with only provided fields
    const updates = {};
    if (full_name !== undefined) updates.full_name = full_name;
    if (phone_number !== undefined) {
      updates.phone_number = phone_number;
      updates.employee_id = phone_number;
    }
    if (role !== undefined) updates.role = role;
    if (location_id !== undefined) updates.location_id = location_id;
    if (is_active !== undefined) updates.is_active = is_active;
    updates.updated_at = new Date().toISOString();
    
    // If role or is_active changed, invalidate user's session (they must re-login on next app launch)
    if (role !== undefined || is_active !== undefined || location_id !== undefined) {
      updates.session_invalidated_at = new Date().toISOString();
    }

    // #region agent log
    const fs = await import('fs');
    fs.appendFileSync('/Users/mawais/Documents/Client Work/rubys-kitchen-app/.cursor/debug.log', JSON.stringify({location:'server.js:update-employee',message:'Before profile update',data:{user_id,updates,is_active_value:is_active},timestamp:Date.now(),sessionId:'debug-session',hypothesisId:'H5'})+'\n');
    // #endregion

    // Update profile
    const { error: profileError } = await supabaseAdmin
      .from('profiles')
      .update(updates)
      .eq('id', user_id);

    // #region agent log
    fs.appendFileSync('/Users/mawais/Documents/Client Work/rubys-kitchen-app/.cursor/debug.log', JSON.stringify({location:'server.js:update-employee',message:'After profile update',data:{user_id,profileError:profileError?.message||null,updates},timestamp:Date.now(),sessionId:'debug-session',hypothesisId:'H5'})+'\n');
    // #endregion

    if (profileError) {
      console.error('Error updating profile:', profileError);
      return res.status(500).json({
        success: false,
        error: 'Failed to update profile: ' + profileError.message
      });
    }

    return res.json({
      success: true,
      message: 'Employee updated successfully'
    });

  } catch (error) {
    console.error('Error updating employee:', error);
    return res.status(500).json({
      success: false,
      error: 'Internal server error: ' + error.message
    });
  }
});

/**
 * PUT /api/admin/reset-password
 * Resets employee password
 */
app.put('/api/admin/reset-password', async (req, res) => {
  try {
    const { user_id, new_password } = req.body;

    if (!user_id || !new_password) {
      return res.status(400).json({
        success: false,
        error: 'Missing required fields: user_id, new_password'
      });
    }

    if (new_password.length < 6) {
      return res.status(400).json({
        success: false,
        error: 'Password must be at least 6 characters'
      });
    }

    // Reset password via Admin API
    const { error } = await supabaseAdmin.auth.admin.updateUserById(user_id, {
      password: new_password
    });

    if (error) {
      return res.status(500).json({
        success: false,
        error: error.message
      });
    }

    return res.json({
      success: true,
      message: 'Password reset successfully'
    });

  } catch (error) {
    console.error('Error resetting password:', error);
    return res.status(500).json({
      success: false,
      error: 'Internal server error: ' + error.message
    });
  }
});

/**
 * PUT /api/admin/update-item
 * Updates item details (name, unit, etc.)
 */
app.put('/api/admin/update-item', async (req, res) => {
  try {
    const { item_id, name, name_id, description, unit, is_active } = req.body;

    if (!item_id) {
      return res.status(400).json({
        success: false,
        error: 'Missing required field: item_id'
      });
    }

    const updates = {};
    if (name !== undefined) updates.name = name;
    if (name_id !== undefined) updates.name_id = name_id;
    if (description !== undefined) updates.description = description;
    if (unit !== undefined) updates.unit = unit;
    if (is_active !== undefined) updates.is_active = is_active;
    updates.updated_at = new Date().toISOString();

    const { error } = await supabaseAdmin
      .from('items')
      .update(updates)
      .eq('id', item_id);

    if (error) {
      return res.status(500).json({
        success: false,
        error: error.message
      });
    }

    return res.json({ success: true, message: 'Item updated successfully' });
  } catch (error) {
    console.error('Error updating item:', error);
    return res.status(500).json({
      success: false,
      error: 'Internal server error: ' + error.message
    });
  }
});

/**
 * DELETE /api/admin/delete-item/:itemId
 * Soft deletes an item (sets is_active = false)
 */
app.delete('/api/admin/delete-item/:itemId', async (req, res) => {
  try {
    const { itemId } = req.params;

    const { error } = await supabaseAdmin
      .from('items')
      .update({ is_active: false, updated_at: new Date().toISOString() })
      .eq('id', itemId);

    if (error) {
      return res.status(500).json({
        success: false,
        error: error.message
      });
    }

    return res.json({ success: true, message: 'Item deactivated successfully' });
  } catch (error) {
    console.error('Error deleting item:', error);
    return res.status(500).json({
      success: false,
      error: 'Internal server error: ' + error.message
    });
  }
});

/**
 * POST /api/admin/create-item
 * Creates a new item
 */
app.post('/api/admin/create-item', async (req, res) => {
  try {
    const { name, name_id, description, unit } = req.body;

    if (!name || !unit) {
      return res.status(400).json({
        success: false,
        error: 'Missing required fields: name, unit'
      });
    }

    const { data, error } = await supabaseAdmin
      .from('items')
      .insert({
        name,
        name_id: name_id || null,
        description: description || null,
        unit,
        is_active: true
      })
      .select()
      .single();

    if (error) {
      return res.status(500).json({
        success: false,
        error: error.message
      });
    }

    return res.status(201).json({ success: true, data });
  } catch (error) {
    console.error('Error creating item:', error);
    return res.status(500).json({
      success: false,
      error: 'Internal server error: ' + error.message
    });
  }
});

/**
 * POST /api/admin/inventory-adjustment
 * Creates a manual inventory adjustment with reason
 */
app.post('/api/admin/inventory-adjustment', async (req, res) => {
  try {
    const { location_id, item_id, previous_quantity, new_quantity, adjustment_type, reason, adjusted_by } = req.body;

    if (!location_id || !item_id || previous_quantity === undefined || new_quantity === undefined || !adjustment_type || !reason || !adjusted_by) {
      return res.status(400).json({
        success: false,
        error: 'Missing required fields'
      });
    }

    // Create adjustment record
    const { data: adjustment, error: adjustmentError } = await supabaseAdmin
      .from('inventory_adjustments')
      .insert({
        location_id,
        item_id,
        previous_quantity,
        new_quantity,
        adjustment_type,
        reason,
        adjusted_by
      })
      .select()
      .single();

    if (adjustmentError) {
      return res.status(500).json({
        success: false,
        error: adjustmentError.message
      });
    }

    // Create an inventory count record to update the actual inventory
    const { error: countError } = await supabaseAdmin
      .from('inventory_counts')
      .insert({
        location_id,
        item_id,
        quantity: new_quantity,
        counted_by: adjusted_by,
        notes: `Manual adjustment: ${reason}`
      });

    if (countError) {
      return res.status(500).json({
        success: false,
        error: 'Adjustment logged but inventory update failed: ' + countError.message
      });
    }

    return res.status(201).json({ success: true, data: adjustment });
  } catch (error) {
    console.error('Error creating inventory adjustment:', error);
    return res.status(500).json({
      success: false,
      error: 'Internal server error: ' + error.message
    });
  }
});

/**
 * PUT /api/admin/update-location
 * Updates location details
 */
app.put('/api/admin/update-location', async (req, res) => {
  try {
    const { location_id, name, address } = req.body;

    if (!location_id) {
      return res.status(400).json({
        success: false,
        error: 'Missing required field: location_id'
      });
    }

    const updates = {};
    if (name !== undefined) updates.name = name;
    if (address !== undefined) updates.address = address;

    const { error } = await supabaseAdmin
      .from('locations')
      .update(updates)
      .eq('id', location_id);

    if (error) {
      return res.status(500).json({
        success: false,
        error: error.message
      });
    }

    return res.json({ success: true, message: 'Location updated successfully' });
  } catch (error) {
    console.error('Error updating location:', error);
    return res.status(500).json({
      success: false,
      error: 'Internal server error: ' + error.message
    });
  }
});

/**
 * POST /api/admin/create-location
 * Creates a new location
 */
app.post('/api/admin/create-location', async (req, res) => {
  try {
    const { name, address } = req.body;

    if (!name) {
      return res.status(400).json({
        success: false,
        error: 'Missing required field: name'
      });
    }

    const { data, error } = await supabaseAdmin
      .from('locations')
      .insert({
        name,
        address: address || null
      })
      .select()
      .single();

    if (error) {
      return res.status(500).json({
        success: false,
        error: error.message
      });
    }

    return res.status(201).json({ success: true, data });
  } catch (error) {
    console.error('Error creating location:', error);
    return res.status(500).json({
      success: false,
      error: 'Internal server error: ' + error.message
    });
  }
});

/**
 * GET /api/admin/inventory-adjustments/:itemId
 * Gets adjustment history for an item
 */
app.get('/api/admin/inventory-adjustments/:itemId', async (req, res) => {
  try {
    const { itemId } = req.params;
    const { location_id } = req.query;

    let query = supabaseAdmin
      .from('inventory_adjustments')
      .select('*, profiles(full_name)')
      .eq('item_id', itemId)
      .order('created_at', { ascending: false })
      .limit(50);

    if (location_id) {
      query = query.eq('location_id', location_id);
    }

    const { data, error } = await query;

    if (error) {
      return res.status(500).json({
        success: false,
        error: error.message
      });
    }

    return res.json({ success: true, data });
  } catch (error) {
    console.error('Error fetching adjustments:', error);
    return res.status(500).json({
      success: false,
      error: 'Internal server error: ' + error.message
    });
  }
});

// Start server
app.listen(PORT, () => {
  console.log(`✅ Ruby's Kitchen Admin API running on http://localhost:${PORT}`);
  console.log(`📝 API endpoints:`);
  console.log(`   POST   /api/admin/create-employee`);
  console.log(`   PUT    /api/admin/update-employee`);
  console.log(`   DELETE /api/admin/delete-employee/:userId`);
  console.log(`   PUT    /api/admin/reset-password`);
  console.log(`   PUT    /api/admin/update-item`);
  console.log(`   DELETE /api/admin/delete-item/:itemId`);
  console.log(`   POST   /api/admin/create-item`);
  console.log(`   POST   /api/admin/inventory-adjustment`);
  console.log(`   GET    /api/admin/inventory-adjustments/:itemId`);
  console.log(`   PUT    /api/admin/update-location`);
  console.log(`   POST   /api/admin/create-location`);
  console.log(`   GET    /api/health`);
});








