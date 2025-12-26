import { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import { Package, Search, RefreshCw, MapPin, DollarSign, Archive, Edit, Trash2, Plus, Settings, AlertCircle } from 'lucide-react';

interface Item {
  id: string;
  name: string;
  name_id: string | null;
  description: string | null;
  unit: string;
  is_active: boolean;
  created_at: string;
}

interface InventoryValue {
  item_id: string;
  item_name: string;
  unit: string;
  location_id: string;
  location_name: string;
  estimated_on_hand: number;
  cost_per_unit: number | null;
  estimated_value: number | null;
}

interface LocationInventoryTotal {
  location_id: string;
  location_name: string;
  item_count: number;
  total_units: number;
  total_value: number | null;
}

interface Location {
  id: string;
  name: string;
}

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3001';

export default function Inventory() {
  const [items, setItems] = useState<Item[]>([]);
  const [inventoryValues, setInventoryValues] = useState<InventoryValue[]>([]);
  const [locationTotals, setLocationTotals] = useState<LocationInventoryTotal[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedLocation, setSelectedLocation] = useState<string>('');
  const [showInactive, setShowInactive] = useState(false);
  const [locations, setLocations] = useState<Location[]>([]);

  // Modal states
  const [showItemModal, setShowItemModal] = useState(false);
  const [showAdjustModal, setShowAdjustModal] = useState(false);
  const [showLocationModal, setShowLocationModal] = useState(false);
  const [editingItem, setEditingItem] = useState<Item | null>(null);
  const [editingLocation, setEditingLocation] = useState<Location | null>(null);
  const [adjustingItem, setAdjustingItem] = useState<{item: Item, location: Location} | null>(null);
  
  // Form states
  const [itemForm, setItemForm] = useState({ name: '', name_id: '', unit: '', description: '' });
  const [locationForm, setLocationForm] = useState({ name: '' });
  const [adjustForm, setAdjustForm] = useState({ new_quantity: '', reason: '', adjustment_type: 'manual' });
  const [formLoading, setFormLoading] = useState(false);
  const [formError, setFormError] = useState('');

  useEffect(() => {
    fetchData();
  }, [showInactive]);

  const fetchData = async () => {
    try {
      const { data: locData } = await supabase
        .from('locations')
        .select('id, name')
        .order('name');
      
      setLocations(locData || []);

      let itemsQuery = supabase
        .from('items')
        .select('*')
        .order('name');
      
      if (!showInactive) {
        itemsQuery = itemsQuery.eq('is_active', true);
      }

      const { data: itemsData } = await itemsQuery;
      setItems(itemsData || []);

      const { data: valuesData } = await supabase
        .from('inventory_value_by_location')
        .select('*');
      setInventoryValues(valuesData || []);

      const { data: totalsData } = await supabase
        .from('location_inventory_totals')
        .select('*');
      setLocationTotals(totalsData || []);

    } catch (error) {
      console.error('Error fetching inventory data:', error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const handleRefresh = () => {
    setRefreshing(true);
    fetchData();
  };

  const formatCurrency = (amount: number | null | undefined) => {
    if (amount === null || amount === undefined || isNaN(amount)) return '-';
    return new Intl.NumberFormat('id-ID', {
      style: 'currency',
      currency: 'IDR',
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(amount);
  };

  const filteredItems = items.filter((item) => {
    const matchesSearch = item.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (item.name_id && item.name_id.toLowerCase().includes(searchQuery.toLowerCase()));
    return matchesSearch;
  });

  const getInventoryValue = (itemId: string, locationId: string) => {
    return inventoryValues.find(v => v.item_id === itemId && v.location_id === locationId);
  };

  // ============= Item CRUD =============
  const openAddItem = () => {
    setEditingItem(null);
    setItemForm({ name: '', name_id: '', unit: '', description: '' });
    setFormError('');
    setShowItemModal(true);
  };

  const openEditItem = (item: Item) => {
    setEditingItem(item);
    setItemForm({
      name: item.name,
      name_id: item.name_id || '',
      unit: item.unit,
      description: item.description || ''
    });
    setFormError('');
    setShowItemModal(true);
  };

  const handleSaveItem = async () => {
    if (!itemForm.name || !itemForm.unit) {
      setFormError('Name and Unit are required');
      return;
    }

    setFormLoading(true);
    setFormError('');

    try {
      if (editingItem) {
        // Update existing item
        const response = await fetch(`${API_URL}/api/admin/update-item`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            item_id: editingItem.id,
            name: itemForm.name,
            name_id: itemForm.name_id || null,
            unit: itemForm.unit,
            description: itemForm.description || null
          })
        });
        const result = await response.json();
        if (!result.success) throw new Error(result.error);
      } else {
        // Create new item
        const response = await fetch(`${API_URL}/api/admin/create-item`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            name: itemForm.name,
            name_id: itemForm.name_id || null,
            unit: itemForm.unit,
            description: itemForm.description || null
          })
        });
        const result = await response.json();
        if (!result.success) throw new Error(result.error);
      }

      await fetchData();
      setShowItemModal(false);
    } catch (error: any) {
      setFormError(error.message || 'Failed to save item');
    } finally {
      setFormLoading(false);
    }
  };

  const handleDeleteItem = async (item: Item) => {
    if (!confirm(`Are you sure you want to deactivate "${item.name}"?\n\nThis will hide it from inventory lists but preserve historical data.`)) {
      return;
    }

    try {
      const response = await fetch(`${API_URL}/api/admin/delete-item/${item.id}`, {
        method: 'DELETE'
      });
      const result = await response.json();
      if (!result.success) throw new Error(result.error);
      
      await fetchData();
      alert('Item deactivated successfully');
    } catch (error: any) {
      alert('Failed to deactivate item: ' + error.message);
    }
  };

  const handleReactivateItem = async (item: Item) => {
    try {
      const response = await fetch(`${API_URL}/api/admin/update-item`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ item_id: item.id, is_active: true })
      });
      const result = await response.json();
      if (!result.success) throw new Error(result.error);
      
      await fetchData();
      alert('Item reactivated successfully');
    } catch (error: any) {
      alert('Failed to reactivate item: ' + error.message);
    }
  };

  // ============= Inventory Adjustment =============
  const openAdjustInventory = (item: Item, location: Location) => {
    const currentValue = getInventoryValue(item.id, location.id);
    setAdjustingItem({ item, location });
    setAdjustForm({
      new_quantity: currentValue?.estimated_on_hand?.toString() || '0',
      reason: '',
      adjustment_type: 'manual'
    });
    setFormError('');
    setShowAdjustModal(true);
  };

  const handleAdjustInventory = async () => {
    if (!adjustingItem || !adjustForm.reason) {
      setFormError('Reason is required for inventory adjustments');
      return;
    }

    setFormLoading(true);
    setFormError('');

    try {
      const currentValue = getInventoryValue(adjustingItem.item.id, adjustingItem.location.id);
      const { data: { user } } = await supabase.auth.getUser();
      
      const response = await fetch(`${API_URL}/api/admin/inventory-adjustment`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          location_id: adjustingItem.location.id,
          item_id: adjustingItem.item.id,
          previous_quantity: currentValue?.estimated_on_hand || 0,
          new_quantity: parseFloat(adjustForm.new_quantity),
          adjustment_type: adjustForm.adjustment_type,
          reason: adjustForm.reason,
          adjusted_by: user?.id
        })
      });
      const result = await response.json();
      if (!result.success) throw new Error(result.error);

      await fetchData();
      setShowAdjustModal(false);
      alert('Inventory adjusted successfully');
    } catch (error: any) {
      setFormError(error.message || 'Failed to adjust inventory');
    } finally {
      setFormLoading(false);
    }
  };

  // ============= Location Management =============
  const openEditLocation = (location: Location) => {
    setEditingLocation(location);
    setLocationForm({ name: location.name });
    setFormError('');
    setShowLocationModal(true);
  };

  const openAddLocation = () => {
    setEditingLocation(null);
    setLocationForm({ name: '' });
    setFormError('');
    setShowLocationModal(true);
  };

  const handleSaveLocation = async () => {
    if (!locationForm.name) {
      setFormError('Location name is required');
      return;
    }

    setFormLoading(true);
    setFormError('');

    try {
      if (editingLocation) {
        const response = await fetch(`${API_URL}/api/admin/update-location`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            location_id: editingLocation.id,
            name: locationForm.name
          })
        });
        const result = await response.json();
        if (!result.success) throw new Error(result.error);
      } else {
        const response = await fetch(`${API_URL}/api/admin/create-location`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ name: locationForm.name })
        });
        const result = await response.json();
        if (!result.success) throw new Error(result.error);
      }

      await fetchData();
      setShowLocationModal(false);
    } catch (error: any) {
      setFormError(error.message || 'Failed to save location');
    } finally {
      setFormLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-red-600"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold text-gray-900">📦 Inventory</h1>
          <p className="text-sm text-gray-500 mt-1">
            {items.length} items • {locations.length} locations
          </p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={openAddItem}
            className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-red-600 rounded-lg hover:bg-red-700 transition-colors"
          >
            <Plus className="w-4 h-4" />
            Add Item
          </button>
          <button
            onClick={openAddLocation}
            className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
          >
            <MapPin className="w-4 h-4" />
            Add Location
          </button>
          <button
            onClick={handleRefresh}
            disabled={refreshing}
            className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors disabled:opacity-50"
          >
            <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>
      </div>

      {/* Location Value Summary Cards with Edit */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {locationTotals.map((loc) => {
          const location = locations.find(l => l.id === loc.location_id);
          return (
            <div 
              key={loc.location_id}
              className="bg-gradient-to-br from-red-50 to-orange-50 border border-red-100 rounded-xl p-6"
            >
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-3">
                  <div className="p-2 bg-red-100 rounded-lg">
                    <MapPin className="w-5 h-5 text-red-600" />
                  </div>
                  <h3 className="font-semibold text-gray-900">{loc.location_name}</h3>
                </div>
                {location && (
                  <button
                    onClick={() => openEditLocation(location)}
                    className="p-1 text-gray-400 hover:text-red-600 transition-colors"
                    title="Edit location name"
                  >
                    <Edit className="w-4 h-4" />
                  </button>
                )}
              </div>
              <div className="space-y-2">
                <div className="flex justify-between items-center">
                  <span className="text-sm text-gray-600">Items</span>
                  <span className="font-medium text-gray-900">{loc.item_count}</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-sm text-gray-600">Total Units</span>
                  <span className="font-medium text-gray-900">{loc.total_units}</span>
                </div>
                <div className="border-t border-red-200 pt-2 mt-2">
                  <div className="flex justify-between items-center">
                    <span className="text-sm font-medium text-gray-700">Estimated Value</span>
                    <span className="text-lg font-bold text-red-700">
                      {formatCurrency(Number(loc.total_value))}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          );
        })}
        {locationTotals.length === 0 && (
          <div className="col-span-full bg-gray-50 border border-gray-200 rounded-xl p-8 text-center">
            <DollarSign className="w-12 h-12 mx-auto mb-3 text-gray-400" />
            <p className="text-gray-600">No inventory value data yet</p>
            <p className="text-sm text-gray-500 mt-1">Add cost per unit when recording inventory counts</p>
          </div>
        )}
      </div>

      {/* Filters */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-4">
        <div className="flex flex-col sm:flex-row gap-4">
          <div className="flex-1 relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-gray-400" />
            <input
              type="text"
              placeholder="Search items..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-red-500 focus:border-red-500"
            />
          </div>
          <select
            value={selectedLocation}
            onChange={(e) => setSelectedLocation(e.target.value)}
            className="px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-red-500 focus:border-red-500"
          >
            <option value="">All Locations</option>
            {locations.map((loc) => (
              <option key={loc.id} value={loc.id}>{loc.name}</option>
            ))}
          </select>
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={showInactive}
              onChange={(e) => setShowInactive(e.target.checked)}
              className="w-4 h-4 text-red-600 border-gray-300 rounded focus:ring-red-500"
            />
            <span className="text-sm text-gray-600">Show Inactive</span>
          </label>
        </div>
      </div>

      {/* Items Table with Actions */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-gray-50 border-b border-gray-100">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Item
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Unit
                </th>
                {locations.filter(l => !selectedLocation || l.id === selectedLocation).map((loc) => (
                  <th key={loc.id} className="px-6 py-3 text-center text-xs font-medium text-gray-500 uppercase tracking-wider">
                    {loc.name}
                  </th>
                ))}
                <th className="px-6 py-3 text-center text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {filteredItems.length > 0 ? (
                filteredItems.map((item) => (
                  <tr key={item.id} className={`hover:bg-gray-50 ${!item.is_active ? 'bg-gray-50 opacity-60' : ''}`}>
                    <td className="px-6 py-4">
                      <div className="flex flex-col">
                        <span className="font-medium text-gray-900">{item.name}</span>
                        {item.name_id && (
                          <span className="text-sm text-gray-500">{item.name_id}</span>
                        )}
                        {!item.is_active && (
                          <span className="flex items-center gap-1 px-2 py-0.5 text-xs bg-gray-200 text-gray-600 rounded-full w-fit mt-1">
                            <Archive className="w-3 h-3" />
                            Inactive
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-6 py-4 text-gray-600">{item.unit}</td>
                    {locations.filter(l => !selectedLocation || l.id === selectedLocation).map((loc) => {
                      const inv = getInventoryValue(item.id, loc.id);
                      return (
                        <td key={loc.id} className="px-6 py-4">
                          <div 
                            className="text-center cursor-pointer hover:bg-blue-50 rounded p-2 transition-colors"
                            onClick={() => openAdjustInventory(item, loc)}
                            title="Click to adjust inventory"
                          >
                            <div className="font-medium text-gray-900">
                              {inv?.estimated_on_hand ?? '-'}
                            </div>
                            {inv?.cost_per_unit && (
                              <div className="text-xs text-gray-500">
                                @ {formatCurrency(inv.cost_per_unit)}
                              </div>
                            )}
                            {inv?.estimated_value && (
                              <div className="text-xs font-medium text-green-600">
                                {formatCurrency(inv.estimated_value)}
                              </div>
                            )}
                          </div>
                        </td>
                      );
                    })}
                    <td className="px-6 py-4">
                      <div className="flex items-center justify-center gap-2">
                        <button
                          onClick={() => openEditItem(item)}
                          className="p-2 text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                          title="Edit item"
                        >
                          <Edit className="w-4 h-4" />
                        </button>
                        {item.is_active ? (
                          <button
                            onClick={() => handleDeleteItem(item)}
                            className="p-2 text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                            title="Deactivate item"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        ) : (
                          <button
                            onClick={() => handleReactivateItem(item)}
                            className="p-2 text-green-600 hover:bg-green-50 rounded-lg transition-colors"
                            title="Reactivate item"
                          >
                            <RefreshCw className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={3 + locations.filter(l => !selectedLocation || l.id === selectedLocation).length} className="px-6 py-12 text-center">
                    <Package className="w-12 h-12 mx-auto mb-3 text-gray-400" />
                    <p className="text-gray-600">No items found</p>
                    <p className="text-sm text-gray-500 mt-1">Try adjusting your search or filters</p>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Item Modal */}
      {showItemModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-lg shadow-xl max-w-md w-full p-6">
            <h2 className="text-2xl font-bold mb-4">
              {editingItem ? 'Edit Item' : 'Add New Item'}
            </h2>
            {formError && (
              <div className="bg-red-50 border border-red-200 text-red-800 px-4 py-3 rounded mb-4 flex items-center gap-2">
                <AlertCircle className="w-4 h-4" />
                {formError}
              </div>
            )}
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Name (English) *</label>
                <input
                  type="text"
                  value={itemForm.name}
                  onChange={(e) => setItemForm({ ...itemForm, name: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-red-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Name (Indonesian)</label>
                <input
                  type="text"
                  value={itemForm.name_id}
                  onChange={(e) => setItemForm({ ...itemForm, name_id: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-red-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Unit *</label>
                <input
                  type="text"
                  value={itemForm.unit}
                  onChange={(e) => setItemForm({ ...itemForm, unit: e.target.value })}
                  placeholder="e.g., kg, pcs, liters"
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-red-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Description</label>
                <textarea
                  value={itemForm.description}
                  onChange={(e) => setItemForm({ ...itemForm, description: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-red-500"
                  rows={2}
                />
              </div>
            </div>
            <div className="flex gap-3 mt-6">
              <button
                onClick={() => setShowItemModal(false)}
                className="flex-1 px-4 py-2 border border-gray-300 rounded-md text-gray-700 hover:bg-gray-50"
                disabled={formLoading}
              >
                Cancel
              </button>
              <button
                onClick={handleSaveItem}
                disabled={formLoading}
                className="flex-1 px-4 py-2 bg-red-600 text-white rounded-md hover:bg-red-700 disabled:opacity-50"
              >
                {formLoading ? 'Saving...' : 'Save'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Inventory Adjustment Modal */}
      {showAdjustModal && adjustingItem && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-lg shadow-xl max-w-md w-full p-6">
            <h2 className="text-2xl font-bold mb-2">Adjust Inventory</h2>
            <p className="text-gray-600 mb-4">
              {adjustingItem.item.name} at {adjustingItem.location.name}
            </p>
            {formError && (
              <div className="bg-red-50 border border-red-200 text-red-800 px-4 py-3 rounded mb-4 flex items-center gap-2">
                <AlertCircle className="w-4 h-4" />
                {formError}
              </div>
            )}
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Current Quantity: {getInventoryValue(adjustingItem.item.id, adjustingItem.location.id)?.estimated_on_hand ?? 0} {adjustingItem.item.unit}
                </label>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">New Quantity *</label>
                <input
                  type="number"
                  value={adjustForm.new_quantity}
                  onChange={(e) => setAdjustForm({ ...adjustForm, new_quantity: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-red-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Adjustment Type</label>
                <select
                  value={adjustForm.adjustment_type}
                  onChange={(e) => setAdjustForm({ ...adjustForm, adjustment_type: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-red-500"
                >
                  <option value="manual">Manual Adjustment</option>
                  <option value="correction">Correction (Count Error)</option>
                  <option value="loss">Loss / Damage</option>
                  <option value="found">Found / Added</option>
                  <option value="write_off">Write Off</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Reason *</label>
                <textarea
                  value={adjustForm.reason}
                  onChange={(e) => setAdjustForm({ ...adjustForm, reason: e.target.value })}
                  placeholder="Explain why this adjustment is being made..."
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-red-500"
                  rows={3}
                />
              </div>
            </div>
            <div className="flex gap-3 mt-6">
              <button
                onClick={() => setShowAdjustModal(false)}
                className="flex-1 px-4 py-2 border border-gray-300 rounded-md text-gray-700 hover:bg-gray-50"
                disabled={formLoading}
              >
                Cancel
              </button>
              <button
                onClick={handleAdjustInventory}
                disabled={formLoading}
                className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 disabled:opacity-50"
              >
                {formLoading ? 'Adjusting...' : 'Adjust Inventory'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Location Modal */}
      {showLocationModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-lg shadow-xl max-w-md w-full p-6">
            <h2 className="text-2xl font-bold mb-4">
              {editingLocation ? 'Edit Location' : 'Add New Location'}
            </h2>
            {formError && (
              <div className="bg-red-50 border border-red-200 text-red-800 px-4 py-3 rounded mb-4 flex items-center gap-2">
                <AlertCircle className="w-4 h-4" />
                {formError}
              </div>
            )}
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Location Name *</label>
                <input
                  type="text"
                  value={locationForm.name}
                  onChange={(e) => setLocationForm({ ...locationForm, name: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-red-500"
                />
              </div>
            </div>
            <div className="flex gap-3 mt-6">
              <button
                onClick={() => setShowLocationModal(false)}
                className="flex-1 px-4 py-2 border border-gray-300 rounded-md text-gray-700 hover:bg-gray-50"
                disabled={formLoading}
              >
                Cancel
              </button>
              <button
                onClick={handleSaveLocation}
                disabled={formLoading}
                className="flex-1 px-4 py-2 bg-red-600 text-white rounded-md hover:bg-red-700 disabled:opacity-50"
              >
                {formLoading ? 'Saving...' : 'Save'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
