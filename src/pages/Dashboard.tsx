import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { Users, Clock, Package, MapPin, RefreshCw, DollarSign, TrendingUp } from 'lucide-react';

interface Stats {
  totalEmployees: number;
  activeToday: number;
  pendingTransfers: number;
  locations: number;
  totalInventoryValue: number;
}

interface ActiveShift {
  id: string;
  user_id: string;
  start_time: string;
  profiles: {
    full_name: string;
    role: string;
  };
  location_id: string;
  locations: {
    name: string;
  };
}

interface PendingTransfer {
  id: string;
  status: string;
  created_at: string;
  from_location: { name: string };
  to_location: { name: string };
  transfer_lines: { quantity: number }[];
}

interface LocationInventoryTotal {
  location_id: string;
  location_name: string;
  total_items: number;
  items_with_cost: number;
  total_inventory_value: number | null;
}

export default function Dashboard() {
  const navigate = useNavigate();
  const [stats, setStats] = useState<Stats>({
    totalEmployees: 0,
    activeToday: 0,
    pendingTransfers: 0,
    locations: 2,
    totalInventoryValue: 0,
  });
  const [activeShifts, setActiveShifts] = useState<ActiveShift[]>([]);
  const [pendingTransfers, setPendingTransfers] = useState<PendingTransfer[]>([]);
  const [locationInventory, setLocationInventory] = useState<LocationInventoryTotal[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    fetchDashboardData();
  }, []);

  const fetchDashboardData = async () => {
    try {
      // Fetch total employees
      const { count: employeeCount } = await supabase
        .from('profiles')
        .select('*', { count: 'exact', head: true })
        .eq('is_active', true);

      // Fetch active shifts (currently ongoing)
      const { data: shiftsData, count: activeCount } = await supabase
        .from('shifts')
        .select(`
          id,
          user_id,
          start_time,
          end_time,
          location_id,
          profiles(full_name, role),
          locations(name)
        `, { count: 'exact' })
        .is('end_time', null)
        .order('start_time', { ascending: false })
        .limit(10);

      // Fetch pending transfers
      const { data: transfersData, count: pendingCount } = await supabase
        .from('transfers')
        .select(`
          id,
          status,
          created_at,
          from_location:locations!transfers_from_location_id_fkey(name),
          to_location:locations!transfers_to_location_id_fkey(name),
          transfer_lines(quantity)
        `, { count: 'exact' })
        .in('status', ['requested', 'approved', 'sent'])
        .order('created_at', { ascending: false })
        .limit(5);

      // Fetch inventory value by location
      const { data: inventoryData } = await supabase
        .from('location_inventory_totals')
        .select('*');
      
      const totalValue = (inventoryData || []).reduce(
        (sum, loc) => sum + (loc.total_inventory_value || 0), 
        0
      );
      
      setLocationInventory(inventoryData || []);

      setStats({
        totalEmployees: employeeCount || 0,
        activeToday: activeCount || 0,
        pendingTransfers: pendingCount || 0,
        locations: 2,
        totalInventoryValue: totalValue,
      });

      setActiveShifts((shiftsData as any) || []);
      setPendingTransfers((transfersData as any) || []);
    } catch (error) {
      console.error('Error fetching dashboard data:', error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const handleRefresh = () => {
    setRefreshing(true);
    fetchDashboardData();
  };

  const formatDuration = (startTime: string) => {
    const start = new Date(startTime);
    const now = new Date();
    const diff = now.getTime() - start.getTime();
    const hours = Math.floor(diff / (1000 * 60 * 60));
    const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
    return `${hours}h ${minutes}m`;
  };

  const getRoleBadgeColor = (role: string) => {
    switch (role) {
      case 'admin': return 'bg-red-100 text-red-800';
      case 'captain': return 'bg-blue-100 text-blue-800';
      case 'staff': return 'bg-green-100 text-green-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  const getStatusBadgeColor = (status: string) => {
    switch (status) {
      case 'requested': return 'bg-orange-100 text-orange-800';
      case 'approved': return 'bg-blue-100 text-blue-800';
      case 'sent': return 'bg-purple-100 text-purple-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('id-ID', {
      style: 'currency',
      currency: 'IDR',
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(amount);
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
      {/* Header with Refresh */}
      <div className="flex items-center justify-between">
        <h1 className="text-2xl md:text-3xl font-bold text-gray-900">Dashboard</h1>
        <button
          onClick={handleRefresh}
          disabled={refreshing}
          className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors disabled:opacity-50"
        >
          <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      {/* Stats Grid - Clickable Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 md:gap-6">
        {/* Total Employees */}
        <button
          onClick={() => navigate('/employees')}
          className="bg-white p-6 rounded-xl shadow-sm hover:shadow-md transition-all duration-200 text-left group border border-gray-100 hover:border-blue-200"
        >
          <div className="flex items-center justify-between mb-3">
            <div className="p-2 bg-blue-50 rounded-lg group-hover:bg-blue-100 transition-colors">
              <Users className="w-6 h-6 text-blue-600" />
            </div>
            <span className="text-xs text-gray-500 group-hover:text-blue-600 transition-colors">
              View All →
            </span>
          </div>
          <h3 className="text-gray-600 text-sm font-medium mb-1">Total Employees</h3>
          <p className="text-3xl font-bold text-gray-900">{stats.totalEmployees}</p>
          <p className="text-xs text-gray-500 mt-2">Active accounts</p>
        </button>

        {/* Active Today */}
        <button
          onClick={() => {/* Scroll to active shifts section */
            document.getElementById('active-shifts')?.scrollIntoView({ behavior: 'smooth' });
          }}
          className="bg-white p-6 rounded-xl shadow-sm hover:shadow-md transition-all duration-200 text-left group border border-gray-100 hover:border-green-200"
        >
          <div className="flex items-center justify-between mb-3">
            <div className="p-2 bg-green-50 rounded-lg group-hover:bg-green-100 transition-colors">
              <Clock className="w-6 h-6 text-green-600" />
            </div>
            <span className="text-xs text-gray-500 group-hover:text-green-600 transition-colors">
              View Shifts →
            </span>
          </div>
          <h3 className="text-gray-600 text-sm font-medium mb-1">Active Today</h3>
          <p className="text-3xl font-bold text-gray-900">{stats.activeToday}</p>
          <p className="text-xs text-gray-500 mt-2">Currently on shift</p>
        </button>

        {/* Pending Transfers */}
        <button
          onClick={() => navigate('/transfers')}
          className="bg-white p-6 rounded-xl shadow-sm hover:shadow-md transition-all duration-200 text-left group border border-gray-100 hover:border-orange-200"
        >
          <div className="flex items-center justify-between mb-3">
            <div className="p-2 bg-orange-50 rounded-lg group-hover:bg-orange-100 transition-colors">
              <Package className="w-6 h-6 text-orange-600" />
            </div>
            <span className="text-xs text-gray-500 group-hover:text-orange-600 transition-colors">
              View All →
            </span>
          </div>
          <h3 className="text-gray-600 text-sm font-medium mb-1">Pending Transfers</h3>
          <p className="text-3xl font-bold text-gray-900">{stats.pendingTransfers}</p>
          <p className="text-xs text-gray-500 mt-2">Awaiting action</p>
        </button>

        {/* Inventory Value */}
        <button
          onClick={() => navigate('/inventory')}
          className="bg-gradient-to-br from-green-50 to-emerald-50 p-6 rounded-xl shadow-sm hover:shadow-md transition-all duration-200 text-left group border border-green-200 hover:border-green-300"
        >
          <div className="flex items-center justify-between mb-3">
            <div className="p-2 bg-green-100 rounded-lg group-hover:bg-green-200 transition-colors">
              <DollarSign className="w-6 h-6 text-green-600" />
            </div>
            <span className="text-xs text-gray-500 group-hover:text-green-600 transition-colors">
              View All →
            </span>
          </div>
          <h3 className="text-gray-600 text-sm font-medium mb-1">Total Inventory Value</h3>
          <p className="text-2xl font-bold text-green-700">
            {stats.totalInventoryValue > 0 ? formatCurrency(stats.totalInventoryValue) : 'No data'}
          </p>
          <p className="text-xs text-gray-500 mt-2">
            Across all locations
          </p>
        </button>
      </div>

      {/* Inventory Value by Location */}
      {locationInventory.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {locationInventory.map((loc) => (
            <button
              key={loc.location_id}
              onClick={() => navigate('/inventory')}
              className="bg-white p-5 rounded-xl shadow-sm hover:shadow-md transition-all text-left border border-gray-100 hover:border-green-200"
            >
              <div className="flex items-center gap-2 mb-3">
                <MapPin className="w-4 h-4 text-gray-400" />
                <span className="font-medium text-gray-900">{loc.location_name}</span>
              </div>
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs text-gray-500">{loc.total_items} items</p>
                  <p className="text-lg font-bold text-green-700">
                    {loc.total_inventory_value ? formatCurrency(loc.total_inventory_value) : '-'}
                  </p>
                </div>
                <TrendingUp className="w-5 h-5 text-green-500" />
              </div>
            </button>
          ))}
        </div>
      )}

      {/* Active Shifts Section */}
      <div id="active-shifts" className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
        <div className="px-6 py-4 border-b border-gray-100">
          <h2 className="text-lg font-semibold text-gray-900">👥 Active Shifts</h2>
          <p className="text-sm text-gray-500 mt-1">Employees currently working</p>
        </div>
        <div className="p-6">
          {activeShifts.length > 0 ? (
            <div className="space-y-3">
              {activeShifts.map((shift) => (
                <div
                  key={shift.id}
                  className="flex items-center justify-between p-4 bg-gray-50 rounded-lg hover:bg-gray-100 transition-colors"
                >
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-1">
                      <span className="font-medium text-gray-900">
                        {shift.profiles?.full_name || 'Unknown'}
                      </span>
                      <span className={`px-2 py-0.5 text-xs font-medium rounded-full ${getRoleBadgeColor(shift.profiles?.role || 'staff')}`}>
                        {shift.profiles?.role || 'staff'}
                      </span>
                    </div>
                    <p className="text-sm text-gray-600">
                      📍 {shift.locations?.name || 'Unknown Location'}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-medium text-gray-900">
                      {formatDuration(shift.start_time)}
                    </p>
                    <p className="text-xs text-gray-500">on shift</p>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-center py-8 text-gray-500">
              <Clock className="w-12 h-12 mx-auto mb-3 text-gray-400" />
              <p>No active shifts today</p>
            </div>
          )}
        </div>
      </div>

      {/* Pending Transfers Section */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
        <div className="px-6 py-4 border-b border-gray-100">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-lg font-semibold text-gray-900">🔄 Pending Transfers</h2>
              <p className="text-sm text-gray-500 mt-1">Transfers requiring attention</p>
            </div>
            <button
              onClick={() => navigate('/transfers')}
              className="text-sm text-blue-600 hover:text-blue-800 font-medium transition-colors"
            >
              View All →
            </button>
          </div>
        </div>
        <div className="p-6">
          {pendingTransfers.length > 0 ? (
            <div className="space-y-3">
              {pendingTransfers.map((transfer) => (
                <div
                  key={transfer.id}
                  className="flex items-center justify-between p-4 bg-gray-50 rounded-lg hover:bg-gray-100 transition-colors cursor-pointer"
                  onClick={() => navigate('/transfers')}
                >
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-1">
                      <span className="font-medium text-gray-900">
                        {transfer.from_location?.name} → {transfer.to_location?.name}
                      </span>
                      <span className={`px-2 py-0.5 text-xs font-medium rounded-full ${getStatusBadgeColor(transfer.status)}`}>
                        {transfer.status}
                      </span>
                    </div>
                    <p className="text-sm text-gray-600">
                      {transfer.transfer_lines?.length || 0} items • {new Date(transfer.created_at).toLocaleDateString()}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-center py-8 text-gray-500">
              <Package className="w-12 h-12 mx-auto mb-3 text-gray-400" />
              <p>No pending transfers</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}





