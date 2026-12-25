import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { UploadCloud, MapPin, Tag, FileText, CheckCircle2, ShieldAlert } from 'lucide-react';
import { createItem } from '../api/items';
import SimpleMap from '../components/SimpleMap';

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

export const ReportItemPage = () => {
  const navigate = useNavigate();

  const [type, setType] = useState('Lost'); // 'Lost' or 'Found'
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('Electronics');
  const [description, setDescription] = useState('');
  const [imageFile, setImageFile] = useState(null);
  const [imagePreview, setImagePreview] = useState(null);
  const [locationCoords, setLocationCoords] = useState(null); // [lng, lat]
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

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
      setError('Please provide a title of at least 2 characters.');
      return;
    }

    if (!description.trim() || description.length < 5) {
      setError('Please provide a detailed description (min 5 characters).');
      return;
    }

    if (!locationCoords || locationCoords.length !== 2) {
      setError('Please drop a pin on the map to indicate the item location.');
      return;
    }

    try {
      setSubmitting(true);

      const formData = new FormData();
      formData.append('title', title.trim());
      formData.append('type', type);
      formData.append('category', category);
      formData.append('description', description.trim());

      // Send GeoJSON Point object as stringified JSON for multer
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

      const res = await createItem(formData);
      if (res.success) {
        navigate(`/items/${res.item._id || res.item.id}`);
      }
    } catch (err) {
      const msg =
        err.response?.data?.message ||
        (err.response?.data?.errors?.map((e) => e.message).join(', ')) ||
        'Failed to report item. Please try again.';
      setError(msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="mb-8">
        <h1 className="text-3xl font-extrabold text-slate-900 tracking-tight">
          Report an Item
        </h1>
        <p className="text-sm text-slate-500 mt-1">
          Provide identifying details and drop a pin where the item was lost or found.
        </p>
      </div>

      {error && (
        <div className="mb-6 p-4 bg-rose-50 border border-rose-200 text-rose-700 text-xs sm:text-sm rounded-xl flex items-center gap-3">
          <ShieldAlert className="w-5 h-5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-8">
        {/* Section 1: Type & Basics */}
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-6">
          <h2 className="text-base font-bold text-slate-900 uppercase tracking-wider">
            1. Item Classification
          </h2>

          {/* Type Toggle Buttons */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-2">
              Are you reporting a Lost or Found item?
            </label>
            <div className="grid grid-cols-2 gap-4">
              <button
                type="button"
                onClick={() => setType('Lost')}
                className={`py-3 px-4 rounded-xl font-bold text-sm border-2 transition-all flex items-center justify-center gap-2 ${
                  type === 'Lost'
                    ? 'border-rose-500 bg-rose-50 text-rose-700 shadow-sm'
                    : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                }`}
              >
                <span className="w-3 h-3 rounded-full bg-rose-500"></span>
                <span>I Lost an Item</span>
              </button>

              <button
                type="button"
                onClick={() => setType('Found')}
                className={`py-3 px-4 rounded-xl font-bold text-sm border-2 transition-all flex items-center justify-center gap-2 ${
                  type === 'Found'
                    ? 'border-emerald-500 bg-emerald-50 text-emerald-700 shadow-sm'
                    : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                }`}
              >
                <span className="w-3 h-3 rounded-full bg-emerald-500"></span>
                <span>I Found an Item</span>
              </button>
            </div>
          </div>

          {/* Title & Category */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                Item Title *
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Apple iPhone 15 Pro (Blue Titanium)"
                required
                className="w-full px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition-all"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                Category *
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition-all"
              >
                {categories.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Detailed Description */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
              Description &amp; Key Details *
            </label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe color, brand, condition, unique scratches, where you suspect it was misplaced or discovered..."
              rows={4}
              required
              className="w-full px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition-all"
            />
          </div>
        </div>

        {/* Section 2: Photo Upload (Cloudinary) */}
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
          <h2 className="text-base font-bold text-slate-900 uppercase tracking-wider">
            2. Photo Upload
          </h2>
          <p className="text-xs text-slate-500">
            Upload a clear photo to help community members identify the item.
          </p>

          <div className="flex flex-col sm:flex-row items-center gap-6">
            <label className="w-full sm:w-64 h-40 flex flex-col items-center justify-center border-2 border-dashed border-slate-300 hover:border-indigo-500 rounded-2xl cursor-pointer bg-slate-50 hover:bg-indigo-50/20 transition-all">
              <UploadCloud className="w-8 h-8 text-slate-400 mb-2" />
              <span className="text-xs font-semibold text-slate-700">Choose Image File</span>
              <span className="text-[10px] text-slate-400 mt-0.5">PNG, JPG, or WEBP up to 5MB</span>
              <input
                type="file"
                accept="image/*"
                onChange={handleImageChange}
                className="hidden"
              />
            </label>

            {imagePreview && (
              <div className="relative w-40 h-40 rounded-2xl overflow-hidden border border-slate-200 shadow-sm shrink-0">
                <img
                  src={imagePreview}
                  alt="Preview"
                  className="w-full h-full object-cover"
                />
                <button
                  type="button"
                  onClick={() => {
                    setImageFile(null);
                    setImagePreview(null);
                  }}
                  className="absolute top-2 right-2 px-2 py-1 bg-slate-900/80 text-white text-[10px] rounded-md backdrop-blur hover:bg-red-600 transition-colors"
                >
                  Remove
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Section 3: Interactive Location Search & Pin Drop */}
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-slate-900 uppercase tracking-wider">
                3. Incident Location (Search Address or Pin Map)
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Type an address/place name in the search box, or click anywhere on the map to set the incident pin.
              </p>
            </div>
            {locationCoords && (
              <span className="text-xs font-semibold text-emerald-700 bg-emerald-50 px-3 py-1 rounded-full border border-emerald-200">
                Pin dropped: [{locationCoords[0].toFixed(4)}, {locationCoords[1].toFixed(4)}]
              </span>
            )}
          </div>

          <SimpleMap
            value={locationCoords}
            onChange={(coords) => setLocationCoords(coords)}
            readOnly={false}
            height="380px"
          />
        </div>

        {/* Submit Bar */}
        <div className="flex items-center justify-end gap-4 pt-4">
          <button
            type="button"
            onClick={() => navigate(-1)}
            className="px-5 py-2.5 text-sm font-semibold text-slate-600 hover:text-slate-800 hover:bg-slate-100 rounded-xl transition-colors"
          >
            Cancel
          </button>

          <button
            type="submit"
            disabled={submitting}
            className="px-8 py-3 text-sm font-bold text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl shadow-md shadow-indigo-200 transition-all hover:shadow-lg disabled:opacity-50"
          >
            {submitting ? 'Publishing Report...' : `Publish ${type} Item`}
          </button>
        </div>
      </form>
    </div>
  );
};

export default ReportItemPage;
