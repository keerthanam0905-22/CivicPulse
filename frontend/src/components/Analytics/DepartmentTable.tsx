import React from 'react';
import { Card } from '../UI/Card';
import { DepartmentStat, SlaDeptItem } from '../../types';

interface DepartmentTableProps {
  departments: DepartmentStat[];
  slaData?: SlaDeptItem[];
}

export const DepartmentTable: React.FC<DepartmentTableProps> = ({ departments = [], slaData = [] }) => {
  // Merge department stats with SLA metrics
  const rows = (departments || []).map((dept) => {
    const deptName = dept.name || dept.department || 'General';
    const sla = (slaData || []).find((s) => (s.name || s.department) === deptName);
    const totalCount = dept.total ?? dept.count ?? 0;
    const resolvedCount = dept.resolved ?? sla?.resolved ?? 0;
    const rate = totalCount > 0 ? Math.round((resolvedCount / totalCount) * 100) : 0;
    const overdue = sla?.overdue ?? 0;

    return {
      name: deptName,
      total: totalCount,
      resolved: resolvedCount,
      rate,
      overdue,
    };
  });

  return (
    <Card className="overflow-hidden border border-navy-700">
      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm text-slate-300">
          <thead className="bg-[#0a1628] text-xs uppercase text-slate-400 font-semibold tracking-wider border-b border-navy-700">
            <tr>
              <th className="px-6 py-3.5">Department</th>
              <th className="px-6 py-3.5 text-center">Total Received</th>
              <th className="px-6 py-3.5 text-center">Resolved</th>
              <th className="px-6 py-3.5 text-center">Resolution Rate</th>
              <th className="px-6 py-3.5 text-center">SLA Overdue</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-navy-700/60 font-medium">
            {rows.map((row) => (
              <tr key={row.name} className="hover:bg-navy-800/40 transition-colors">
                <td className="px-6 py-4 text-white font-semibold flex items-center space-x-2">
                  <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
                  <span>{row.name}</span>
                </td>
                <td className="px-6 py-4 text-center text-slate-300">{row.total}</td>
                <td className="px-6 py-4 text-center text-emerald-400 font-semibold">{row.resolved}</td>
                <td className="px-6 py-4 text-center">
                  <div className="flex items-center justify-center space-x-2">
                    <div className="w-20 bg-navy-950 rounded-full h-2 overflow-hidden border border-navy-700">
                      <div
                        className="bg-emerald-500 h-2 rounded-full transition-all"
                        style={{ width: `${Math.min(row.rate, 100)}%` }}
                      ></div>
                    </div>
                    <span className="text-xs text-slate-300">{row.rate}%</span>
                  </div>
                </td>
                <td className="px-6 py-4 text-center">
                  {row.overdue > 0 ? (
                    <span className="px-2.5 py-1 text-xs rounded-full bg-red-500/20 text-red-400 border border-red-500/30 font-bold">
                      {row.overdue} Overdue
                    </span>
                  ) : (
                    <span className="px-2.5 py-1 text-xs rounded-full bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
                      100% On-Track
                    </span>
                  )}
                </td>
              </tr>
            ))}
            {rows.length === 0 && (
              <tr>
                <td colSpan={5} className="text-center py-6 text-slate-500 text-sm">
                  No department records recorded.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </Card>
  );
};

export default DepartmentTable;
