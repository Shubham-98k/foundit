import React, { useState, useEffect, useCallback } from 'react';
import { getItems, getItemStats } from '../api/items';
import ItemCard from '../components/ItemCard';
import SimpleMap from '../components/SimpleMap';
import ClaimModal from '../components/ClaimModal';
import { getBestUserLocation } from '../utils/geolocation';

const categories = [
  'All', 'Electronics', 'Wallets & Bags', 'Keys', 'Pets',
  'Documents', 'Clothing & Accessories', 'Jewelry', 'Other',
];

export const FeedPage = () => {
  const [items, setItems] = useState([]);
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [selectedType, setSelectedType] = useState('All');
  const [selectedStatus, setSelectedStatus] = useState('Active');
  const [viewMode, setViewMode] = useState('grid');
  const [nearMeActive, setNearMeActive] = useState(false);
  const [userCoords, setUserCoords] = useState(null);
  const [locatingUser, setLocatingUser] = useState(false);
  const [selectedClaimItem, setSelectedClaimItem] = useState(null);

  useEffect(() => {
    getItemStats()
      .then((data) => { if (data.success) setStats(data.stats); })
      .catch(() => {});
  }, []);

  const fetchFeedItems = useCallback(async () => {
    try {
      setLoading(true);
      const params = {};
      if (searchTerm.trim()) params.q = searchTerm.trim();
      if (selectedCategory !== 'All') params.category = selectedCategory;
      if (selectedType !== 'All') params.type = selectedType;
      if (selectedStatus !== 'All') params.status = selectedStatus;
      if (nearMeActive && userCoords) {
        params.lng = userCoords[0];
        params.lat = userCoords[1];
        params.maxDistance = 50000;
      }
      const res = await getItems(params);
      if (res.success) setItems(res.items || []);
    } catch (err) {
      console.error(err.message);
    } finally {
      setLoading(false);
    }
  }, [searchTerm, selectedCategory, selectedType, selectedStatus, nearMeActive, userCoords]);

  useEffect(() => {
    const t = setTimeout(fetchFeedItems, 300);
    return () => clearTimeout(t);
  }, [fetchFeedItems]);

  const handleToggleNearMe = async () => {
    if (nearMeActive) { setNearMeActive(false); return; }
    setLocatingUser(true);
    try {
      const loc = await getBestUserLocation();
      setUserCoords([loc.lng, loc.lat]);
      setNearMeActive(true);
    } catch {
      alert('Could not get your location.');
    } finally {
      setLocatingUser(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Simple header banner */}
      <div className="bg-blue-700 text-white py-8 px-4 text-center">
        <h1 className="text-2xl font-bold mb-1">Lost & Found Community Board</h1>
        <p className="text-blue-100 text-sm">Report lost items or help return found items to their owners</p>

        {stats && (
          <div className="flex justify-center gap-4 mt-4 flex-wrap">
            <div className="bg-white/20 rounded px-4 py-2 text-center min-w-[80px]">
              <div className="text-xl font-bold">{stats.totalLost}</div>
              <div className="text-xs text-blue-100">Lost</div>
            </div>
            <div className="bg-white/20 rounded px-4 py-2 text-center min-w-[80px]">
              <div className="text-xl font-bold">{stats.totalFound}</div>
              <div className="text-xs text-blue-100">Found</div>
            </div>
            <div className="bg-white/20 rounded px-4 py-2 text-center min-w-[80px]">
              <div className="text-xl font-bold">{stats.activeItems}</div>
              <div className="text-xs text-blue-100">Active</div>
            </div>
            <div className="bg-white/20 rounded px-4 py-2 text-center min-w-[80px]">
              <div className="text-xl font-bold">{stats.resolvedItems || 0}</div>
              <div className="text-xs text-blue-100">Reunited</div>
            </div>
          </div>
        )}
      </div>

      <div className="max-w-6xl mx-auto px-4 py-6">
        {/* Search & filters box */}
        <div className="bg-white border border-gray-200 rounded-lg p-4 mb-6">
          {/* Search row */}
          <div className="flex flex-col sm:flex-row gap-2 mb-3">
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search items... (e.g. iPhone, wallet, keys)"
              className="flex-1 border border-gray-300 rounded px-3 py-2 text-sm focus:outline-none focus:border-blue-400"
            />

            <button
              onClick={handleToggleNearMe}
              disabled={locatingUser}
              className={`px-4 py-2 text-sm rounded font-medium border ${
                nearMeActive
                  ? 'bg-blue-600 text-white border-blue-600'
                  : 'bg-white text-gray-700 border-gray-300 hover:bg-gray-50'
              }`}
            >
              {locatingUser ? '...' : nearMeActive ? '📍 Near Me ✓' : '📍 Near Me'}
            </button>

            {/* Type filter */}
            <div className="flex border border-gray-300 rounded overflow-hidden">
              {['All', 'Lost', 'Found'].map((t) => (
                <button
                  key={t}
                  onClick={() => setSelectedType(t)}
                  className={`px-3 py-2 text-sm font-medium ${
                    selectedType === t ? 'bg-blue-600 text-white' : 'bg-white text-gray-600 hover:bg-gray-50'
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>

            {/* View toggle */}
            <div className="flex border border-gray-300 rounded overflow-hidden">
              <button
                onClick={() => setViewMode('grid')}
                className={`px-3 py-2 text-sm ${viewMode === 'grid' ? 'bg-gray-200 font-medium' : 'bg-white text-gray-600 hover:bg-gray-50'}`}
              >
                Grid
              </button>
              <button
                onClick={() => setViewMode('map')}
                className={`px-3 py-2 text-sm ${viewMode === 'map' ? 'bg-gray-200 font-medium' : 'bg-white text-gray-600 hover:bg-gray-50'}`}
              >
                Map
              </button>
            </div>
          </div>

          {/* Category chips */}
          <div>
            <span className="text-xs text-gray-500 font-medium mr-2">Category:</span>
            <div className="flex flex-wrap gap-1.5 mt-1">
              {categories.map((cat) => (
                <button
                  key={cat}
                  onClick={() => setSelectedCategory(cat)}
                  className={`px-3 py-1 text-xs rounded-full border ${
                    selectedCategory === cat
                      ? 'bg-blue-600 text-white border-blue-600'
                      : 'bg-white text-gray-600 border-gray-300 hover:bg-gray-50'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Results */}
        {loading ? (
          <div className="text-center py-16 text-gray-500">
            <div className="text-3xl mb-2">⏳</div>
            Loading items...
          </div>
        ) : items.length === 0 ? (
          <div className="bg-white border border-gray-200 rounded-lg p-10 text-center">
            <div className="text-4xl mb-3">🔍</div>
            <h3 className="font-semibold text-gray-800 mb-1">No items found</h3>
            <p className="text-sm text-gray-500 mb-4">Try different keywords or clear the filters.</p>
            <button
              onClick={() => {
                setSearchTerm('');
                setSelectedCategory('All');
                setSelectedType('All');
                setNearMeActive(false);
              }}
              className="px-4 py-2 text-sm border border-gray-300 rounded hover:bg-gray-50"
            >
              Clear Filters
            </button>
          </div>
        ) : viewMode === 'grid' ? (
          <div>
            <p className="text-sm text-gray-500 mb-3">{items.length} item{items.length !== 1 ? 's' : ''} found</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
              {items.map((item) => (
                <ItemCard
                  key={item._id || item.id}
                  item={item}
                  onClaimClick={(it) => setSelectedClaimItem(it)}
                />
              ))}
            </div>
          </div>
        ) : (
          <div className="bg-white border border-gray-200 rounded-lg p-4">
            <p className="text-sm font-medium text-gray-700 mb-3">
              🗺️ Map View — {items.length} pins &nbsp;
              <span className="text-xs text-gray-400">(🔴 Lost · 🟢 Found)</span>
            </p>
            <SimpleMap
              readOnly={true}
              markers={items}
              height="500px"
              zoom={nearMeActive ? 13 : 12}
              externalCenter={nearMeActive && userCoords ? userCoords : null}
            />
          </div>
        )}
      </div>

      <ClaimModal
        item={selectedClaimItem}
        isOpen={!!selectedClaimItem}
        onClose={() => setSelectedClaimItem(null)}
        onSuccess={fetchFeedItems}
      />
    </div>
  );
};

export default FeedPage;
