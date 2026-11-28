import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';
import { getComplaints } from '../../api/complaints';
import { Complaint } from '../../types';
import { StatCard } from '../../components/UI/StatCard';
import { Button } from '../../components/UI/Button';
import { Card } from '../../components/UI/Card';
import { ComplaintCard } from '../../components/Complaints/ComplaintCard';
import { LoadingSpinner } from '../../components/UI/LoadingSpinner';
import {
  FilePlus2,
  FileText,
  Clock,
  CheckCircle2,
  AlertCircle,
  ArrowRight,
  MapPin,
  TrendingUp,
} from 'lucide-react';

export const DashboardPage: React.FC = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [complaints, setComplaints] = useState<Complaint[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const loadData = async () => {
      setLoading(true);
      try {
        const res = await getComplaints({ my_complaints: true, limit: 10 });
        const items = Array.isArray(res?.items) ? res.items : (Array.isArray(res) ? res : []);
        setComplaints(items);
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    };
    loadData();
  }, []);

  const total = complaints.length;
  const pending = complaints.filter((c) => c.status === 'pending').length;
  const inProgress = complaints.filter((c) => ['assigned', 'in_progress'].includes(c.status)).length;
  const resolved = complaints.filter((c) => ['resolved', 'closed'].includes(c.status)).length;

  return (
    <div className="space-y-8">
      {/* Welcome Banner */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-[#0a1628] via-[#0f2347] to-[#0a1628] p-8 border border-navy-700 shadow-2xl">
        <div className="absolute top-0 right-0 w-80 h-80 bg-emerald-500/10 rounded-full blur-3xl pointer-events-none"></div>
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div>
            <div className="flex items-center gap-2 flex-wrap mb-3">
              <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs font-semibold">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-ping"></span>
                <span>Active Citizen Hub</span>
              </div>
              {user?.citizen_id && (
                <div className="inline-flex items-center px-3 py-1 rounded-full bg-navy-800 border border-navy-600 text-xs text-slate-300 font-mono font-bold">
                  Citizen ID: <span className="text-emerald-400 ml-1">{user.citizen_id}</span>
                </div>
              )}
            </div>
            <h1 className="text-2xl md:text-3xl font-extrabold text-white">
              Welcome back, {user?.full_name}!
            </h1>
            <p className="text-slate-400 text-sm mt-1 max-w-xl">
              File issues in your neighborhood, track real-time municipal responses, and help build a safer community.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Button
              onClick={() => navigate('/submit')}
              className="py-2.5 px-5 shadow-lg shadow-emerald-500/20"
              icon={<FilePlus2 className="w-4 h-4" />}
            >
              Submit New Complaint
            </Button>
            <Button
              variant="secondary"
              onClick={() => navigate('/map')}
              icon={<MapPin className="w-4 h-4" />}
            >
              Explore Map
            </Button>
          </div>
        </div>
      </div>

      {/* Metrics Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        <StatCard
          label="Total Submitted"
          value={total}
          icon={<FileText className="w-5 h-5" />}
          color="blue"
        />
        <StatCard
          label="Pending Review"
          value={pending}
          icon={<Clock className="w-5 h-5" />}
          color="amber"
        />
        <StatCard
          label="In Resolution"
          value={inProgress}
          icon={<TrendingUp className="w-5 h-5" />}
          color="purple"
        />
        <StatCard
          label="Resolved Cases"
          value={resolved}
          icon={<CheckCircle2 className="w-5 h-5" />}
          color="emerald"
        />
      </div>

      {/* Recent Activity */}
      <div>
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="text-lg font-bold text-white">Your Recent Complaints</h2>
            <p className="text-xs text-slate-400">Track current status and updates on your reported grievances</p>
          </div>
          <Link
            to="/my-complaints"
            className="text-xs font-semibold text-emerald-400 hover:text-emerald-300 flex items-center space-x-1"
          >
            <span>View All</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        {loading ? (
          <div className="p-12 flex justify-center">
            <LoadingSpinner size="lg" />
          </div>
        ) : complaints.length === 0 ? (
          <Card className="p-12 text-center border-dashed border-navy-700">
            <div className="w-12 h-12 rounded-full bg-navy-800 flex items-center justify-center mx-auto mb-3 text-slate-500">
              <FilePlus2 className="w-6 h-6" />
            </div>
            <h3 className="text-base font-semibold text-white">No complaints filed yet</h3>
            <p className="text-xs text-slate-400 mt-1 mb-4">
              Noticed a pothole, street light outage, or garbage pile? Report it now.
            </p>
            <Button onClick={() => navigate('/submit')} size="sm">
              File First Complaint
            </Button>
          </Card>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {complaints.slice(0, 4).map((c) => (
              <ComplaintCard
                key={c.id}
                complaint={c}
                onClick={() => navigate(`/complaints/${c.id}`)}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default DashboardPage;
