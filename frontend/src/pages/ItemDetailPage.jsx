import React, { useState, useEffect } from 'react';
import { useParams, useNavigate, useLocation, Link } from 'react-router-dom';
import { ArrowLeft, MapPin, Tag, Clock, User, ShieldAlert, CheckCircle, HandHelping, Share2 } from 'lucide-react';
import { getItemById } from '../api/items';
import { useAuth } from '../context/AuthContext';
import SimpleMap from '../components/SimpleMap';
import ClaimModal from '../components/ClaimModal';

export const ItemDetailPage = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const { user, isAuthenticated } = useAuth();

  const [item, setItem] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [isClaimModalOpen, setIsClaimModalOpen] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const fetchItem = async () => {
      try {
        setLoading(true);
        const data = await getItemById(id);
        if (data.success) {
          setItem(data.item);
        } else {
          setError('Item not found');
        }
      } catch (err) {
        setError(err.response?.data?.message || 'Failed to load item details');
      } finally {
        setLoading(false);
      }
    };
    fetchItem();
  }, [id]);

  if (loading) {
    return (
      <div className="min-h-[70vh] flex items-center justify-center">
        <div className="w-10 h-10 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin"></div>
      </div>
    );
  }

  if (error || !item) {
    return (
      <div className="max-w-xl mx-auto my-16 p-8 bg-white rounded-2xl border border-slate-200 text-center shadow-sm">
        <ShieldAlert className="w-12 h-12 text-rose-500 mx-auto mb-3" />
        <h2 className="text-xl font-bold text-slate-900 mb-2">Item Not Found</h2>
        <p className="text-sm text-slate-500 mb-6">{error || 'This item does not exist or has been removed.'}</p>
        <button
          onClick={() => navigate('/')}
          className="px-4 py-2 bg-indigo-600 text-white rounded-xl text-sm font-semibold hover:bg-indigo-700"
        >
          Back to Feed
        </button>
      </div>
    );
  }

  const isLost = item.type === 'Lost';
  const isResolved = item.status === 'Resolved';
  const isOwner = user && (item.reportedBy?._id === user.id || item.reportedBy === user.id);

  const handleClaimClick = () => {
    if (!isAuthenticated) {
      // Public Read, Private Write: Redirect to login preserving location state
      navigate('/login', { state: { from: location } });
      return;
    }
    setIsClaimModalOpen(true);
  };

  const handleShare = () => {
    navigator.clipboard.writeText(window.location.href);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      {/* Top back bar */}
      <div className="flex items-center justify-between mb-6">
        <button
          onClick={() => navigate(-1)}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-indigo-600 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back</span>
        </button>

        <button
          onClick={handleShare}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white border border-slate-200 text-slate-600 hover:text-slate-900 rounded-lg text-xs font-medium shadow-sm transition-all"
        >
          <Share2 className="w-3.5 h-3.5" />
          <span>{copied ? 'Link Copied!' : 'Share Item'}</span>
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Left Column: Image & Details */}
        <div className="lg:col-span-7 space-y-6">
          <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm">
            {item.imageUrl ? (
              <img
                src={item.imageUrl}
                alt={item.title}
                className="w-full h-80 sm:h-96 object-cover"
              />
            ) : (
              <div className="w-full h-64 bg-slate-100 flex flex-col items-center justify-center text-slate-400">
                <Tag className="w-12 h-12 stroke-1 text-slate-300 mb-2" />
                <span className="text-xs font-medium">No image provided</span>
              </div>
            )}

            <div className="p-6">
              <div className="flex flex-wrap items-center gap-2 mb-3">
                <span
                  className={`px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider ${
                    isLost ? 'bg-rose-500 text-white' : 'bg-emerald-500 text-white'
                  }`}
                >
                  {item.type}
                </span>

                <span className="px-3 py-1 rounded-full text-xs font-semibold bg-indigo-50 text-indigo-700 border border-indigo-100">
                  {item.category}
                </span>

                {isResolved ? (
                  <span className="px-3 py-1 rounded-full text-xs font-bold bg-slate-900 text-white flex items-center gap-1">
                    <CheckCircle className="w-3 h-3 text-emerald-400" />
                    Resolved
                  </span>
                ) : (
                  <span className="px-3 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-100">
                    Active Report
                  </span>
                )}
              </div>

              <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 mb-4">
                {item.title}
              </h1>

              <div className="space-y-4">
                <div>
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-1">
                    Description &amp; Identifying Details
                  </h3>
                  <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-line">
                    {item.description}
                  </p>
                </div>

                <div className="pt-4 border-t border-slate-100 grid grid-cols-2 gap-4 text-xs text-slate-500">
                  <div className="flex items-center gap-2">
                    <User className="w-4 h-4 text-slate-400" />
                    <span>Reported by: <strong className="text-slate-800">{item.reportedBy?.name || 'Community Member'}</strong></span>
                  </div>

                  <div className="flex items-center gap-2">
                    <Clock className="w-4 h-4 text-slate-400" />
                    <span>Reported on: <strong className="text-slate-800">{new Date(item.createdAt).toLocaleDateString()}</strong></span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Right Column: Location Map & Action Card */}
        <div className="lg:col-span-5 space-y-6">
          {/* Action Box */}
          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
            <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wider mb-2">
              Item Status &amp; Action
            </h3>

            {isResolved ? (
              <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 text-center">
                <CheckCircle className="w-8 h-8 text-emerald-500 mx-auto mb-2" />
                <p className="text-sm font-bold text-slate-800">This Item is Resolved</p>
                <p className="text-xs text-slate-500 mt-1">
                  The rightful owner was confirmed and the report has been closed.
                </p>
              </div>
            ) : isOwner ? (
              <div className="p-4 bg-indigo-50/50 rounded-xl border border-indigo-100">
                <p className="text-xs text-indigo-900 font-semibold mb-1">You reported this item</p>
                <p className="text-xs text-slate-600 mb-4">
                  Check your dashboard to review incoming claims from community members.
                </p>
                <Link
                  to="/dashboard"
                  className="block text-center w-full px-4 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold rounded-xl shadow transition-colors"
                >
                  Manage in Dashboard
                </Link>
              </div>
            ) : (
              <div>
                <p className="text-xs text-slate-600 mb-4 leading-relaxed">
                  {isLost
                    ? 'Did you find this item? Submit a claim with proof or details so the owner can verify and reach out.'
                    : 'Is this your lost item? Submit a claim with identifying details to claim ownership.'}
                </p>
                <button
                  onClick={handleClaimClick}
                  className="w-full flex items-center justify-center gap-2 px-5 py-3 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-bold rounded-xl shadow-md shadow-indigo-200 transition-all hover:shadow-lg"
                >
                  <HandHelping className="w-4 h-4" />
                  <span>{isLost ? 'I Found This Item' : 'Claim Ownership'}</span>
                </button>
                {!isAuthenticated && (
                  <p className="text-[11px] text-slate-400 text-center mt-2">
                    (You will be prompted to log in to complete the claim)
                  </p>
                )}
              </div>
            )}
          </div>

          {/* Map Preview */}
          <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
            <div className="flex items-center gap-2 mb-3">
              <MapPin className="w-4 h-4 text-indigo-600" />
              <h3 className="text-sm font-bold text-slate-900">
                Reported Incident Location
              </h3>
            </div>
            {item.location?.coordinates && (
              <p className="text-xs text-slate-400 mb-3">
                Coordinates: {item.location.coordinates[1].toFixed(5)}, {item.location.coordinates[0].toFixed(5)}
              </p>
            )}
            <SimpleMap
              value={item.location?.coordinates}
              readOnly={true}
              height="280px"
              zoom={14}
            />
          </div>
        </div>
      </div>

      {/* Claim Modal */}
      <ClaimModal
        item={item}
        isOpen={isClaimModalOpen}
        onClose={() => setIsClaimModalOpen(false)}
        onSuccess={() => {
          // Re-fetch item to see any updated status
          getItemById(id).then((res) => {
            if (res.success) setItem(res.item);
          });
        }}
      />
    </div>
  );
};

export default ItemDetailPage;
