import React, { useState, useCallback, useEffect } from 'react';
import { MapContainer, TileLayer, Marker, useMapEvents } from 'react-leaflet';
import { useDropzone } from 'react-dropzone';
import {
  ChevronRight, ChevronLeft, Upload, MapPin, Locate,
  CheckCircle, AlertCircle, Film, Image as ImageIcon, Trash2,
  Copy, ExternalLink, Loader2
} from 'lucide-react';
import L from 'leaflet';
import Button from '../UI/Button';
import Input from '../UI/Input';
import { createComplaint, checkDuplicate } from '../../api/complaints';
import { Category, Priority, DuplicateCheckResult } from '../../types';
import { categoryLabel, categoryIcon, formatFileSize } from '../../utils/helpers';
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

interface UploadItem {
  id: string;
  file: File;
  previewUrl: string;
  type: 'image' | 'video';
}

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
  const [mediaList, setMediaList] = useState<UploadItem[]>([]);
  const [priority, setPriority] = useState<Priority>('medium');
  const [submitting, setSubmitting] = useState(false);
  const [locating, setLocating] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  // Duplicate detection & confirmation flow
  const [checkingDuplicates, setCheckingDuplicates] = useState(false);
  const [duplicateWarning, setDuplicateWarning] = useState<DuplicateCheckResult | null>(null);
  const [duplicateConfirmed, setDuplicateConfirmed] = useState(false);

  // Upload Progress & Processing Status
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const [processingStatus, setProcessingStatus] = useState<string | null>(null);

  const totalSteps = 5;

  const onDrop = useCallback((acceptedFiles: File[]) => {
    const maxFiles = 5;
    const currentCount = mediaList.length;
    if (currentCount + acceptedFiles.length > maxFiles) {
      toast.error(`You can attach up to ${maxFiles} files in total.`);
      return;
    }

    const newItems: UploadItem[] = [];
    for (const file of acceptedFiles) {
      const isVideo = file.type.startsWith('video/') || /\.(mp4|webm|mov)$/i.test(file.name);
      const isImage = file.type.startsWith('image/') || /\.(jpg|jpeg|png|webp)$/i.test(file.name);

      if (!isImage && !isVideo) {
        toast.error(`'${file.name}' is not an accepted image or video format.`);
        continue;
      }

      if (isImage && file.size > 15 * 1024 * 1024) {
        toast.error(`'${file.name}' exceeds the 15 MB limit for images.`);
        continue;
      }

      if (isVideo && file.size > 100 * 1024 * 1024) {
        toast.error(`'${file.name}' exceeds the 100 MB limit for videos.`);
        continue;
      }

      newItems.push({
        id: `${file.name}-${Date.now()}-${Math.random()}`,
        file,
        previewUrl: URL.createObjectURL(file),
        type: isVideo ? 'video' : 'image',
      });
    }

    setMediaList((prev) => [...prev, ...newItems]);
  }, [mediaList]);

  const removeMedia = (id: string) => {
    setMediaList((prev) => {
      const item = prev.find((m) => m.id === id);
      if (item) URL.revokeObjectURL(item.previewUrl);
      return prev.filter((m) => m.id !== id);
    });
  };

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: {
      'image/*': ['.jpg', '.jpeg', '.png', '.webp'],
      'video/*': ['.mp4', '.webm', '.mov'],
    },
    maxFiles: 5,
  });

  const runDuplicateCheck = async () => {
    if (!category || !title.trim() || lat === null || lng === null) return;
    setCheckingDuplicates(true);
    try {
      const res = await checkDuplicate({
        title,
        description,
        category,
        location_lat: lat,
        location_lng: lng,
      });
      if (res.is_duplicate && res.matching_complaint) {
        setDuplicateWarning(res);
      } else {
        setDuplicateWarning(null);
      }
    } catch {
      // Non-blocking duplicate pre-check
    } finally {
      setCheckingDuplicates(false);
    }
  };

  const validateStep = (): boolean => {
    const newErrors: Record<string, string> = {};
    if (step === 1 && !category) newErrors.category = 'Please select a category';
    if (step === 2) {
      if (!title.trim()) newErrors.title = 'Title is required';
      else if (title.length < 5) newErrors.title = 'Title must be at least 5 characters';
      if (!description.trim()) newErrors.description = 'Description is required';
      else if (description.length < 10) newErrors.description = 'Description must be at least 10 characters';
    }
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleNext = async () => {
    if (!validateStep()) return;

    // Trigger duplicate check when leaving location step
    if (step === 3) {
      await runDuplicateCheck();
    }
    setStep((s) => s + 1);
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
    setUploadProgress(0);
    setProcessingStatus('Uploading evidence media...');

    try {
      const formData = new FormData();
      formData.append('title', title);
      formData.append('description', description);
      formData.append('category', category!);
      formData.append('priority', priority);
      if (lat !== null) formData.append('location_lat', String(lat));
      if (lng !== null) formData.append('location_lng', String(lng));
      if (address) formData.append('location_address', address);

      // Append multiple media files
      mediaList.forEach((item) => {
        formData.append('media_files', item.file);
      });

      const result = await createComplaint(formData, (progressEvent) => {
        if (progressEvent.total) {
          const percent = Math.round((progressEvent.loaded * 100) / progressEvent.total);
          setUploadProgress(percent);
          if (percent >= 100) {
            setProcessingStatus('Optimizing media: WebP conversion, video poster generation & duplicate indexing...');
          }
        }
      });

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
      setUploadProgress(null);
      setProcessingStatus(null);
    }
  };

  const stepTitles = ['Category', 'Details', 'Location', 'Evidence', 'Review'];

  return (
    <div className="max-w-2xl mx-auto">
      {/* Step Progress */}
      <div className="flex items-center gap-2 mb-8">
        {stepTitles.map((st, i) => (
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
                {st}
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
            onChange={(e) => { setTitle(e.target.value); setErrors({}); }}
            placeholder="Brief description of the issue..."
            error={errors.title}
          />
          <div>
            <label className="block text-sm font-medium text-slate-300 mb-1.5">Description</label>
            <textarea
              value={description}
              onChange={(e) => { setDescription(e.target.value); setErrors({}); }}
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
            onChange={(e) => setAddress(e.target.value)}
            placeholder="Enter address or landmark..."
            icon={<MapPin className="w-4 h-4" />}
          />
        </div>
      )}

      {/* Step 4: Multi-Media Evidence */}
      {step === 4 && (
        <div className="space-y-4">
          <div>
            <h2 className="text-xl font-semibold text-white mb-2">Attach Evidence (Photos & Videos)</h2>
            <p className="text-slate-400 text-sm mb-4">
              Add up to 5 photos or video clips. High-resolution images are automatically converted to fast WebP formats with video playback posters.
            </p>
          </div>

          <div
            {...getRootProps()}
            className={`border-2 border-dashed rounded-xl p-6 text-center cursor-pointer transition-all ${
              isDragActive
                ? 'border-emerald-500 bg-emerald-500/10'
                : 'border-navy-600 hover:border-navy-500 bg-navy-700/20'
            }`}
          >
            <input {...getInputProps()} />
            <Upload className="w-8 h-8 text-slate-500 mx-auto mb-2" />
            <p className="text-slate-300 font-medium text-sm">
              Drop images or videos here, or click to browse
            </p>
            <p className="text-slate-500 text-xs mt-1">
              JPEG, PNG, WebP (max 15MB) • MP4, WebM, MOV (max 100MB) • Up to 5 files
            </p>
          </div>

          {/* Attached Media Cards */}
          {mediaList.length > 0 && (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 pt-2">
              {mediaList.map((item) => (
                <div
                  key={item.id}
                  className="relative group rounded-xl overflow-hidden border border-navy-700 bg-navy-800/80 p-2 space-y-1.5"
                >
                  <div className="relative h-28 w-full rounded-lg overflow-hidden bg-navy-950 flex items-center justify-center">
                    {item.type === 'video' ? (
                      <div className="relative w-full h-full flex items-center justify-center bg-navy-900">
                        <video src={item.previewUrl} className="max-h-full max-w-full object-cover" />
                        <div className="absolute inset-0 bg-black/40 flex items-center justify-center">
                          <Film className="w-6 h-6 text-emerald-400" />
                        </div>
                      </div>
                    ) : (
                      <img src={item.previewUrl} alt="Preview" className="h-full w-full object-cover" />
                    )}
                    <button
                      type="button"
                      onClick={() => removeMedia(item.id)}
                      className="absolute top-1.5 right-1.5 p-1 bg-red-600/80 hover:bg-red-600 text-white rounded-md shadow-sm transition-opacity opacity-90 group-hover:opacity-100"
                      title="Remove evidence"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-slate-400 px-1 truncate">
                    <span className="truncate max-w-[90px]">{item.file.name}</span>
                    <span className="text-slate-500 text-[10px]">{formatFileSize(item.file.size)}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Step 5: Review & Smart Duplicate Confirmation */}
      {step === 5 && (
        <div className="space-y-6">
          <div>
            <h2 className="text-xl font-semibold text-white mb-2">Review & Submit</h2>
            <p className="text-slate-400 text-sm mb-4">Set priority and review your case details.</p>
          </div>

          {/* Duplicate Detection Alert & Confirmation Flow */}
          {checkingDuplicates ? (
            <div className="p-3 bg-navy-800/80 rounded-xl border border-navy-700 flex items-center gap-2 text-xs text-slate-400">
              <Loader2 className="w-4 h-4 text-emerald-400 animate-spin" />
              <span>Scanning area for related community reports...</span>
            </div>
          ) : duplicateWarning && duplicateWarning.matching_complaint && (
            <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/40 text-amber-200 text-xs space-y-3 shadow-lg shadow-amber-500/5 animate-fade-in">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-2 font-bold text-amber-300 text-sm">
                  <Copy className="w-4 h-4 text-amber-400" />
                  <span>SIMILAR CIVIC REPORT DETECTED NEARBY</span>
                </div>
                <span className="px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 text-[11px] font-bold border border-amber-500/30">
                  {Math.round((duplicateWarning.duplicate_confidence || 0.7) * 100)}% Match
                </span>
              </div>

              <p className="text-slate-300 leading-relaxed">
                Another citizen has already reported a similar issue within 150m:
              </p>

              <div className="p-3 bg-navy-950/80 rounded-lg border border-navy-700/80 space-y-1">
                <div className="flex justify-between items-center text-xs">
                  <span className="font-mono text-emerald-400 font-bold">
                    #{duplicateWarning.matching_complaint.complaint_id}
                  </span>
                  <span className="text-[10px] text-slate-400 capitalize">
                    Status: {duplicateWarning.matching_complaint.status}
                  </span>
                </div>
                <p className="font-semibold text-white text-xs">{duplicateWarning.matching_complaint.title}</p>
                <p className="text-[11px] text-slate-400 truncate">
                  {duplicateWarning.matching_complaint.location_address || 'Same vicinity'}
                </p>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-amber-500/20">
                <p className="text-[11px] text-slate-400">
                  You can proceed with filing your own report to provide supplementary evidence. City engineers can group both under one Master Issue.
                </p>
                <button
                  type="button"
                  onClick={() => setDuplicateConfirmed(true)}
                  className={`text-xs px-3 py-1.5 rounded-lg font-bold transition-all ${
                    duplicateConfirmed
                      ? 'bg-emerald-600 text-white'
                      : 'bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 border border-amber-500/40'
                  }`}
                >
                  {duplicateConfirmed ? '✓ Confirmed (Filing Independent Case)' : 'Acknowledge & File My Case'}
                </button>
              </div>
            </div>
          )}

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
            <SummaryRow
              label="Evidence Attachments"
              value={mediaList.length > 0 ? `${mediaList.length} file(s) attached` : 'None'}
            />
          </div>

          {/* Upload Progress Bar */}
          {submitting && (
            <div className="space-y-2 p-4 bg-navy-800/80 rounded-xl border border-navy-700">
              <div className="flex items-center justify-between text-xs">
                <span className="text-emerald-400 font-medium">{processingStatus}</span>
                {uploadProgress !== null && <span className="text-slate-400 font-mono">{uploadProgress}%</span>}
              </div>
              <div className="w-full bg-navy-950 rounded-full h-2 overflow-hidden border border-navy-700">
                <div
                  className="bg-emerald-500 h-full transition-all duration-300"
                  style={{ width: `${uploadProgress ?? 100}%` }}
                />
              </div>
            </div>
          )}
        </div>
      )}

      {/* Navigation */}
      <div className="flex justify-between mt-8">
        {step > 1 ? (
          <Button
            variant="secondary"
            disabled={submitting}
            icon={<ChevronLeft className="w-4 h-4" />}
            onClick={() => setStep((s) => s - 1)}
          >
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
