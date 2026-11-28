import React from 'react';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid } from 'recharts';
import { categoryLabel } from '../../utils/helpers';
import { Category } from '../../types';

interface CategoryChartProps {
  data?: Record<string, number> | { category: string; count: number }[];
}

export const CategoryChart: React.FC<CategoryChartProps> = ({ data }) => {
  let chartData: { category: string; count: number }[] = [];

  if (Array.isArray(data)) {
    chartData = data.map((item: any) => ({
      category: categoryLabel((item.category || item.key || 'other') as Category),
      count: typeof item.count === 'number' ? item.count : Number(item.count || item.value || 0),
    }));
  } else if (data && typeof data === 'object') {
    chartData = Object.entries(data).map(([key, value]) => ({
      category: categoryLabel(key as Category),
      count: typeof value === 'number' ? value : Number(value || 0),
    }));
  }

  // Filter out invalid items
  chartData = chartData.filter((d) => !isNaN(d.count) && d.count > 0);

  if (!chartData || chartData.length === 0) {
    return (
      <div className="flex items-center justify-center h-64 text-slate-400 text-sm">
        No category data available.
      </div>
    );
  }

  return (
    <div className="w-full h-72">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={chartData} margin={{ top: 10, right: 10, left: -20, bottom: 25 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" vertical={false} />
          <XAxis
            dataKey="category"
            stroke="#94a3b8"
            fontSize={11}
            tickLine={false}
            angle={-25}
            textAnchor="end"
          />
          <YAxis stroke="#94a3b8" fontSize={11} tickLine={false} allowDecimals={false} />
          <Tooltip
            contentStyle={{
              backgroundColor: '#0a1628',
              borderColor: '#1e3dbd',
              borderRadius: '8px',
              color: '#f8fafc',
            }}
          />
          <Bar dataKey="count" fill="#10b981" radius={[4, 4, 0, 0]} name="Complaints" />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
};

export default CategoryChart;
