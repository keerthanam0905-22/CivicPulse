import React, { useEffect, useState, useCallback } from 'react';
import { getSummary, getTrends, getSlaReport } from '../../api/analytics';
import { AnalyticsSummary, TrendData, SlaReport } from '../../types';
import { Card } from '../../components/UI/Card';
import { StatCard } from '../../components/UI/StatCard';
import { Button } from '../../components/UI/Button';
import { StatusChart } from '../../components/Analytics/StatusChart';
import { CategoryChart } from '../../components/Analytics/CategoryChart';
import { TrendsChart } from '../../components/Analytics/TrendsChart';
import { DepartmentTable } from '../../components/Analytics/DepartmentTable';
import { DashboardSkeleton } from '../../components/UI/Skeleton';
import { ErrorBoundary } from '../../components/UI/ErrorBoundary';
import {
  Clock,
  AlertTriangle,
  CheckCircle2,
  RefreshCw,
  AlertCircle,
} from 'lucide-react';
import toast from 'react-hot-toast';

export const AnalyticsPage: React.FC = () => {
  const [summary, setSummary] = useState<AnalyticsSummary | null>(null);
  const [trends, setTrends] = useState<TrendData[]>([]);
  const [sla, setSla] = useState<SlaReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchAnalytics = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [s, t, r] = await Promise.all([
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
      ]);

      if (!s && !r) {
        throw new Error('Unable to fetch analytics from FastAPI backend.');
      }

      if (s) setSummary(s);
      if (t) setTrends(t);
      if (r) setSla(r);
    } catch (err: any) {
      console.error(err);
      const msg = err.message || 'Failed to load SLA analytics.';
      setError(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchAnalytics();
  }, [fetchAnalytics]);

  if (loading && !summary) {
    return <DashboardSkeleton />;
  }

  if (error && !summary) {
    return (
      <div className="p-8 max-w-xl mx-auto my-12 text-center bg-navy-800/60 border border-red-500/30 rounded-2xl backdrop-blur-md">
        <div className="w-12 h-12 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 flex items-center justify-center mx-auto mb-3">
          <AlertCircle className="w-6 h-6" />
        </div>
        <h2 className="text-lg font-bold text-white mb-2">Analytics Service Offline</h2>
        <p className="text-xs text-slate-400 mb-6">{error}</p>
        <Button onClick={fetchAnalytics} icon={<RefreshCw className="w-4 h-4" />}>
          Retry Connection
        </Button>
      </div>
    );
  }

  const complianceRate = summary?.resolution_rate ?? 0;
  const onTrack = sla?.on_track ?? 0;
  const overdue = sla?.overdue ?? 0;
  const avgHours = summary?.avg_resolution_hours ?? 0;

  return (
    <ErrorBoundary fallbackTitle="Analytics Dashboard Display Issue">
      <div className="space-y-8 animate-fade-in">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-black text-white">SLA Analytics & Performance Audit</h1>
            <p className="text-xs text-slate-400">
              In-depth municipal responsiveness metrics, overdue thresholds, and resolution compliance.
            </p>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={fetchAnalytics}
            icon={<RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />}
          >
            Refresh Data
          </Button>
        </div>

        {/* SLA Status Metrics */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          <StatCard
            label="SLA Compliance Rate"
            value={`${complianceRate}%`}
            icon={<CheckCircle2 className="w-5 h-5" />}
            color="emerald"
          />
          <StatCard
            label="On-Track Cases"
            value={onTrack}
            icon={<Clock className="w-5 h-5" />}
            color="blue"
          />
          <StatCard
            label="Breached SLA (Overdue)"
            value={overdue}
            icon={<AlertTriangle className="w-5 h-5" />}
            color="red"
          />
          <StatCard
            label="Avg Resolution Duration"
            value={`${avgHours} hrs`}
            icon={<Clock className="w-5 h-5" />}
            color="purple"
          />
        </div>

        {/* Department Scorecard */}
        <div>
          <h2 className="text-base font-bold text-white mb-2">Departmental Workload & SLA Matrix</h2>
          <DepartmentTable
            departments={summary?.by_department || []}
            slaData={sla?.by_department || []}
          />
        </div>

        {/* Historical Trends */}
        <Card className="p-6">
          <h2 className="text-base font-bold text-white mb-1">Monthly Intake vs Resolution Curve</h2>
          <p className="text-xs text-slate-400 mb-4">Daily volume dynamics across the municipality</p>
          <TrendsChart data={trends} />
        </Card>

        {/* Breakdown Charts */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Card className="p-6">
            <h2 className="text-base font-bold text-white mb-1">Status Proportions</h2>
            <StatusChart data={summary?.by_status} />
          </Card>
          <Card className="p-6">
            <h2 className="text-base font-bold text-white mb-1">Category Concentration</h2>
            <CategoryChart data={summary?.by_category} />
          </Card>
        </div>
      </div>
    </ErrorBoundary>
  );
};

export default AnalyticsPage;
