import { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import { Package, RefreshCw, Filter, X, Check, Send, Ban } from 'lucide-react';

interface Transfer {
  id: string;
  from_location_id: string;
  to_location_id: string;
  status: 'requested' | 'approved' | 'sent' | 'received' | 'cancelled';
  created_at: string;
  updated_at: string;
  notes: string | null;
  from_location: { name: string };
  to_location: { name: string };
  created_by_profile: { full_name: string };
  transfer_lines: Array<{
    quantity: number;
    items: { name: string; unit: string };
  }>;
}

interface Location {
  id: string;
  name: string;
}

export default function Transfers() {
  const [transfers, setTransfers] = useState<Transfer[]>([]);
  const [locations, setLocations] = useState<Location[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [selectedLocation, setSelectedLocation] = useState<string>('all');
  const [selectedStatus, setSelectedStatus] = useState<string>('pending');
  const [updating, setUpdating] = useState<string | null>(null);

  useEffect(() => {
    fetchLocations();
    fetchTransfers();
  }, [selectedLocation, selectedStatus]);

  const fetchLocations = async () => {
    try {
      const { data } = await supabase
        .from('locations')
        .select('*')
        .order('name');
      
      setLocations(data || []);
    } catch (error) {
      console.error('Error fetching locations:', error);
    }
  };

  const fetchTransfers = async () => {
    try {
      let query = supabase
        .from('transfers')
        .select(`
          *,
          from_location:locations!transfers_from_location_id_fkey(name),
          to_location:locations!transfers_to_location_id_fkey(name),
          created_by_profile:profiles!transfers_created_by_fkey(full_name),
          transfer_lines(
            quantity,
            items(name, unit)
          )
        `)
        .order('created_at', { ascending: false });

      // Filter by status
      if (selectedStatus === 'pending') {
        query = query.in('status', ['requested', 'approved', 'sent']);
      } else if (selectedStatus !== 'all') {
        query = query.eq('status', selectedStatus);
      }

      // Filter by location
      if (selectedLocation !== 'all') {
        query = query.or(`from_location_id.eq.${selectedLocation},to_location_id.eq.${selectedLocation}`);
      }

      const { data, error } = await query;

      if (error) throw error;
      setTransfers((data as any) || []);
    } catch (error) {
      console.error('Error fetching transfers:', error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const handleRefresh = () => {
    setRefreshing(true);
    fetchTransfers();
  };

  const handleUpdateStatus = async (transferId: string, newStatus: Transfer['status']) => {
    if (!confirm(`Are you sure you want to mark this transfer as "${newStatus}"?`)) {
      return;
    }

    setUpdating(transferId);

    try {
      const { error } = await supabase
        .from('transfers')
        .update({
          status: newStatus,
          updated_at: new Date().toISOString(),
        })
        .eq('id', transferId);

      if (error) throw error;

      alert(`Transfer ${newStatus} successfully!`);
      fetchTransfers();
    } catch (error: any) {
      console.error('Error updating transfer:', error);
      alert('Failed to update transfer: ' + error.message);
    } finally {
      setUpdating(null);
    }
  };

  const handleCancel = async (transferId: string) => {
    if (!confirm('Are you sure you want to cancel this transfer? This cannot be undone.')) {
      return;
    }

    handleUpdateStatus(transferId, 'cancelled');
  };

  const getStatusBadge = (status: string) => {
    const styles = {
      requested: 'bg-orange-100 text-orange-800 border-orange-200',
      approved: 'bg-blue-100 text-blue-800 border-blue-200',
      sent: 'bg-purple-100 text-purple-800 border-purple-200',
      received: 'bg-green-100 text-green-800 border-green-200',
      cancelled: 'bg-red-100 text-red-800 border-red-200',
    };
    return styles[status as keyof typeof styles] || 'bg-gray-100 text-gray-800';
  };

  const getAvailableActions = (transfer: Transfer) => {
    const actions = [];

    if (transfer.status === 'requested') {
      actions.push({ label: 'Approve', status: 'approved', icon: Check, color: 'blue' });
      actions.push({ label: 'Cancel', status: 'cancelled', icon: Ban, color: 'red' });
    } else if (transfer.status === 'approved') {
      actions.push({ label: 'Mark Sent', status: 'sent', icon: Send, color: 'purple' });
      actions.push({ label: 'Cancel', status: 'cancelled', icon: Ban, color: 'red' });
    } else if (transfer.status === 'sent') {
      actions.push({ label: 'Mark Received', status: 'received', icon: Check, color: 'green' });
      actions.push({ label: 'Cancel', status: 'cancelled', icon: Ban, color: 'red' });
    }

    return actions;
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold text-gray-900">Transfers</h1>
          <p className="text-sm text-gray-500 mt-1">Manage inventory transfers between locations</p>
        </div>
        <button
          onClick={handleRefresh}
          disabled={refreshing}
          className="flex items-center justify-center gap-2 px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors disabled:opacity-50"
        >
          <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      {/* Filters */}
      <div className="bg-white p-4 rounded-xl shadow-sm border border-gray-100">
        <div className="flex items-center gap-2 mb-3">
          <Filter className="w-5 h-5 text-gray-500" />
          <span className="font-medium text-gray-900">Filters</span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {/* Status Filter */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">Status</label>
            <select
              value={selectedStatus}
              onChange={(e) => setSelectedStatus(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
            >
              <option value="pending">Pending (Requested/Approved/Sent)</option>
              <option value="all">All Statuses</option>
              <option value="requested">Requested</option>
              <option value="approved">Approved</option>
              <option value="sent">Sent</option>
              <option value="received">Received</option>
              <option value="cancelled">Cancelled</option>
            </select>
          </div>

          {/* Location Filter */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">Location</label>
            <select
              value={selectedLocation}
              onChange={(e) => setSelectedLocation(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
            >
              <option value="all">All Locations</option>
              {locations.map((location) => (
                <option key={location.id} value={location.id}>
                  {location.name}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Transfers List */}
      <div className="space-y-4">
        {transfers.length > 0 ? (
          transfers.map((transfer) => {
            const actions = getAvailableActions(transfer);
            const totalItems = transfer.transfer_lines?.reduce((sum, line) => sum + line.quantity, 0) || 0;

            return (
              <div key={transfer.id} className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden hover:shadow-md transition-shadow">
                {/* Transfer Header */}
                <div className="p-4 sm:p-6 border-b border-gray-100">
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-2">
                        <Package className="w-5 h-5 text-gray-600" />
                        <span className="font-semibold text-gray-900">
                          {transfer.from_location?.name} → {transfer.to_location?.name}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-2 text-sm text-gray-600">
                        <span className={`px-2 py-1 text-xs font-medium rounded-full border ${getStatusBadge(transfer.status)}`}>
                          {transfer.status}
                        </span>
                        <span>•</span>
                        <span>{totalItems} total items</span>
                        <span>•</span>
                        <span>{new Date(transfer.created_at).toLocaleString()}</span>
                      </div>
                      {transfer.notes && (
                        <p className="text-sm text-gray-600 mt-2">📝 {transfer.notes}</p>
                      )}
                    </div>

                    {/* Action Buttons */}
                    {actions.length > 0 && (
                      <div className="flex flex-wrap gap-2">
                        {actions.map((action) => {
                          const Icon = action.icon;
                          const isCancel = action.status === 'cancelled';
                          
                          return (
                            <button
                              key={action.status}
                              onClick={() => isCancel ? handleCancel(transfer.id) : handleUpdateStatus(transfer.id, action.status as Transfer['status'])}
                              disabled={updating === transfer.id}
                              className={`flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg transition-colors disabled:opacity-50
                                ${isCancel 
                                  ? 'text-red-700 bg-red-50 hover:bg-red-100 border border-red-200' 
                                  : `text-${action.color}-700 bg-${action.color}-50 hover:bg-${action.color}-100 border border-${action.color}-200`
                                }`}
                            >
                              <Icon className="w-4 h-4" />
                              {action.label}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>

                {/* Transfer Items */}
                <div className="p-4 sm:p-6 bg-gray-50">
                  <h4 className="text-sm font-medium text-gray-900 mb-3">Items:</h4>
                  <div className="space-y-2">
                    {transfer.transfer_lines?.map((line, index) => (
                      <div key={index} className="flex items-center justify-between p-3 bg-white rounded-lg">
                        <span className="text-sm text-gray-900">{line.items?.name || 'Unknown Item'}</span>
                        <span className="text-sm font-medium text-gray-900">
                          {line.quantity} {line.items?.unit || 'pcs'}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            );
          })
        ) : (
          <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-12 text-center">
            <Package className="w-16 h-16 mx-auto mb-4 text-gray-400" />
            <p className="text-gray-500 text-lg">No transfers found</p>
            <p className="text-gray-400 text-sm mt-2">Try adjusting your filters</p>
          </div>
        )}
      </div>
    </div>
  );
}





