import React, { useEffect, useState } from 'react';
import { MapContainer, TileLayer, CircleMarker, Popup, useMap } from 'react-leaflet';
import { Link } from 'react-router-dom';
import L from 'leaflet';
import { getMapPoints } from '../../api/complaints';
import { MapPoint, ComplaintStatus, Category } from '../../types';
import { LoadingSpinner } from '../UI/LoadingSpinner';
import { statusLabel, categoryLabel } from '../../utils/helpers';
import { MapPin, RotateCcw } from 'lucide-react';
import 'leaflet/dist/leaflet.css';

const statusColorMap: Record<string, string> = {
  pending: '#f59e0b',
  assigned: '#3b82f6',
  in_progress: '#a855f7',
  resolved: '#10b981',
  closed: '#64748b',
  rejected: '#ef4444',
};

// Default municipal center (Bangalore center)
const DEFAULT_CENTER: [number, number] = [12.9716, 77.5946];
const DEFAULT_ZOOM = 12;

interface MapUpdaterProps {
  points: MapPoint[];
}

const MapUpdater: React.FC<MapUpdaterProps> = ({ points }) => {
  const map = useMap();

  useEffect(() => {
    try {
      const valid = (points || []).filter(
        (p) => p.lat != null && p.lng != null && !isNaN(p.lat) && !isNaN(p.lng)
      );

      if (valid.length === 1) {
        map.setView([valid[0].lat, valid[0].lng], 14, { animate: true });
      } else if (valid.length > 1) {
        const bounds = L.latLngBounds(valid.map((p) => [p.lat, p.lng]));
        map.fitBounds(bounds, {
          padding: [50, 50],
          maxZoom: 15,
          animate: true,
        });
      } else {
        map.setView(DEFAULT_CENTER, DEFAULT_ZOOM, { animate: true });
      }
    } catch (e) {
      console.warn('Map bounds fit error:', e);
    }
  }, [points, map]);

  return null;
};

interface ComplaintMapProps {
  filterStatus?: string;
  filterCategory?: string;
  height?: string;
  onCountChange?: (count: number) => void;
  onClearFilters?: () => void;
}

export const ComplaintMap: React.FC<ComplaintMapProps> = ({
  filterStatus,
  filterCategory,
  height = '500px',
  onCountChange,
  onClearFilters,
}) => {
  const [points, setPoints] = useState<MapPoint[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let isMounted = true;
    const fetchPoints = async () => {
      setLoading(true);
      try {
        const data = await getMapPoints({
          status: filterStatus || undefined,
          category: filterCategory || undefined,
        });
        if (isMounted) {
          const loadedPoints = Array.isArray(data) ? data : [];
          setPoints(loadedPoints);
          if (onCountChange) {
            onCountChange(loadedPoints.length);
          }
        }
      } catch (err) {
        console.error('Failed to load map points:', err);
      } finally {
        if (isMounted) setLoading(false);
      }
    };
    fetchPoints();
    return () => {
      isMounted = false;
    };
  }, [filterStatus, filterCategory, onCountChange]);

  const validPoints = (points || []).filter(
    (p) => p.lat != null && p.lng != null && !isNaN(p.lat) && !isNaN(p.lng)
  );

  return (
    <div className="rounded-xl overflow-hidden border border-navy-700 relative" style={{ height }}>
      {loading && (
        <div className="absolute inset-0 z-[1001] flex items-center justify-center bg-navy-950/70 backdrop-blur-xs">
          <LoadingSpinner size="lg" />
        </div>
      )}

      {/* Empty State Overlay */}
      {!loading && validPoints.length === 0 && (
        <div className="absolute inset-0 z-[1000] flex flex-col items-center justify-center bg-navy-950/85 backdrop-blur-sm p-6 text-center">
          <div className="w-14 h-14 rounded-2xl bg-navy-800 border border-navy-700 text-slate-400 flex items-center justify-center mb-3 shadow-lg">
            <MapPin className="w-7 h-7 text-emerald-400" />
          </div>
          <h3 className="text-base font-bold text-white mb-1">No Matching Complaints Found</h3>
          <p className="text-xs text-slate-400 max-w-sm mb-5">
            There are no municipal complaint coordinates matching the selected status or category filters.
          </p>
          {onClearFilters && (
            <button
              onClick={onClearFilters}
              className="inline-flex items-center space-x-2 px-4 py-2 bg-emerald-500 hover:bg-emerald-600 text-white rounded-lg text-xs font-semibold shadow-md shadow-emerald-500/20 transition-all"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Clear All Filters</span>
            </button>
          )}
        </div>
      )}

      {/* Live Badge */}
      <div className="absolute top-4 right-4 z-[999] pointer-events-none">
        <div className="bg-[#0a1628]/90 backdrop-blur-md border border-navy-700 px-3 py-1.5 rounded-lg shadow-lg flex items-center space-x-2">
          <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
          <span className="text-xs font-semibold text-slate-200">
            {validPoints.length} {validPoints.length === 1 ? 'Pin' : 'Pins'} Displayed
          </span>
        </div>
      </div>

      <MapContainer
        center={DEFAULT_CENTER}
        zoom={DEFAULT_ZOOM}
        style={{ height: '100%', width: '100%' }}
        scrollWheelZoom={true}
      >
        <TileLayer
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
        />
        <MapUpdater points={validPoints} />

        {validPoints.map((point) => {
          const markerColor = statusColorMap[point.status] || '#3b82f6';
          return (
            <CircleMarker
              key={point.id}
              center={[point.lat, point.lng]}
              radius={9}
              pathOptions={{
                color: '#ffffff',
                fillColor: markerColor,
                fillOpacity: 0.9,
                weight: 2,
              }}
            >
              <Popup>
                <div className="text-navy-950 p-1 min-w-[220px]">
                  <div className="flex items-center justify-between gap-2 border-b border-slate-200 pb-1.5 mb-1.5">
                    <span className="font-mono text-xs font-bold text-slate-700">
                      #{point.complaint_id}
                    </span>
                    <span
                      className="text-[10px] uppercase font-bold px-1.5 py-0.5 rounded text-white"
                      style={{ backgroundColor: markerColor }}
                    >
                      {statusLabel(point.status as ComplaintStatus)}
                    </span>
                  </div>
                  <p className="font-semibold text-xs text-slate-900 line-clamp-2 mb-1.5">
                    {point.title}
                  </p>
                  {point.location_address && (
                    <p className="text-[11px] text-slate-500 italic mb-2 line-clamp-1">
                      📍 {point.location_address}
                    </p>
                  )}
                  <div className="flex items-center justify-between text-[11px] text-slate-600 mb-2.5">
                    <span className="font-medium bg-slate-100 px-1.5 py-0.5 rounded text-slate-700">
                      {categoryLabel(point.category as Category)}
                    </span>
                    <span className="font-medium capitalize text-slate-500">
                      {point.priority || 'Medium'}
                    </span>
                  </div>
                  <Link
                    to={`/complaints/${point.id}`}
                    className="inline-block w-full text-center py-1.5 px-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded text-xs font-semibold transition-colors shadow-sm"
                  >
                    View Complaint Record &rarr;
                  </Link>
                </div>
              </Popup>
            </CircleMarker>
          );
        })}
      </MapContainer>
    </div>
  );
};

export default ComplaintMap;
