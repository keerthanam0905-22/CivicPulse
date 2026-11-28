import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { getComplaints } from '../../api/complaints';
import { Complaint, ComplaintStatus, Category } from '../../types';
import { ComplaintCard } from '../../components/Complaints/ComplaintCard';
import { LoadingSpinner } from '../../components/UI/LoadingSpinner';
import { Select } from '../../components/UI/Select';
import { Input } from '../../components/UI/Input';
import { Button } from '../../components/UI/Button';
import { FilePlus2, Search, Filter } from 'lucide-react';

export const MyComplaintsPage: React.FC = () => {
  const navigate = useNavigate();
  const [complaints, setComplaints] = useState<Complaint[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [categoryFilter, setCategoryFilter] = useState<string>('');
  const [searchTerm, setSearchTerm] = useState('');

  const fetchMyComplaints = async () => {
    setLoading(true);
    try {
      const res = await getComplaints({
        my_complaints: true,
        status: statusFilter || undefined,
        category: categoryFilter || undefined,
        search: searchTerm || undefined,
      });
      const items = Array.isArray(res?.items) ? res.items : (Array.isArray(res) ? res : []);
      setComplaints(items);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchMyComplaints();
  }, [statusFilter, categoryFilter]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    fetchMyComplaints();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-white">My Submitted Complaints</h1>
          <p className="text-xs text-slate-400">Track and follow up on all complaints you have lodged</p>
        </div>
        <Button
          onClick={() => navigate('/submit')}
          icon={<FilePlus2 className="w-4 h-4" />}
          size="sm"
        >
          New Complaint
        </Button>
      </div>

      {/* Filters Bar */}
      <div className="bg-[#0a1628] p-4 rounded-xl border border-navy-700/80 grid grid-cols-1 sm:grid-cols-3 gap-3">
        <form onSubmit={handleSearch} className="relative">
          <Input
            placeholder="Search complaints..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            icon={<Search className="w-4 h-4" />}
          />
        </form>

        <Select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          placeholder="All Statuses"
          options={[
            { value: 'pending', label: 'Pending' },
            { value: 'assigned', label: 'Assigned' },
            { value: 'in_progress', label: 'In Progress' },
            { value: 'resolved', label: 'Resolved' },
            { value: 'closed', label: 'Closed' },
            { value: 'rejected', label: 'Rejected' },
          ]}
        />

        <Select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          placeholder="All Categories"
          options={[
            { value: 'road_damage', label: 'Road Damage' },
            { value: 'water_supply', label: 'Water Supply' },
            { value: 'electricity', label: 'Electricity' },
            { value: 'sanitation', label: 'Sanitation' },
            { value: 'public_safety', label: 'Public Safety' },
            { value: 'parks_recreation', label: 'Parks & Rec' },
          ]}
        />
      </div>

      {/* Complaint List */}
      {loading ? (
        <div className="p-16 flex justify-center">
          <LoadingSpinner size="lg" />
        </div>
      ) : complaints.length === 0 ? (
        <div className="p-12 text-center bg-navy-800/30 rounded-xl border border-navy-700">
          <p className="text-slate-400 text-sm">No complaints found matching your filters.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {complaints.map((c) => (
            <ComplaintCard
              key={c.id}
              complaint={c}
              onClick={() => navigate(`/complaints/${c.id}`)}
            />
          ))}
        </div>
      )}
    </div>
  );
};

export default MyComplaintsPage;
