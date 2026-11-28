import React from 'react';
import { TrendingUp, TrendingDown } from 'lucide-react';

interface StatCardProps {
  label: string;
  value: string | number;
  icon: React.ReactNode;
  trend?: { value: number; label: string };
  color?: 'emerald' | 'blue' | 'amber' | 'red' | 'purple' | 'slate';
  className?: string;
}

const colorMap = {
  emerald: {
    icon: 'bg-emerald-500/10 text-emerald-400',
    glow: 'shadow-emerald-500/5',
  },
  blue: {
    icon: 'bg-blue-500/10 text-blue-400',
    glow: 'shadow-blue-500/5',
  },
  amber: {
    icon: 'bg-amber-500/10 text-amber-400',
    glow: 'shadow-amber-500/5',
  },
  red: {
    icon: 'bg-red-500/10 text-red-400',
    glow: 'shadow-red-500/5',
  },
  purple: {
    icon: 'bg-purple-500/10 text-purple-400',
    glow: 'shadow-purple-500/5',
  },
  slate: {
    icon: 'bg-slate-500/10 text-slate-400',
    glow: 'shadow-slate-500/5',
  },
};

export const StatCard: React.FC<StatCardProps> = ({
  label,
  value,
  icon,
  trend,
  color = 'emerald',
  className = '',
}) => {
  const colors = colorMap[color];
  const isPositive = trend && trend.value >= 0;

  return (
    <div className={`bg-navy-800/50 border border-navy-700 rounded-xl backdrop-blur-sm p-6 ${className}`}>
      <div className="flex items-start justify-between">
        <div>
          <p className="text-sm text-slate-400 mb-1">{label}</p>
          <p className="text-3xl font-bold text-white">{value}</p>
          {trend && (
            <div className={`flex items-center gap-1 mt-2 text-xs ${isPositive ? 'text-emerald-400' : 'text-red-400'}`}>
              {isPositive ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
              <span>{Math.abs(trend.value)}% {trend.label}</span>
            </div>
          )}
        </div>
        <div className={`p-3 rounded-xl ${colors.icon}`}>
          {icon}
        </div>
      </div>
    </div>
  );
};

export default StatCard;
