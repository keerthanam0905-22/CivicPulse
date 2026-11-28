import React from 'react';

interface SkeletonProps {
  className?: string;
  variant?: 'text' | 'rectangular' | 'circular';
}

export const Skeleton: React.FC<SkeletonProps> = ({ className = '', variant = 'rectangular' }) => {
  const base = 'animate-pulse bg-navy-700/60';
  const variantClasses = {
    text: 'h-4 rounded',
    rectangular: 'rounded-xl',
    circular: 'rounded-full',
  };

  return <div className={`${base} ${variantClasses[variant]} ${className}`} />;
};

export const DashboardSkeleton: React.FC = () => {
  return (
    <div className="space-y-8 animate-fade-in">
      {/* Header skeleton */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-2">
          <Skeleton className="w-48 h-4" />
          <Skeleton className="w-80 h-8" />
          <Skeleton className="w-96 h-4" />
        </div>
        <div className="flex gap-3">
          <Skeleton className="w-28 h-10" />
          <Skeleton className="w-36 h-10" />
        </div>
      </div>

      {/* KPI Cards skeleton */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="bg-navy-800/50 border border-navy-700/60 rounded-xl p-6 space-y-3">
            <div className="flex justify-between items-start">
              <Skeleton className="w-24 h-4" />
              <Skeleton className="w-10 h-10" variant="circular" />
            </div>
            <Skeleton className="w-20 h-8" />
            <Skeleton className="w-32 h-3" />
          </div>
        ))}
      </div>

      {/* Charts skeleton */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-navy-800/50 border border-navy-700/60 rounded-xl p-6 space-y-4">
          <Skeleton className="w-40 h-5" />
          <Skeleton className="w-60 h-3" />
          <Skeleton className="w-full h-64" />
        </div>
        <div className="bg-navy-800/50 border border-navy-700/60 rounded-xl p-6 space-y-4">
          <Skeleton className="w-40 h-5" />
          <Skeleton className="w-60 h-3" />
          <Skeleton className="w-full h-64" />
        </div>
      </div>

      {/* Trends skeleton */}
      <div className="bg-navy-800/50 border border-navy-700/60 rounded-xl p-6 space-y-4">
        <Skeleton className="w-48 h-5" />
        <Skeleton className="w-72 h-3" />
        <Skeleton className="w-full h-64" />
      </div>
    </div>
  );
};

export default Skeleton;
