import { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import { DollarSign, ArrowRightLeft, RefreshCw, TrendingUp, Building2, AlertCircle } from 'lucide-react';

interface TransferSummary {
  from_location_id: string;
  from_location_name: string;
  to_location_id: string;
  to_location_name: string;
  total_transfers: number;
  total_items_transferred: number;
  total_value_transferred: number | null;
}

interface LocationBalance {
  location_id: string;
  location_name: string;
  totalSent: number;
  totalReceived: number;
  netBalance: number; // Positive = owed money, Negative = owes money
}

export default function Finance() {
  const [transferSummary, setTransferSummary] = useState<TransferSummary[]>([]);
  const [locationBalances, setLocationBalances] = useState<LocationBalance[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      // Fetch transfer summary between locations
      const { data: summaryData, error: summaryError } = await supabase
        .from('location_transfer_summary')
        .select('*');
      
      if (summaryError) throw summaryError;
      setTransferSummary(summaryData || []);

      // Calculate location balances
      const balances: Record<string, LocationBalance> = {};
      
      (summaryData || []).forEach((transfer) => {
        // Initialize from location
        if (!balances[transfer.from_location_id]) {
          balances[transfer.from_location_id] = {
            location_id: transfer.from_location_id,
            location_name: transfer.from_location_name,
            totalSent: 0,
            totalReceived: 0,
            netBalance: 0,
          };
        }
        
        // Initialize to location
        if (!balances[transfer.to_location_id]) {
          balances[transfer.to_location_id] = {
            location_id: transfer.to_location_id,
            location_name: transfer.to_location_name,
            totalSent: 0,
            totalReceived: 0,
            netBalance: 0,
          };
        }

        const value = transfer.total_value_transferred || 0;
        
        // From location sent goods
        balances[transfer.from_location_id].totalSent += value;
        
        // To location received goods
        balances[transfer.to_location_id].totalReceived += value;
      });

      // Calculate net balances
      Object.values(balances).forEach((loc) => {
        loc.netBalance = loc.totalSent - loc.totalReceived;
      });

      setLocationBalances(Object.values(balances));

    } catch (error) {
      console.error('Error fetching finance data:', error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const handleRefresh = () => {
    setRefreshing(true);
    fetchData();
  };

  const formatCurrency = (amount: number | null) => {
    if (amount === null || amount === undefined) return '-';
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
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-red-600"></div>
      </div>
    );
  }

  const hasTransferData = transferSummary.length > 0;
  const hasValueData = transferSummary.some(t => t.total_value_transferred !== null);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold text-gray-900">💰 Location Finance</h1>
          <p className="text-sm text-gray-500 mt-1">
            Track inventory value transfers between locations
          </p>
        </div>
        <button
          onClick={handleRefresh}
          disabled={refreshing}
          className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors disabled:opacity-50"
        >
          <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      {/* Info Banner if no value data */}
      {hasTransferData && !hasValueData && (
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 flex items-start gap-3">
          <AlertCircle className="w-5 h-5 text-amber-600 flex-shrink-0 mt-0.5" />
          <div>
            <h3 className="font-medium text-amber-800">No Cost Data Available</h3>
            <p className="text-sm text-amber-700 mt-1">
              Transfers exist but don't have cost information yet. Add cost per unit when recording 
              inventory counts or creating transfers to enable value tracking.
            </p>
          </div>
        </div>
      )}

      {/* Location Balance Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {locationBalances.map((loc) => (
          <div 
            key={loc.location_id}
            className={`rounded-xl p-6 ${
              loc.netBalance > 0 
                ? 'bg-gradient-to-br from-green-50 to-emerald-50 border border-green-200' 
                : loc.netBalance < 0 
                  ? 'bg-gradient-to-br from-red-50 to-orange-50 border border-red-200'
                  : 'bg-gradient-to-br from-gray-50 to-slate-50 border border-gray-200'
            }`}
          >
            <div className="flex items-center gap-3 mb-4">
              <div className={`p-2 rounded-lg ${
                loc.netBalance > 0 ? 'bg-green-100' : loc.netBalance < 0 ? 'bg-red-100' : 'bg-gray-100'
              }`}>
                <Building2 className={`w-5 h-5 ${
                  loc.netBalance > 0 ? 'text-green-600' : loc.netBalance < 0 ? 'text-red-600' : 'text-gray-600'
                }`} />
              </div>
              <h3 className="font-semibold text-gray-900">{loc.location_name}</h3>
            </div>

            <div className="space-y-3">
              <div className="flex justify-between items-center">
                <span className="text-sm text-gray-600">Goods Sent</span>
                <span className="font-medium text-green-700">{formatCurrency(loc.totalSent)}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-sm text-gray-600">Goods Received</span>
                <span className="font-medium text-red-700">{formatCurrency(loc.totalReceived)}</span>
              </div>
              
              <div className="border-t pt-3 mt-3">
                <div className="flex justify-between items-center">
                  <span className="text-sm font-medium text-gray-700">Net Balance</span>
                  <span className={`text-lg font-bold ${
                    loc.netBalance > 0 ? 'text-green-700' : loc.netBalance < 0 ? 'text-red-700' : 'text-gray-700'
                  }`}>
                    {formatCurrency(Math.abs(loc.netBalance))}
                  </span>
                </div>
                <p className={`text-xs mt-1 ${
                  loc.netBalance > 0 ? 'text-green-600' : loc.netBalance < 0 ? 'text-red-600' : 'text-gray-500'
                }`}>
                  {loc.netBalance > 0 
                    ? '↑ Is owed money (sent more than received)' 
                    : loc.netBalance < 0 
                      ? '↓ Owes money (received more than sent)'
                      : 'Balanced'}
                </p>
              </div>
            </div>
          </div>
        ))}
        
        {locationBalances.length === 0 && (
          <div className="col-span-full bg-gray-50 border border-gray-200 rounded-xl p-8 text-center">
            <DollarSign className="w-12 h-12 mx-auto mb-3 text-gray-400" />
            <p className="text-gray-600">No transfer data available</p>
            <p className="text-sm text-gray-500 mt-1">Create transfers between locations to see balances</p>
          </div>
        )}
      </div>

      {/* Transfer History Table */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
        <div className="px-6 py-4 border-b border-gray-100">
          <h2 className="text-lg font-semibold text-gray-900">📊 Transfer Summary by Route</h2>
          <p className="text-sm text-gray-500 mt-1">Total value of completed transfers between locations</p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-gray-50 border-b border-gray-100">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Route
                </th>
                <th className="px-6 py-3 text-center text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Total Transfers
                </th>
                <th className="px-6 py-3 text-center text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Items Transferred
                </th>
                <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Total Value
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {transferSummary.length > 0 ? (
                transferSummary.map((transfer, idx) => (
                  <tr key={idx} className="hover:bg-gray-50">
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-2">
                        <span className="font-medium text-gray-900">{transfer.from_location_name}</span>
                        <ArrowRightLeft className="w-4 h-4 text-gray-400" />
                        <span className="font-medium text-gray-900">{transfer.to_location_name}</span>
                      </div>
                    </td>
                    <td className="px-6 py-4 text-center text-gray-600">
                      {transfer.total_transfers}
                    </td>
                    <td className="px-6 py-4 text-center text-gray-600">
                      {transfer.total_items_transferred}
                    </td>
                    <td className="px-6 py-4 text-right">
                      <span className={`font-medium ${
                        transfer.total_value_transferred ? 'text-green-700' : 'text-gray-400'
                      }`}>
                        {formatCurrency(transfer.total_value_transferred)}
                      </span>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={4} className="px-6 py-12 text-center">
                    <ArrowRightLeft className="w-12 h-12 mx-auto mb-3 text-gray-400" />
                    <p className="text-gray-600">No transfers recorded yet</p>
                    <p className="text-sm text-gray-500 mt-1">
                      Transfer data will appear here once items are moved between locations
                    </p>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* How it works */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
        <h3 className="font-semibold text-gray-900 mb-4">💡 How Location Finance Works</h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="space-y-2">
            <div className="w-8 h-8 bg-blue-100 rounded-lg flex items-center justify-center">
              <span className="text-blue-600 font-bold">1</span>
            </div>
            <h4 className="font-medium text-gray-900">Record Costs</h4>
            <p className="text-sm text-gray-600">
              When adding inventory counts in the app, Captains and Admins can enter the cost per unit.
            </p>
          </div>
          <div className="space-y-2">
            <div className="w-8 h-8 bg-blue-100 rounded-lg flex items-center justify-center">
              <span className="text-blue-600 font-bold">2</span>
            </div>
            <h4 className="font-medium text-gray-900">Transfer Goods</h4>
            <p className="text-sm text-gray-600">
              When items are transferred between locations, the value is automatically calculated based on the last known cost.
            </p>
          </div>
          <div className="space-y-2">
            <div className="w-8 h-8 bg-blue-100 rounded-lg flex items-center justify-center">
              <span className="text-blue-600 font-bold">3</span>
            </div>
            <h4 className="font-medium text-gray-900">Track Balances</h4>
            <p className="text-sm text-gray-600">
              The system tracks how much each location owes or is owed based on the value of goods transferred.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

