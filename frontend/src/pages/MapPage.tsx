import React, { useState, useCallback } from 'react';
import { ComplaintMap } from '../components/Map/ComplaintMap';
import { Select } from '../components/UI/Select';
import { Card } from '../components/UI/Card';
import { Button } from '../components/UI/Button';
import { MapPin, RotateCcw, Filter } from 'lucide-react';

export const MapPage: React.FC = () => {
  const [filterStatus, setFilterStatus] = useState('');
  const [filterCategory, setFilterCategory] = useState('');
  const [visibleCount, setVisibleCount] = useState<number | null>(null);

  const handleClearFilters = useCallback(() => {
    setFilterStatus('');
    setFilterCategory('');
  }, []);

  const hasActiveFilters = Boolean(filterStatus || filterCategory);

  return (
    <div className="space-y-4 animate-fade-in">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="flex items-center space-x-2 text-xs font-semibold text-emerald-400 mb-1">
            <MapPin className="w-3.5 h-3.5" />
            <span>GEOSPATIAL INTELLIGENCE</span>
          </div>
          <h1 className="text-2xl font-black text-white">Live Municipal Geospatial Map</h1>
          <p className="text-xs text-slate-400">
            Real-time interactive Leaflet GIS map with status-coded pins, dynamic filtering, and citizen report popups.
          </p>
        </div>

        {/* Filter controls */}
        <div className="flex flex-wrap items-center gap-3 bg-[#0a1628] p-2.5 rounded-xl border border-navy-700 shadow-lg">
          <div className="flex items-center space-x-2 text-xs text-slate-400 px-1 font-medium">
            <Filter className="w-3.5 h-3.5 text-emerald-400" />
            <span>Filters:</span>
          </div>

          <div className="w-40">
            <Select
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value)}
              placeholder="All Statuses"
              options={[
                { value: 'pending', label: 'Pending' },
                { value: 'assigned', label: 'Assigned' },
                { value: 'in_progress', label: 'In Progress' },
                { value: 'resolved', label: 'Resolved' },
              ]}
            />
          </div>

          <div className="w-48">
            <Select
              value={filterCategory}
              onChange={(e) => setFilterCategory(e.target.value)}
              placeholder="All Categories"
              options={[
                { value: 'water_supply', label: 'Water Supply' },
                { value: 'electricity', label: 'Electricity' },
                { value: 'sanitation', label: 'Sanitation' },
                { value: 'public_safety', label: 'Public Safety' },
                { value: 'road_damage', label: 'Roads & Infrastructure' },
                { value: 'parks_recreation', label: 'Parks & Recreation' },
              ]}
            />
          </div>

          {hasActiveFilters && (
            <Button
              variant="outline"
              size="sm"
              onClick={handleClearFilters}
              icon={<RotateCcw className="w-3.5 h-3.5 text-emerald-400" />}
              className="text-xs text-emerald-300 border-emerald-500/30 hover:bg-emerald-500/10"
            >
              Clear Filters
            </Button>
          )}

          {visibleCount !== null && (
            <div className="px-3 py-1.5 rounded-lg bg-navy-800/90 border border-navy-700 text-xs font-semibold text-slate-300 ml-auto flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-emerald-400"></span>
              <span>
                <strong className="text-emerald-400">{visibleCount}</strong> complaints visible
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Map Legend */}
      <div className="flex flex-wrap items-center justify-between gap-4 text-xs bg-[#0a1628] p-3 rounded-xl border border-navy-700/80">
        <div className="flex flex-wrap items-center gap-4">
          <span className="text-slate-400 font-semibold uppercase text-[10px] tracking-wider">Legend:</span>
          <div className="flex items-center space-x-1.5">
            <span className="w-3 h-3 rounded-full bg-[#f59e0b] shadow-sm"></span>
            <span className="text-slate-300">Pending</span>
          </div>
          <div className="flex items-center space-x-1.5">
            <span className="w-3 h-3 rounded-full bg-[#3b82f6] shadow-sm"></span>
            <span className="text-slate-300">Assigned</span>
          </div>
          <div className="flex items-center space-x-1.5">
            <span className="w-3 h-3 rounded-full bg-[#a855f7] shadow-sm"></span>
            <span className="text-slate-300">In Progress</span>
          </div>
          <div className="flex items-center space-x-1.5">
            <span className="w-3 h-3 rounded-full bg-[#10b981] shadow-sm"></span>
            <span className="text-slate-300">Resolved</span>
          </div>
          <div className="flex items-center space-x-1.5">
            <span className="w-3 h-3 rounded-full bg-[#ef4444] shadow-sm"></span>
            <span className="text-slate-300">Rejected / Escalated</span>
          </div>
        </div>

        {hasActiveFilters && (
          <div className="text-[11px] text-slate-400">
            Active filters:{' '}
            {filterStatus && (
              <span className="text-emerald-400 font-medium capitalize mr-2">
                Status: {filterStatus.replace('_', ' ')}
              </span>
            )}
            {filterCategory && (
              <span className="text-emerald-400 font-medium capitalize">
                Category: {filterCategory.replace('_', ' ')}
              </span>
            )}
          </div>
        )}
      </div>

      {/* Map Canvas */}
      <Card className="overflow-hidden border border-navy-700 p-1">
        <ComplaintMap
          filterStatus={filterStatus || undefined}
          filterCategory={filterCategory || undefined}
          height="650px"
          onCountChange={setVisibleCount}
          onClearFilters={handleClearFilters}
        />
      </Card>
    </div>
  );
};

export default MapPage;
