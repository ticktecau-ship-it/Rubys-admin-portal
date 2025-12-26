import { useState, useEffect } from 'react';
import { supabase, type Profile, type UserRole, type Location } from '../lib/supabase';

interface EmployeeFormData {
  full_name: string;
  phone_number: string; // This is the Employee ID
  role: UserRole;
  password: string;
  location_id: string;
}

export default function Employees() {
  const [employees, setEmployees] = useState<Profile[]>([]);
  const [locations, setLocations] = useState<Location[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAddModal, setShowAddModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [selectedEmployee, setSelectedEmployee] = useState<Profile | null>(null);
  const [formData, setFormData] = useState<EmployeeFormData>({
    full_name: '',
    phone_number: '', // Employee ID
    role: 'staff',
    password: '',
    location_id: '',
  });
  const [formError, setFormError] = useState('');
  const [formLoading, setFormLoading] = useState(false);

  useEffect(() => {
    fetchEmployees();
    fetchLocations();
  }, []);

  const fetchEmployees = async () => {
    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('*, locations(name)')
        .order('created_at', { ascending: false });

      // #region agent log
      fetch('http://127.0.0.1:7243/ingest/22361c90-a39e-41cc-838f-186eef45cbf1',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'Employees.tsx:fetchEmployees',message:'Fetched employees',data:{count:data?.length,employees:data?.map(e=>({id:e.id,name:e.full_name,is_active:e.is_active}))},timestamp:Date.now(),sessionId:'debug-session',hypothesisId:'H1'})}).catch(()=>{});
      // #endregion

      if (error) throw error;
      setEmployees(data || []);
    } catch (error) {
      console.error('Error fetching employees:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchLocations = async () => {
    try {
      const { data, error } = await supabase
        .from('locations')
        .select('*')
        .order('name');

      if (error) throw error;
      setLocations(data || []);
    } catch (error) {
      console.error('Error fetching locations:', error);
    }
  };

  const isSystemAdmin = (employee: Profile) => {
    // Check if this is the system administrator account
    return employee.email === 'mrawais006@gmail.com' || 
           (employee.role === 'admin' && employee.full_name === 'System Administrator');
  };

  const handleAddEmployee = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    setFormLoading(true);

    try {
      // Validate employee ID
      if (!formData.phone_number || formData.phone_number.trim().length === 0) {
        throw new Error('Employee ID is required');
      }

      if (formData.password.length < 6) {
        throw new Error('Password must be at least 6 characters');
      }

      // Call the backend API (server-side with service role key)
      const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3001';
      const response = await fetch(`${API_URL}/api/admin/create-employee`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          phone_number: formData.phone_number.trim(),
          password: formData.password,
          full_name: formData.full_name.trim(),
          role: formData.role,
          location_id: formData.location_id || null,
        }),
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.error || 'Failed to create employee');
      }

      await fetchEmployees();
      setShowAddModal(false);
      resetForm();
      alert(`Employee added successfully!\n\nEmployee ID: ${formData.phone_number}\nEmail: ${result.data.email}\n\nThey can now log in using their Employee ID and password.`);
    } catch (error: any) {
      console.error('Error adding employee:', error);
      setFormError(error.message || 'Failed to add employee');
    } finally {
      setFormLoading(false);
    }
  };

  const handleEditEmployee = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedEmployee) return;

    setFormError('');
    setFormLoading(true);

    try {
      const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3001';

      // Update profile via API (uses service role key)
      const profileResponse = await fetch(`${API_URL}/api/admin/update-employee`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          user_id: selectedEmployee.id,
          full_name: formData.full_name.trim(),
          phone_number: formData.phone_number.trim(),
          role: formData.role,
          location_id: formData.location_id || null,
        }),
      });

      const profileResult = await profileResponse.json();

      if (!profileResponse.ok || !profileResult.success) {
        throw new Error(profileResult.error || 'Failed to update employee');
      }

      // Update password if provided
      if (formData.password && formData.password.trim().length >= 6) {
        const passwordResponse = await fetch(`${API_URL}/api/admin/reset-password`, {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            user_id: selectedEmployee.id,
            new_password: formData.password,
          }),
        });

        const passwordResult = await passwordResponse.json();

        if (!passwordResponse.ok || !passwordResult.success) {
          throw new Error(`Password reset failed: ${passwordResult.error}`);
        }
      }

      await fetchEmployees();
      setShowEditModal(false);
      setSelectedEmployee(null);
      resetForm();
      alert('Employee updated successfully!');
    } catch (error: any) {
      console.error('Error updating employee:', error);
      setFormError(error.message || 'Failed to update employee');
    } finally {
      setFormLoading(false);
    }
  };

  const handleDeleteEmployee = async (employee: Profile) => {
    if (isSystemAdmin(employee)) {
      alert('Cannot delete the System Administrator account!');
      return;
    }

    const confirmMessage = `Are you sure you want to PERMANENTLY DELETE ${employee.full_name}?\n\nThis action cannot be undone and will:\n- Delete their account\n- Remove all their data\n- They will no longer be able to log in\n\nType DELETE to confirm.`;
    
    const userInput = prompt(confirmMessage);
    
    if (userInput !== 'DELETE') {
      return;
    }

    try {
      // Call backend API to delete user
      const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3001';
      const response = await fetch(`${API_URL}/api/admin/delete-employee/${employee.id}`, {
        method: 'DELETE',
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.error || 'Failed to delete employee');
      }

      await fetchEmployees();
      alert('Employee deleted successfully!');
    } catch (error: any) {
      console.error('Error deleting employee:', error);
      alert(`Failed to delete employee: ${error.message}`);
    }
  };

  const handleToggleActive = async (employee: Profile) => {
    if (isSystemAdmin(employee)) {
      alert('Cannot deactivate the System Administrator account!');
      return;
    }

    if (!confirm(`Are you sure you want to ${employee.is_active ? 'deactivate' : 'activate'} ${employee.full_name}?`)) {
      return;
    }

    // #region agent log
    fetch('http://127.0.0.1:7243/ingest/22361c90-a39e-41cc-838f-186eef45cbf1',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'Employees.tsx:handleToggleActive',message:'Toggle active called',data:{employee_id:employee.id,employee_name:employee.full_name,current_is_active:employee.is_active,new_is_active:!employee.is_active},timestamp:Date.now(),sessionId:'debug-session',hypothesisId:'H1'})}).catch(()=>{});
    // #endregion

    try {
      const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3001';
      
      const response = await fetch(`${API_URL}/api/admin/update-employee`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          user_id: employee.id,
          is_active: !employee.is_active,
        }),
      });

      const result = await response.json();

      // #region agent log
      fetch('http://127.0.0.1:7243/ingest/22361c90-a39e-41cc-838f-186eef45cbf1',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'Employees.tsx:handleToggleActive',message:'API response',data:{response_ok:response.ok,result},timestamp:Date.now(),sessionId:'debug-session',hypothesisId:'H1'})}).catch(()=>{});
      // #endregion

      if (!response.ok || !result.success) {
        throw new Error(result.error || 'Failed to update status');
      }

      await fetchEmployees();
      alert(`Employee ${employee.is_active ? 'deactivated' : 'activated'} successfully!`);
    } catch (error: any) {
      console.error('Error toggling employee status:', error);
      alert('Failed to update employee status: ' + error.message);
    }
  };

  const openEditModal = (employee: Profile) => {
    if (isSystemAdmin(employee)) {
      alert('Cannot edit the System Administrator account from the UI!');
      return;
    }

    setSelectedEmployee(employee);
    setFormData({
      full_name: employee.full_name || '',
      phone_number: employee.phone_number || employee.employee_id || '',
      role: employee.role,
      password: '',
      location_id: employee.location_id || '',
    });
    setShowEditModal(true);
  };

  const resetForm = () => {
    setFormData({
      full_name: '',
      phone_number: '',
      role: 'staff',
      password: '',
      location_id: '',
    });
    setFormError('');
  };

  const getLocationName = (locationId: string | null) => {
    if (!locationId) return '-';
    const location = locations.find(loc => loc.id === locationId);
    return location ? location.name : '-';
  };

  const getRoleBadgeClass = (role: string) => {
    switch (role) {
      case 'admin':
        return 'bg-red-100 text-red-800';
      case 'captain':
        return 'bg-blue-100 text-blue-800';
      case 'staff':
        return 'bg-green-100 text-green-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  if (loading) {
    return <div className="flex items-center justify-center h-64">Loading employees...</div>;
  }

  return (
    <div>
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-3xl font-bold">Employees</h1>
        <button
          onClick={() => {
            resetForm();
            setShowAddModal(true);
          }}
          className="bg-blue-600 text-white px-4 py-2 rounded-md hover:bg-blue-700"
        >
          Add Employee
        </button>
      </div>

      <div className="bg-white rounded-lg shadow overflow-hidden">
        <table className="min-w-full divide-y divide-gray-200">
          <thead className="bg-gray-50">
            <tr>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Name
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Employee ID
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Location
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Role
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Status
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Actions
              </th>
            </tr>
          </thead>
          <tbody className="bg-white divide-y divide-gray-200">
            {employees.map((employee) => {
              const isSysAdmin = isSystemAdmin(employee);
              return (
                <tr key={employee.id} className={isSysAdmin ? 'bg-yellow-50' : ''}>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="text-sm font-medium text-gray-900">
                      {employee.full_name}
                      {isSysAdmin && (
                        <span className="ml-2 text-xs text-yellow-600">(Protected)</span>
                      )}
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                    {employee.phone_number || employee.employee_id || '-'}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                    {getLocationName(employee.location_id)}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <span className={`px-2 inline-flex text-xs leading-5 font-semibold rounded-full ${getRoleBadgeClass(employee.role)}`}>
                      {employee.role}
                    </span>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <span className={`px-2 inline-flex text-xs leading-5 font-semibold rounded-full ${employee.is_active ? 'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-800'}`}>
                      {employee.is_active ? 'Active' : 'Inactive'}
                    </span>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                    <button
                      onClick={() => openEditModal(employee)}
                      className={`mr-3 ${isSysAdmin ? 'text-gray-400 cursor-not-allowed' : 'text-blue-600 hover:text-blue-900'}`}
                      disabled={isSysAdmin}
                    >
                      Edit
                    </button>
                    <button
                      onClick={() => handleToggleActive(employee)}
                      className={`mr-3 ${isSysAdmin ? 'text-gray-400 cursor-not-allowed' : employee.is_active ? 'text-orange-600 hover:text-orange-900' : 'text-green-600 hover:text-green-900'}`}
                      disabled={isSysAdmin}
                    >
                      {employee.is_active ? 'Deactivate' : 'Activate'}
                    </button>
                    <button
                      onClick={() => handleDeleteEmployee(employee)}
                      className={`${isSysAdmin ? 'text-gray-400 cursor-not-allowed' : 'text-red-600 hover:text-red-900'}`}
                      disabled={isSysAdmin}
                    >
                      Delete
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Add Employee Modal */}
      {showAddModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-lg shadow-xl max-w-md w-full p-6">
            <h2 className="text-2xl font-bold mb-4">Add New Employee</h2>
            <form onSubmit={handleAddEmployee} className="space-y-4">
              {formError && (
                <div className="bg-red-50 border border-red-200 text-red-800 px-4 py-3 rounded">
                  {formError}
                </div>
              )}
              
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Full Name *
                </label>
                <input
                  type="text"
                  required
                  value={formData.full_name}
                  onChange={(e) => setFormData({ ...formData, full_name: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Employee ID *
                </label>
                <input
                  type="text"
                  required
                  value={formData.phone_number}
                  onChange={(e) => setFormData({ ...formData, phone_number: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Password *
                </label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={formData.password}
                  onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Location *
                </label>
                <select
                  required
                  value={formData.location_id}
                  onChange={(e) => setFormData({ ...formData, location_id: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="">Select location</option>
                  {locations.map((location) => (
                    <option key={location.id} value={location.id}>
                      {location.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Role *
                </label>
                <select
                  required
                  value={formData.role}
                  onChange={(e) => setFormData({ ...formData, role: e.target.value as UserRole })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="staff">Staff</option>
                  <option value="captain">Captain</option>
                  <option value="admin">Admin</option>
                </select>
              </div>

              <div className="flex gap-3 pt-4">
                <button
                  type="button"
                  onClick={() => {
                    setShowAddModal(false);
                    resetForm();
                  }}
                  className="flex-1 px-4 py-2 border border-gray-300 rounded-md text-gray-700 hover:bg-gray-50"
                  disabled={formLoading}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={formLoading}
                  className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 disabled:opacity-50"
                >
                  {formLoading ? 'Adding...' : 'Add Employee'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Employee Modal */}
      {showEditModal && selectedEmployee && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-lg shadow-xl max-w-md w-full p-6">
            <h2 className="text-2xl font-bold mb-4">Edit Employee</h2>
            <form onSubmit={handleEditEmployee} className="space-y-4">
              {formError && (
                <div className="bg-red-50 border border-red-200 text-red-800 px-4 py-3 rounded">
                  {formError}
                </div>
              )}

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Full Name *
                </label>
                <input
                  type="text"
                  required
                  value={formData.full_name}
                  onChange={(e) => setFormData({ ...formData, full_name: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Employee ID *
                </label>
                <input
                  type="text"
                  required
                  value={formData.phone_number}
                  onChange={(e) => setFormData({ ...formData, phone_number: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Location *
                </label>
                <select
                  required
                  value={formData.location_id}
                  onChange={(e) => setFormData({ ...formData, location_id: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="">Select location</option>
                  {locations.map((location) => (
                    <option key={location.id} value={location.id}>
                      {location.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Role *
                </label>
                <select
                  required
                  value={formData.role}
                  onChange={(e) => setFormData({ ...formData, role: e.target.value as UserRole })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="staff">Staff</option>
                  <option value="captain">Captain</option>
                  <option value="admin">Admin</option>
                </select>
              </div>

              <div className="border-t pt-4">
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  New Password (leave empty to keep current)
                </label>
                <input
                  type="password"
                  minLength={6}
                  value={formData.password}
                  onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div className="flex gap-3 pt-4">
                <button
                  type="button"
                  onClick={() => {
                    setShowEditModal(false);
                    setSelectedEmployee(null);
                    resetForm();
                  }}
                  className="flex-1 px-4 py-2 border border-gray-300 rounded-md text-gray-700 hover:bg-gray-50"
                  disabled={formLoading}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={formLoading}
                  className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 disabled:opacity-50"
                >
                  {formLoading ? 'Saving...' : 'Save'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}








