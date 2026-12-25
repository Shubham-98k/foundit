import React, { useState, useEffect } from 'react';
import { X, Save, UploadCloud, MapPin, ShieldAlert, CheckCircle2 } from 'lucide-react';
import { updateItem } from '../api/items';
import SimpleMap from './SimpleMap';

const categories = [
  'Electronics',
  'Wallets & Bags',
  'Keys',
  'Pets',
  'Documents',
  'Clothing & Accessories',
  'Jewelry',
  'Other',
];

export const EditItemModal = ({ item, isOpen, onClose, onSuccess }) => {
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('Electronics');
  const [type, setType] = useState('Lost');
  const [status, setStatus] = useState('Active');
  const [description, setDescription] = useState('');
  const [locationCoords, setLocationCoords] = useState(null); // [lng, lat]
  const [imageFile, setImageFile] = useState(null);
  const [imagePreview, setImagePreview] = useState(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);

  useEffect(() => {
    if (item) {
      setTitle(item.title || '');
      setCategory(item.category || 'Electronics');
      setType(item.type || 'Lost');
      setStatus(item.status || 'Active');
      setDescription(item.description || '');
      setLocationCoords(item.location?.coordinates || null);
      setImagePreview(item.imageUrl || null);
      setImageFile(null);
      setError('');
      setSuccess(false);
    }
  }, [item]);

  if (!isOpen || !item) return null;

  const handleImageChange = (e) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size > 5 * 1024 * 1024) {
        setError('Image file is too large. Max size is 5MB.');
        return;
      }
      setImageFile(file);
      setImagePreview(URL.createObjectURL(file));
      setError('');
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!title.trim() || title.length < 2) {
      setError('Please provide a title with at least 2 characters.');
      return;
    }

    if (!description.trim() || description.length < 5) {
      setError('Please provide a detailed description (min. 5 characters).');
      return;
    }

    if (!locationCoords || locationCoords.length !== 2) {
      setError('Please specify a location by dropping a pin on the map.');
      return;
    }

    try {
      setSaving(true);
      const formData = new FormData();
      formData.append('title', title.trim());
      formData.append('category', category);
      formData.append('type', type);
      formData.append('status', status);
      formData.append('description', description.trim());
      formData.append(
        'location',
        JSON.stringify({
          type: 'Point',
          coordinates: locationCoords,
        })
      );

      if (imageFile) {
        formData.append('image', imageFile);
      }

      const res = await updateItem(item._id || item.id, formData, true);
      if (res.success) {
        setSuccess(true);
        setTimeout(() => {
          setSuccess(false);
          onClose();
          if (onSuccess) onSuccess(res.item);
        }, 1200);
      }
    } catch (err) {
      setError(
        err.response?.data?.message ||
        (err.response?.data?.errors?.map((e) => e.message).join(', ')) ||
        'Failed to update item.'
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm overflow-y-auto animate-fadeIn">
      <div className="bg-white rounded-3xl max-w-2xl w-full p-6 sm:p-8 shadow-2xl border border-slate-100 relative my-8 max-h-[90vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between pb-4 border-b border-slate-100 shrink-0">
          <div>
            <h3 className="text-xl font-extrabold text-slate-900">
              Edit Reported Item
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Update item details, status, photo, or incident map pin location.
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-2 text-slate-400 hover:text-slate-600 rounded-xl hover:bg-slate-100 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Form Body */}
        <div className="overflow-y-auto pr-1 py-4 flex-1">
          {error && (
            <div className="mb-4 p-3.5 bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-xl flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {success ? (
            <div className="py-12 text-center text-emerald-600">
              <CheckCircle2 className="w-12 h-12 mx-auto mb-2 text-emerald-500 animate-bounce" />
              <p className="text-base font-bold">Item Updated Successfully!</p>
              <p className="text-xs text-slate-500 mt-1">Changes have been saved to the database.</p>
            </div>
          ) : (
            <form id="edit-item-form" onSubmit={handleSubmit} className="space-y-5">
              {/* Type & Status Selectors */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                    Item Type
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setType('Lost')}
                      className={`py-2 px-3 rounded-xl text-xs font-bold border transition-all ${
                        type === 'Lost'
                          ? 'border-rose-500 bg-rose-50 text-rose-700 shadow-sm'
                          : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      Lost
                    </button>
                    <button
                      type="button"
                      onClick={() => setType('Found')}
                      className={`py-2 px-3 rounded-xl text-xs font-bold border transition-all ${
                        type === 'Found'
                          ? 'border-emerald-500 bg-emerald-50 text-emerald-700 shadow-sm'
                          : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      Found
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                    Resolution Status
                  </label>
                  <select
                    value={status}
                    onChange={(e) => setStatus(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-xs font-bold bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  >
                    <option value="Active">Active (Visible in Public Feed)</option>
                    <option value="Resolved">Resolved (Reunited / Closed)</option>
                  </select>
                </div>
              </div>

              {/* Title & Category */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                    Title *
                  </label>
                  <input
                    type="text"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    required
                    className="w-full px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-all"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                    Category *
                  </label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-all"
                  >
                    {categories.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Description */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                  Description *
                </label>
                <textarea
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  rows={3}
                  required
                  className="w-full px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-all"
                />
              </div>

              {/* Image Upload / Replacement */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                  Photo (Upload to replace current image)
                </label>
                <div className="flex items-center gap-4">
                  {imagePreview && (
                    <div className="w-20 h-20 rounded-xl overflow-hidden border border-slate-200 shrink-0 shadow-sm">
                      <img
                        src={imagePreview}
                        alt="Item Preview"
                        className="w-full h-full object-cover"
                      />
                    </div>
                  )}
                  <label className="flex-1 py-3 px-4 border-2 border-dashed border-slate-300 hover:border-indigo-500 rounded-xl cursor-pointer bg-slate-50 hover:bg-indigo-50/20 text-center transition-all">
                    <span className="text-xs font-semibold text-slate-700">Choose new photo</span>
                    <span className="block text-[10px] text-slate-400 mt-0.5">JPEG, PNG, WebP (Max 5MB)</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleImageChange}
                      className="hidden"
                    />
                  </label>
                </div>
              </div>

              {/* Location Map Pin Update */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-semibold text-slate-700 uppercase tracking-wider flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5 text-indigo-600" />
                    <span>Incident Location (Search address or click map)</span>
                  </label>
                  {locationCoords && (
                    <span className="text-[11px] text-indigo-600 font-mono">
                      {locationCoords[1].toFixed(4)}, {locationCoords[0].toFixed(4)}
                    </span>
                  )}
                </div>
                <SimpleMap
                  value={locationCoords}
                  onChange={(coords) => setLocationCoords(coords)}
                  readOnly={false}
                  height="260px"
                />
              </div>
            </form>
          )}
        </div>

        {/* Footer Buttons */}
        {!success && (
          <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100 shrink-0">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold text-slate-600 hover:text-slate-800 hover:bg-slate-100 rounded-xl transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="edit-item-form"
              disabled={saving}
              className="flex items-center gap-1.5 px-6 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold rounded-xl shadow-md shadow-indigo-200 transition-all disabled:opacity-50"
            >
              <Save className="w-3.5 h-3.5" />
              <span>{saving ? 'Saving Changes...' : 'Save Changes'}</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

export default EditItemModal;
