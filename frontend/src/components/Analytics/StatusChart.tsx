import React from 'react';
import { ResponsiveContainer, PieChart, Pie, Cell, Tooltip, Legend } from 'recharts';
import { statusLabel } from '../../utils/helpers';
import { ComplaintStatus } from '../../types';

interface StatusChartProps {
  data?: Record<string, number> | { status: string; count: number }[];
}

const STATUS_COLORS: Record<string, string> = {
  pending: '#f59e0b',
  assigned: '#3b82f6',
  in_progress: '#a855f7',
  resolved: '#10b981',
  closed: '#64748b',
  rejected: '#ef4444',
};

export const StatusChart: React.FC<StatusChartProps> = ({ data }) => {
  let chartData: { name: string; rawKey: string; value: number }[] = [];

  if (Array.isArray(data)) {
    chartData = data.map((item: any) => ({
      name: statusLabel((item.status || item.key || 'pending') as ComplaintStatus),
      rawKey: item.status || item.key || 'pending',
      value: typeof item.count === 'number' ? item.count : Number(item.count || item.value || 0),
    }));
  } else if (data && typeof data === 'object') {
    chartData = Object.entries(data).map(([key, value]) => ({
      name: statusLabel(key as ComplaintStatus),
      rawKey: key,
      value: typeof value === 'number' ? value : Number(value || 0),
    }));
  }

  // Filter out non-numeric values
  chartData = chartData.filter((d) => !isNaN(d.value) && d.value > 0);

  if (!chartData || chartData.length === 0) {
    return (
      <div className="flex items-center justify-center h-64 text-slate-400 text-sm">
        No complaint status data available.
      </div>
    );
  }

  return (
    <div className="w-full h-72">
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie
            data={chartData}
            cx="50%"
            cy="50%"
            innerRadius={55}
            outerRadius={85}
            paddingAngle={4}
            dataKey="value"
          >
            {chartData.map((entry) => (
              <Cell
                key={`cell-${entry.rawKey}`}
                fill={STATUS_COLORS[entry.rawKey] || '#3b82f6'}
                stroke="#0a1628"
                strokeWidth={2}
              />
            ))}
          </Pie>
          <Tooltip
            contentStyle={{
              backgroundColor: '#0a1628',
              borderColor: '#1e3dbd',
              borderRadius: '8px',
              color: '#f8fafc',
            }}
            formatter={(val: any) => [`${val} complaints`, 'Count']}
          />
          <Legend
            verticalAlign="bottom"
            iconType="circle"
            formatter={(val) => <span className="text-xs text-slate-300">{val}</span>}
          />
        </PieChart>
      </ResponsiveContainer>
    </div>
  );
};

export default StatusChart;
