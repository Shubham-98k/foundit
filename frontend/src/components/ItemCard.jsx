import React from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export const ItemCard = ({ item, onClaimClick }) => {
  const { user, isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const isLost = item.type === 'Lost';
  const isResolved = item.status === 'Resolved';
  const isOwner = user && (item.reportedBy?._id === user.id || item.reportedBy === user.id);

  const handleClaim = (e) => {
    e.preventDefault();
    if (!isAuthenticated) {
      navigate('/login', { state: { from: location } });
      return;
    }
    if (onClaimClick) onClaimClick(item);
  };

  let distanceText = null;
  if (item.distance !== undefined) {
    distanceText = `${(item.distance / 1609.344).toFixed(1)} mi away`;
  }

  return (
    <div className="bg-white border border-gray-200 rounded-lg overflow-hidden flex flex-col hover:border-gray-300 transition-colors">
      {/* Image */}
      <div className="relative bg-gray-100" style={{ aspectRatio: '16/10' }}>
        {item.imageUrl ? (
          <img src={item.imageUrl} alt={item.title} className="w-full h-full object-cover" />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-gray-400 text-sm">
            No photo
          </div>
        )}

        {/* Type badge */}
        <span
          className={`absolute top-2 left-2 px-2 py-0.5 text-xs font-bold rounded text-white ${
            isLost ? 'bg-red-500' : 'bg-green-500'
          }`}
        >
          {item.type}
        </span>

        {isResolved && (
          <span className="absolute top-2 right-2 px-2 py-0.5 text-xs font-bold rounded bg-gray-800 text-white">
            Resolved
          </span>
        )}

        {distanceText && (
          <span className="absolute bottom-2 right-2 px-2 py-0.5 text-xs rounded bg-black/70 text-white">
            📍 {distanceText}
          </span>
        )}
      </div>

      {/* Body */}
      <div className="p-4 flex flex-col flex-1">
        <div className="flex items-center gap-2 text-xs text-gray-500 mb-1">
          <span className="bg-gray-100 px-2 py-0.5 rounded text-gray-600">{item.category}</span>
          <span>•</span>
          <span>{new Date(item.createdAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}</span>
        </div>

        <Link
          to={`/items/${item._id || item.id}`}
          className="font-semibold text-gray-900 hover:text-blue-600 line-clamp-1 mb-1 text-sm"
        >
          {item.title}
        </Link>

        <p className="text-xs text-gray-600 line-clamp-2 mb-3 flex-1">{item.description}</p>

        <div className="text-xs text-gray-500 mb-3 border-t border-gray-100 pt-2 flex justify-between">
          <span>By: {item.reportedBy?.name || 'Anonymous'}</span>
          {item.location?.coordinates && (
            <span>📍 {item.location.coordinates[1].toFixed(2)}, {item.location.coordinates[0].toFixed(2)}</span>
          )}
        </div>

        {/* Actions */}
        <div className="flex gap-2">
          <Link
            to={`/items/${item._id || item.id}`}
            className="flex-1 text-center py-1.5 text-xs font-medium border border-gray-300 rounded hover:bg-gray-50 text-gray-700"
          >
            Details
          </Link>

          {!isResolved && !isOwner && (
            <button
              onClick={handleClaim}
              className="flex-1 py-1.5 text-xs font-medium bg-blue-600 text-white rounded hover:bg-blue-700"
            >
              Claim
            </button>
          )}

          {isOwner && (
            <Link
              to="/dashboard"
              className="flex-1 text-center py-1.5 text-xs font-medium bg-gray-100 text-gray-700 rounded hover:bg-gray-200"
            >
              Manage
            </Link>
          )}

          {isResolved && !isOwner && (
            <span className="flex-1 text-center py-1.5 text-xs text-gray-400 border border-gray-200 rounded">
              Closed
            </span>
          )}
        </div>
      </div>
    </div>
  );
};

export default ItemCard;
