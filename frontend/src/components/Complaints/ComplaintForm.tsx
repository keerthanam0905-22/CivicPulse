import React, { useState, useCallback } from 'react';
import { MapContainer, TileLayer, Marker, useMapEvents } from 'react-leaflet';
import { useDropzone } from 'react-dropzone';
import {
  ChevronRight, ChevronLeft, Upload, MapPin, Locate,
  CheckCircle, AlertCircle
} from 'lucide-react';
import L from 'leaflet';
import Button from '../UI/Button';
import Input from '../UI/Input';
import { createComplaint } from '../../api/complaints';
import { Category, Priority } from '../../types';
import { categoryLabel, categoryIcon } from '../../utils/helpers';
import toast from 'react-hot-toast';

// Fix leaflet default icons
delete (L.Icon.Default.prototype as any)._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
  iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
  shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
});

const categories: Category[] = [
  'road_damage', 'water_supply', 'electricity', 'sanitation',
  'public_safety', 'parks_recreation', 'noise_complaint',
  'illegal_construction', 'animal_control', 'other'
];

const priorities: Priority[] = ['low', 'medium', 'high', 'critical'];

const priorityColors: Record<Priority, string> = {
  low: 'border-slate-500 text-slate-300 hover:border-slate-400',
  medium: 'border-yellow-500/50 text-yellow-300 hover:border-yellow-400',
  high: 'border-orange-500/50 text-orange-300 hover:border-orange-400',
  critical: 'border-red-500/50 text-red-300 hover:border-red-400',
};

const prioritySelected: Record<Priority, string> = {
  low: 'bg-slate-500/20 border-slate-400 text-slate-200',
  medium: 'bg-yellow-500/20 border-yellow-400 text-yellow-200',
  high: 'bg-orange-500/20 border-orange-400 text-orange-200',
  critical: 'bg-red-500/20 border-red-400 text-red-200',
};

interface LocationPickerProps {
  onLocationSelect: (lat: number, lng: number) => void;
  position: [number, number] | null;
}

const LocationMarker: React.FC<LocationPickerProps> = ({ onLocationSelect, position }) => {
  useMapEvents({
    click(e) {
      onLocationSelect(e.latlng.lat, e.latlng.lng);
    },
  });
  return position ? <Marker position={position} /> : null;
};

interface ComplaintFormProps {
  onSuccess?: (complaintId: string) => void;
}

export const ComplaintForm: React.FC<ComplaintFormProps> = ({ onSuccess }) => {
  const [step, setStep] = useState(1);
  const [category, setCategory] = useState<Category | null>(null);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [lat, setLat] = useState<number | null>(null);
  const [lng, setLng] = useState<number | null>(null);
  const [address, setAddress] = useState('');
  const [image, setImage] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [priority, setPriority] = useState<Priority>('medium');
  const [submitting, setSubmitting] = useState(false);
  const [locating, setLocating] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const totalSteps = 5;

  const onDrop = useCallback((acceptedFiles: File[]) => {
    if (acceptedFiles[0]) {
      setImage(acceptedFiles[0]);
      setImagePreview(URL.createObjectURL(acceptedFiles[0]));
    }
  }, []);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: { 'image/*': ['.jpg', '.jpeg', '.png', '.webp'] },
    maxFiles: 1,
    maxSize: 5 * 1024 * 1024,
  });

  const validateStep = (): boolean => {
    const newErrors: Record<string, string> = {};
    if (step === 1 && !category) newErrors.category = 'Please select a category';
    if (step === 2) {
      if (!title.trim()) newErrors.title = 'Title is required';
      else if (title.length < 10) newErrors.title = 'Title must be at least 10 characters';
      if (!description.trim()) newErrors.description = 'Description is required';
      else if (description.length < 20) newErrors.description = 'Description must be at least 20 characters';
    }
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleNext = () => {
    if (validateStep()) setStep(s => s + 1);
  };

  const handleGeolocate = () => {
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLat(pos.coords.latitude);
        setLng(pos.coords.longitude);
        setLocating(false);
        toast.success('Location captured!');
      },
      () => {
        toast.error('Could not get location');
        setLocating(false);
      }
    );
  };

  const handleSubmit = async () => {
    setSubmitting(true);
    try {
      const formData = new FormData();
      formData.append('title', title);
      formData.append('description', description);
      formData.append('category', category!);
      formData.append('priority', priority);
      if (lat !== null) formData.append('location_lat', String(lat));
      if (lng !== null) formData.append('location_lng', String(lng));
      if (address) formData.append('location_address', address);
      if (image) formData.append('image', image);

      const result = await createComplaint(formData);
      toast.success(`Complaint #${result.complaint_id} submitted!`);
      if (onSuccess) {
        onSuccess(result.complaint_id);
      } else {
        window.location.href = `/complaints/${result.id}`;
      }
    } catch (err: any) {
      toast.error(err?.response?.data?.detail || 'Submission failed');
    } finally {
      setSubmitting(false);
    }
  };

  const stepTitles = ['Category', 'Details', 'Location', 'Photo', 'Review'];

  return (
    <div className="max-w-2xl mx-auto">
      {/* Step Progress */}
      <div className="flex items-center gap-2 mb-8">
        {stepTitles.map((title, i) => (
          <React.Fragment key={i}>
            <div className="flex items-center gap-2">
              <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-medium border-2 transition-all ${
                i + 1 < step
                  ? 'bg-emerald-500 border-emerald-500 text-white'
                  : i + 1 === step
                  ? 'border-emerald-500 text-emerald-400'
                  : 'border-navy-600 text-slate-500'
              }`}>
                {i + 1 < step ? <CheckCircle className="w-4 h-4" /> : i + 1}
              </div>
              <span className={`text-sm hidden sm:block ${i + 1 === step ? 'text-white' : 'text-slate-500'}`}>
                {title}
              </span>
            </div>
            {i < stepTitles.length - 1 && (
              <div className={`flex-1 h-0.5 ${i + 1 < step ? 'bg-emerald-500' : 'bg-navy-700'}`} />
            )}
          </React.Fragment>
        ))}
      </div>

      {/* Step 1: Category */}
      {step === 1 && (
        <div>
          <h2 className="text-xl font-semibold text-white mb-2">What type of issue is it?</h2>
          <p className="text-slate-400 text-sm mb-6">Select the category that best describes your complaint.</p>
          {errors.category && (
            <div className="flex items-center gap-2 text-red-400 text-sm mb-4 bg-red-400/10 rounded-lg px-3 py-2">
              <AlertCircle className="w-4 h-4" /> {errors.category}
            </div>
          )}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            {categories.map((cat) => (
              <button
                key={cat}
                onClick={() => { setCategory(cat); setErrors({}); }}
                className={`p-4 rounded-xl border-2 text-left transition-all ${
                  category === cat
                    ? 'bg-emerald-500/10 border-emerald-500 text-emerald-400'
                    : 'bg-navy-700/30 border-navy-600 text-slate-300 hover:border-navy-500 hover:bg-navy-700/50'
                }`}
              >
                <div className="text-2xl mb-2">{categoryIcon(cat)}</div>
                <div className="text-sm font-medium">{categoryLabel(cat)}</div>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Step 2: Title + Description */}
      {step === 2 && (
        <div className="space-y-5">
          <div>
            <h2 className="text-xl font-semibold text-white mb-2">Describe the issue</h2>
            <p className="text-slate-400 text-sm mb-6">Give a clear title and detailed description.</p>
          </div>
          <Input
            label="Title"
            value={title}
            onChange={e => { setTitle(e.target.value); setErrors({}); }}
            placeholder="Brief description of the issue..."
            error={errors.title}
          />
          <div>
            <label className="block text-sm font-medium text-slate-300 mb-1.5">Description</label>
            <textarea
              value={description}
              onChange={e => { setDescription(e.target.value); setErrors({}); }}
              rows={5}
              placeholder="Provide as much detail as possible. When did this happen? How severe is it?"
              className={`w-full bg-navy-800 border ${errors.description ? 'border-red-500' : 'border-navy-600'} rounded-lg text-white placeholder-slate-500 focus:outline-none focus:ring-2 ${errors.description ? 'focus:ring-red-500' : 'focus:ring-emerald-500'} focus:border-transparent transition-all py-2.5 px-4 resize-none`}
            />
            {errors.description && <p className="mt-1.5 text-sm text-red-400">{errors.description}</p>}
            <p className="text-xs text-slate-500 mt-1">{description.length} / 1000 characters</p>
          </div>
        </div>
      )}

      {/* Step 3: Location */}
      {step === 3 && (
        <div className="space-y-4">
          <div>
            <h2 className="text-xl font-semibold text-white mb-2">Where is the issue?</h2>
            <p className="text-slate-400 text-sm mb-4">Click on the map or use your current location.</p>
          </div>

          <div className="flex gap-2">
            <Button size="sm" variant="secondary" icon={<Locate className="w-4 h-4" />} onClick={handleGeolocate} loading={locating}>
              Use My Location
            </Button>
          </div>

          <div className="rounded-xl overflow-hidden border border-navy-700 h-64">
            <MapContainer
              center={lat && lng ? [lat, lng] : [20.5937, 78.9629]}
              zoom={lat && lng ? 15 : 5}
              style={{ height: '100%', width: '100%' }}
            >
              <TileLayer
                url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                attribution='&copy; OpenStreetMap contributors'
              />
              <LocationMarker
                onLocationSelect={(la, lg) => { setLat(la); setLng(lg); }}
                position={lat && lng ? [lat, lng] : null}
              />
            </MapContainer>
          </div>

          {lat && lng && (
            <p className="text-sm text-emerald-400 flex items-center gap-1">
              <MapPin className="w-4 h-4" />
              {lat.toFixed(6)}, {lng.toFixed(6)}
            </p>
          )}

          <Input
            label="Address (optional)"
            value={address}
            onChange={e => setAddress(e.target.value)}
            placeholder="Enter address or landmark..."
            icon={<MapPin className="w-4 h-4" />}
          />
        </div>
      )}

      {/* Step 4: Image Upload */}
      {step === 4 && (
        <div className="space-y-4">
          <div>
            <h2 className="text-xl font-semibold text-white mb-2">Add a photo (optional)</h2>
            <p className="text-slate-400 text-sm mb-4">A photo helps us understand the issue better.</p>
          </div>

          <div
            {...getRootProps()}
            className={`border-2 border-dashed rounded-xl p-8 text-center cursor-pointer transition-all ${
              isDragActive
                ? 'border-emerald-500 bg-emerald-500/10'
                : 'border-navy-600 hover:border-navy-500 bg-navy-700/20'
            }`}
          >
            <input {...getInputProps()} />
            {imagePreview ? (
              <div>
                <img src={imagePreview} alt="Preview" className="max-h-48 mx-auto rounded-lg mb-3 object-cover" />
                <p className="text-sm text-slate-400">{image?.name}</p>
                <button
                  onClick={(e) => { e.stopPropagation(); setImage(null); setImagePreview(null); }}
                  className="mt-2 text-sm text-red-400 hover:text-red-300"
                >
                  Remove
                </button>
              </div>
            ) : (
              <div>
                <Upload className="w-10 h-10 text-slate-500 mx-auto mb-3" />
                <p className="text-slate-300 font-medium">Drop image here or click to browse</p>
                <p className="text-slate-500 text-sm mt-1">JPG, PNG, WebP — max 5MB</p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Step 5: Priority + Review */}
      {step === 5 && (
        <div className="space-y-6">
          <div>
            <h2 className="text-xl font-semibold text-white mb-2">Review & Submit</h2>
            <p className="text-slate-400 text-sm mb-4">Set priority and confirm your complaint.</p>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-300 mb-3">Priority Level</label>
            <div className="grid grid-cols-2 gap-3">
              {priorities.map((p) => (
                <button
                  key={p}
                  onClick={() => setPriority(p)}
                  className={`p-3 rounded-xl border-2 text-sm font-medium capitalize transition-all ${
                    priority === p ? prioritySelected[p] : `${priorityColors[p]} bg-transparent`
                  }`}
                >
                  {p}
                </button>
              ))}
            </div>
          </div>

          <div className="bg-navy-700/30 rounded-xl p-5 space-y-3">
            <h3 className="text-sm font-semibold text-slate-300 uppercase tracking-wider">Summary</h3>
            <SummaryRow label="Category" value={`${categoryIcon(category!)} ${categoryLabel(category!)}`} />
            <SummaryRow label="Title" value={title} />
            <SummaryRow label="Priority" value={priority} />
            <SummaryRow label="Location" value={lat && lng ? `${lat.toFixed(4)}, ${lng.toFixed(4)}` : 'Not set'} />
            <SummaryRow label="Address" value={address || 'Not provided'} />
            <SummaryRow label="Photo" value={image ? image.name : 'None'} />
          </div>
        </div>
      )}

      {/* Navigation */}
      <div className="flex justify-between mt-8">
        {step > 1 ? (
          <Button variant="secondary" icon={<ChevronLeft className="w-4 h-4" />} onClick={() => setStep(s => s - 1)}>
            Back
          </Button>
        ) : <div />}
        {step < totalSteps ? (
          <Button onClick={handleNext} icon={<ChevronRight className="w-4 h-4" />}>
            Next
          </Button>
        ) : (
          <Button onClick={handleSubmit} loading={submitting}>
            Submit Complaint
          </Button>
        )}
      </div>
    </div>
  );
};

const SummaryRow: React.FC<{ label: string; value: string }> = ({ label, value }) => (
  <div className="flex justify-between text-sm">
    <span className="text-slate-500">{label}</span>
    <span className="text-slate-200 font-medium max-w-[60%] text-right">{value}</span>
  </div>
);

export default ComplaintForm;
