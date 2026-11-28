import React, { useEffect, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { getSummary, getTrends, getSlaReport } from '../../api/analytics';
import { getComplaints } from '../../api/complaints';
import { AnalyticsSummary, TrendData, SlaReport, Complaint } from '../../types';
import { StatCard } from '../../components/UI/StatCard';
import { Card } from '../../components/UI/Card';
import { Button } from '../../components/UI/Button';
import { StatusChart } from '../../components/Analytics/StatusChart';
import { CategoryChart } from '../../components/Analytics/CategoryChart';
import { TrendsChart } from '../../components/Analytics/TrendsChart';
import { ComplaintCard } from '../../components/Complaints/ComplaintCard';
import { DashboardSkeleton } from '../../components/UI/Skeleton';
import { ErrorBoundary } from '../../components/UI/ErrorBoundary';
import {
  FileText,
  Clock,
  CheckCircle2,
  AlertTriangle,
  ArrowRight,
  MapPin,
  RefreshCw,
  AlertCircle,
} from 'lucide-react';
import toast from 'react-hot-toast';

export const OverviewPage: React.FC = () => {
  const navigate = useNavigate();
  const [summary, setSummary] = useState<AnalyticsSummary | null>(null);
  const [trends, setTrends] = useState<TrendData[]>([]);
  const [sla, setSla] = useState<SlaReport | null>(null);
  const [recentComplaints, setRecentComplaints] = useState<Complaint[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [sumRes, trendRes, slaRes, compRes] = await Promise.all([
        getSummary().catch((e) => {
          console.warn('getSummary failed:', e);
          return null;
        }),
        getTrends().catch((e) => {
          console.warn('getTrends failed:', e);
          return [];
        }),
        getSlaReport().catch((e) => {
          console.warn('getSlaReport failed:', e);
          return null;
        }),
        getComplaints({ limit: 6 }).catch((e) => {
          console.warn('getComplaints failed:', e);
          return { items: [], total: 0, skip: 0, limit: 6 };
        }),
      ]);

      if (!sumRes && compRes.items.length === 0) {
        throw new Error('Unable to connect to the backend server. Please ensure FastAPI is running.');
      }

      if (sumRes) setSummary(sumRes);
      if (trendRes) setTrends(trendRes);
      if (slaRes) setSla(slaRes);
      if (compRes?.items) setRecentComplaints(compRes.items);
    } catch (err: any) {
      console.error('OverviewPage fetch error:', err);
      const msg = err.message || 'Failed to retrieve administrative analytics.';
      setError(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  // Loading skeleton state
  if (loading && !summary) {
    return <DashboardSkeleton />;
  }

  // Error state with retry
  if (error && !summary) {
    return (
      <div className="p-8 max-w-xl mx-auto my-12 text-center bg-navy-800/60 border border-red-500/30 rounded-2xl backdrop-blur-md">
        <div className="w-12 h-12 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 flex items-center justify-center mx-auto mb-3">
          <AlertCircle className="w-6 h-6" />
        </div>
        <h2 className="text-lg font-bold text-white mb-2">Unable to Load Dashboard Data</h2>
        <p className="text-xs text-slate-400 mb-6">{error}</p>
        <Button onClick={fetchData} icon={<RefreshCw className="w-4 h-4" />}>
          Retry Connection
        </Button>
      </div>
    );
  }

  // Safely extract pending / in-progress counts
  let pendingCount = 0;
  if (summary) {
    if (summary.pending_complaints !== undefined || summary.in_progress_complaints !== undefined) {
      pendingCount = (summary.pending_complaints || 0) + (summary.in_progress_complaints || 0);
    } else if (Array.isArray(summary.by_status)) {
      pendingCount = summary.by_status
        .filter((s: any) => ['pending', 'assigned', 'in_progress'].includes(s.status))
        .reduce((acc: number, cur: any) => acc + (cur.count || 0), 0);
    } else if (summary.by_status && typeof summary.by_status === 'object') {
      const bs = summary.by_status as Record<string, number>;
      pendingCount = (bs['pending'] || 0) + (bs['assigned'] || 0) + (bs['in_progress'] || 0);
    }
  }

  const totalCount = summary?.total ?? summary?.total_complaints ?? recentComplaints.length;
  const resolutionRate = summary?.resolution_rate ?? 0;
  const overdueCount = sla?.overdue ?? 0;

  return (
    <ErrorBoundary fallbackTitle="Admin Overview Encountered a Display Issue">
      <div className="space-y-8 animate-fade-in">
        {/* Top Header */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center space-x-2 text-xs font-semibold text-emerald-400 mb-1">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
              <span>MUNICIPAL COMMAND CENTER</span>
            </div>
            <h1 className="text-2xl md:text-3xl font-extrabold text-white tracking-tight">
              Administrative Control & Oversight
            </h1>
            <p className="text-slate-400 text-xs">
              Real-time complaint triage, department workload distribution, and SLA monitoring.
            </p>
          </div>
          <div className="flex items-center space-x-3">
            <Button
              variant="outline"
              size="sm"
              onClick={fetchData}
              icon={<RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />}
            >
              Refresh
            </Button>
            <Button
              variant="secondary"
              onClick={() => navigate('/map')}
              icon={<MapPin className="w-4 h-4" />}
            >
              Live GIS Map
            </Button>
            <Button
              onClick={() => navigate('/admin/complaints')}
              icon={<FileText className="w-4 h-4" />}
            >
              Manage Complaints
            </Button>
          </div>
        </div>

        {/* KPI Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          <StatCard
            label="Total Lodged"
            value={totalCount}
            icon={<FileText className="w-5 h-5" />}
            color="blue"
          />
          <StatCard
            label="Pending / In Progress"
            value={pendingCount}
            icon={<Clock className="w-5 h-5" />}
            color="amber"
          />
          <StatCard
            label="Resolution Rate"
            value={`${resolutionRate}%`}
            icon={<CheckCircle2 className="w-5 h-5" />}
            color="emerald"
          />
          <StatCard
            label="SLA Overdue"
            value={overdueCount}
            icon={<AlertTriangle className="w-5 h-5" />}
            color="red"
          />
        </div>

        {/* Visual Analytics */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Card className="p-6">
            <h2 className="text-base font-bold text-white mb-1">Complaints by Status</h2>
            <p className="text-xs text-slate-400 mb-4">Breakdown of active lifecycle states</p>
            <StatusChart data={summary?.by_status} />
          </Card>

          <Card className="p-6">
            <h2 className="text-base font-bold text-white mb-1">Complaints by Category</h2>
            <p className="text-xs text-slate-400 mb-4">Volume per civic domain</p>
            <CategoryChart data={summary?.by_category} />
          </Card>
        </div>

        {/* 30-Day Trend */}
        <Card className="p-6">
          <h2 className="text-base font-bold text-white mb-1">30-Day Intake & Resolution Velocity</h2>
          <p className="text-xs text-slate-400 mb-4">Incoming complaints vs successfully resolved cases</p>
          <TrendsChart data={trends} />
        </Card>

        {/* Recent Activity */}
        <div>
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-lg font-bold text-white">Recent Submissions</h2>
              <p className="text-xs text-slate-400">Latest issues requiring triage or assignment</p>
            </div>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => navigate('/admin/complaints')}
              className="text-xs text-emerald-400"
            >
              <span>View All</span>
              <ArrowRight className="w-3.5 h-3.5 ml-1" />
            </Button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {recentComplaints.slice(0, 6).map((c) => (
              <ComplaintCard
                key={c.id}
                complaint={c}
                onClick={() => navigate(`/complaints/${c.id}`)}
              />
            ))}
            {recentComplaints.length === 0 && (
              <div className="col-span-3 text-center py-8 text-slate-500 text-sm">
                No recent complaints recorded.
              </div>
            )}
          </div>
        </div>
      </div>
    </ErrorBoundary>
  );
};

export default OverviewPage;
