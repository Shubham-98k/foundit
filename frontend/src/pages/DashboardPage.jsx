import React, { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { getItemStats, getMyItems, deleteItem, updateItem } from '../api/items';
import { getMyClaims, getClaimsByItem, updateClaimStatus } from '../api/claims';
import { useAuth } from '../context/AuthContext';
import EditItemModal from '../components/EditItemModal';

export const DashboardPage = () => {
  const { user } = useAuth();
  const [stats, setStats] = useState(null);
  const [myItems, setMyItems] = useState([]);
  const [myClaims, setMyClaims] = useState([]);
  const [activeTab, setActiveTab] = useState('items');
  const [loading, setLoading] = useState(true);
  const [editingItem, setEditingItem] = useState(null);
  const [selectedItemForClaims, setSelectedItemForClaims] = useState(null);
  const [incomingClaims, setIncomingClaims] = useState([]);
  const [loadingClaims, setLoadingClaims] = useState(false);
  const [actionMessage, setActionMessage] = useState('');

  const loadDashboardData = useCallback(async () => {
    try {
      setLoading(true);
      const [statsData, itemsData, claimsData] = await Promise.all([
        getItemStats(), getMyItems(), getMyClaims(),
      ]);
      if (statsData.success) setStats(statsData.stats);
      if (itemsData.success) setMyItems(itemsData.items || []);
      if (claimsData.success) setMyClaims(claimsData.claims || []);
    } catch (err) {
      console.error(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadDashboardData(); }, [loadDashboardData]);

  const handleViewItemClaims = async (item) => {
    setSelectedItemForClaims(item);
    setActiveTab('incoming');
    try {
      setLoadingClaims(true);
      const res = await getClaimsByItem(item._id || item.id);
      if (res.success) setIncomingClaims(res.claims || []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingClaims(false);
    }
  };

  const handleUpdateClaim = async (claimId, newStatus) => {
    try {
      setActionMessage('');
      const res = await updateClaimStatus(claimId, newStatus);
      if (res.success) {
        setActionMessage(newStatus === 'Approved' ? '✅ Claim approved! Email sent to claimant.' : 'Claim rejected.');
        if (selectedItemForClaims) handleViewItemClaims(selectedItemForClaims);
        loadDashboardData();
      }
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to update claim');
    }
  };

  const handleDeleteItem = async (itemId) => {
    if (!window.confirm('Delete this item?')) return;
    try {
      const res = await deleteItem(itemId);
      if (res.success) {
        setMyItems((prev) => prev.filter((it) => (it._id || it.id) !== itemId));
        loadDashboardData();
      }
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to delete');
    }
  };

  const handleToggleStatus = async (item) => {
    const nextStatus = item.status === 'Active' ? 'Resolved' : 'Active';
    try {
      const res = await updateItem(item._id || item.id, { status: nextStatus });
      if (res.success) {
        setMyItems((prev) => prev.map((it) => (it._id || it.id) === (item._id || item.id) ? { ...it, status: nextStatus } : it));
        loadDashboardData();
      }
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to update');
    }
  };

  const tabs = [
    { key: 'items', label: `My Items (${myItems.length})` },
    { key: 'claims', label: `My Claims (${myClaims.length})` },
    ...(selectedItemForClaims ? [{ key: 'incoming', label: `Claims for "${selectedItemForClaims.title.slice(0, 15)}..."` }] : []),
  ];

  return (
    <div className="max-w-5xl mx-auto px-4 py-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Dashboard</h1>
          <p className="text-sm text-gray-500 mt-0.5">Hello, {user?.name} 👋</p>
        </div>
        <Link
          to="/report"
          className="inline-block px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium rounded"
        >
          + Report New Item
        </Link>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-6">
        <div className="bg-white border border-gray-200 rounded-lg p-4 text-center">
          <div className="text-2xl font-bold text-red-600">{stats ? stats.totalLost : '--'}</div>
          <div className="text-xs text-gray-500 mt-1">Total Lost</div>
        </div>
        <div className="bg-white border border-gray-200 rounded-lg p-4 text-center">
          <div className="text-2xl font-bold text-green-600">{stats ? stats.totalFound : '--'}</div>
          <div className="text-xs text-gray-500 mt-1">Total Found</div>
        </div>
        <div className="bg-white border border-gray-200 rounded-lg p-4 text-center">
          <div className="text-2xl font-bold text-blue-600">{stats ? stats.activeItems : '--'}</div>
          <div className="text-xs text-gray-500 mt-1">Active Items</div>
        </div>
        <div className="bg-white border border-gray-200 rounded-lg p-4 text-center">
          <div className="text-2xl font-bold text-gray-700">{myItems.length} / {myClaims.length}</div>
          <div className="text-xs text-gray-500 mt-1">My Reports / Claims</div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-0 border-b border-gray-200 mb-5">
        {tabs.map((tab) => (
          <button
            key={tab.key}
            onClick={() => setActiveTab(tab.key)}
            className={`px-4 py-2.5 text-sm font-medium border-b-2 -mb-px ${
              activeTab === tab.key
                ? 'border-blue-600 text-blue-600'
                : 'border-transparent text-gray-500 hover:text-gray-700'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Action message */}
      {actionMessage && (
        <div className="mb-4 p-3 bg-green-50 border border-green-200 text-green-800 text-sm rounded">
          {actionMessage}
        </div>
      )}

      {/* Tab: My Items */}
      {activeTab === 'items' && (
        <div>
          {loading ? (
            <p className="text-gray-400 py-10 text-center">Loading...</p>
          ) : myItems.length === 0 ? (
            <div className="text-center py-10 bg-white border border-gray-200 rounded-lg">
              <p className="text-gray-500 mb-3">You haven't reported any items yet.</p>
              <Link to="/report" className="px-4 py-2 bg-blue-600 text-white text-sm rounded hover:bg-blue-700">
                Report an Item
              </Link>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {myItems.map((item) => (
                <div key={item._id || item.id} className="bg-white border border-gray-200 rounded-lg p-4">
                  {/* Top badges */}
                  <div className="flex items-center justify-between mb-2">
                    <span className={`text-xs font-bold px-2 py-0.5 rounded ${item.type === 'Lost' ? 'bg-red-100 text-red-700' : 'bg-green-100 text-green-700'}`}>
                      {item.type}
                    </span>
                    <button
                      onClick={() => handleToggleStatus(item)}
                      className={`text-xs px-2 py-0.5 rounded border ${
                        item.status === 'Resolved'
                          ? 'bg-gray-800 text-white border-gray-800'
                          : 'border-green-400 text-green-700 hover:bg-green-50'
                      }`}
                    >
                      {item.status}
                    </button>
                  </div>

                  <h4 className="font-semibold text-gray-900 text-sm line-clamp-1 mb-0.5">{item.title}</h4>
                  <p className="text-xs text-gray-500 mb-0.5">{item.category}</p>
                  <p className="text-xs text-gray-600 line-clamp-2 mb-3">{item.description}</p>

                  {/* Actions */}
                  <div className="flex items-center gap-1.5 pt-3 border-t border-gray-100">
                    <button
                      onClick={() => setEditingItem(item)}
                      className="px-2.5 py-1.5 text-xs font-medium border border-gray-300 rounded hover:bg-gray-50 text-gray-700"
                    >
                      ✏️ Edit
                    </button>
                    <button
                      onClick={() => handleViewItemClaims(item)}
                      className="flex-1 py-1.5 text-xs font-medium bg-blue-50 text-blue-700 rounded hover:bg-blue-100 text-center"
                    >
                      Claims
                    </button>
                    <Link
                      to={`/items/${item._id || item.id}`}
                      className="px-2.5 py-1.5 text-xs font-medium border border-gray-300 rounded hover:bg-gray-50 text-gray-600"
                      title="View public page"
                    >
                      🔗
                    </Link>
                    <button
                      onClick={() => handleDeleteItem(item._id || item.id)}
                      className="px-2.5 py-1.5 text-xs font-medium border border-gray-300 rounded hover:bg-red-50 hover:text-red-600 text-gray-500"
                      title="Delete"
                    >
                      🗑️
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Tab: My Claims */}
      {activeTab === 'claims' && (
        <div>
          {myClaims.length === 0 ? (
            <div className="text-center py-10 bg-white border border-gray-200 rounded-lg">
              <p className="text-gray-500 mb-3">You haven't submitted any claims yet.</p>
              <Link to="/" className="px-4 py-2 bg-blue-600 text-white text-sm rounded hover:bg-blue-700">
                Browse Items
              </Link>
            </div>
          ) : (
            <div className="space-y-3">
              {myClaims.map((claim) => (
                <div key={claim._id || claim.id} className="bg-white border border-gray-200 rounded-lg p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2 mb-1">
                      <span className={`text-xs font-bold px-2 py-0.5 rounded ${claim.item?.type === 'Lost' ? 'bg-red-100 text-red-700' : 'bg-green-100 text-green-700'}`}>
                        {claim.item?.type || 'Item'}
                      </span>
                      <span className="font-semibold text-sm text-gray-900">{claim.item?.title || 'Item'}</span>
                    </div>
                    <p className="text-xs text-gray-500 italic mb-1">"{claim.message}"</p>
                    <p className="text-xs text-gray-400">{new Date(claim.createdAt).toLocaleDateString()}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className={`text-xs font-bold px-2.5 py-1 rounded ${
                      claim.status === 'Approved' ? 'bg-green-100 text-green-700' :
                      claim.status === 'Rejected' ? 'bg-red-100 text-red-700' :
                      'bg-yellow-100 text-yellow-700'
                    }`}>
                      {claim.status}
                    </span>
                    {claim.item && (
                      <Link to={`/items/${claim.item._id || claim.item}`} className="text-xs text-blue-600 border border-blue-200 px-2 py-1 rounded hover:bg-blue-50">
                        View
                      </Link>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Tab: Incoming Claims */}
      {activeTab === 'incoming' && (
        <div>
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-semibold text-gray-800">
              Claims for: <span className="text-blue-600">{selectedItemForClaims?.title}</span>
            </h3>
            <span className="text-xs text-gray-500">Status: <strong>{selectedItemForClaims?.status}</strong></span>
          </div>

          {loadingClaims ? (
            <p className="text-gray-400 py-10 text-center">Loading claims...</p>
          ) : incomingClaims.length === 0 ? (
            <div className="text-center py-10 bg-white border border-gray-200 rounded-lg">
              <p className="text-gray-500">No claims for this item yet.</p>
            </div>
          ) : (
            <div className="space-y-4">
              {incomingClaims.map((claim) => (
                <div key={claim._id || claim.id} className="bg-white border border-gray-200 rounded-lg p-4">
                  <div className="flex items-center justify-between mb-2">
                    <div>
                      <span className="font-semibold text-sm text-gray-900">{claim.claimant?.name}</span>
                      <span className="text-xs text-gray-400 ml-2">({claim.claimant?.email})</span>
                    </div>
                    <span className={`text-xs font-bold px-2.5 py-1 rounded ${
                      claim.status === 'Approved' ? 'bg-green-100 text-green-700' :
                      claim.status === 'Rejected' ? 'bg-red-100 text-red-700' :
                      'bg-yellow-100 text-yellow-700'
                    }`}>
                      {claim.status}
                    </span>
                  </div>

                  <p className="text-xs text-gray-500 mb-1">{new Date(claim.createdAt).toLocaleString()}</p>

                  <div className="bg-gray-50 border border-gray-100 rounded p-3 mb-3">
                    <p className="text-xs text-gray-500 font-medium mb-1">Message:</p>
                    <p className="text-sm text-gray-800">{claim.message}</p>
                  </div>

                  {claim.status === 'Pending' && (
                    <div className="flex gap-2 justify-end">
                      <button
                        onClick={() => handleUpdateClaim(claim._id || claim.id, 'Rejected')}
                        className="px-3 py-1.5 text-xs border border-gray-300 rounded hover:bg-red-50 hover:text-red-700 text-gray-600"
                      >
                        Reject
                      </button>
                      <button
                        onClick={() => handleUpdateClaim(claim._id || claim.id, 'Approved')}
                        className="px-3 py-1.5 text-xs bg-green-600 hover:bg-green-700 text-white rounded"
                      >
                        ✓ Approve & Send Email
                      </button>
                    </div>
                  )}

                  {claim.status === 'Approved' && (
                    <div className="text-xs text-green-700 bg-green-50 border border-green-200 rounded p-2">
                      ✅ Approved — confirmation email sent to {claim.claimant?.email}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Edit modal */}
      <EditItemModal
        item={editingItem}
        isOpen={!!editingItem}
        onClose={() => setEditingItem(null)}
        onSuccess={(updated) => {
          setMyItems((prev) => prev.map((it) => (it._id || it.id) === (updated._id || updated.id) ? updated : it));
          setActionMessage(`"${updated.title}" updated!`);
          loadDashboardData();
        }}
      />
    </div>
  );
};

export default DashboardPage;
