import React from 'react';
import { Link } from 'react-router-dom';
import { MapPin, ThumbsUp, Copy, AlertTriangle } from 'lucide-react';
import { Complaint } from '../../types';
import Badge from '../UI/Badge';
import { statusColor, priorityColor, categoryLabel, statusLabel, priorityLabel, formatDate, isOverdue, categoryIcon } from '../../utils/helpers';

interface ComplaintCardProps {
  complaint: Complaint;
  onClick?: () => void;
  showActions?: boolean;
}

export const ComplaintCard: React.FC<ComplaintCardProps> = ({ complaint, onClick, showActions = false }) => {
  const overdue = isOverdue(complaint.sla_deadline) && !['resolved', 'closed', 'rejected'].includes(complaint.status);

  return (
    <div
      className={`bg-navy-800/50 border ${overdue ? 'border-red-500/30' : 'border-navy-700'} rounded-xl backdrop-blur-sm p-5 hover:border-navy-600 hover:bg-navy-800/70 transition-all cursor-pointer`}
      onClick={onClick}
    >
      <div className="flex items-start justify-between gap-3 mb-3">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-1 flex-wrap">
            <span className="text-xs font-mono text-slate-400">{complaint.complaint_id}</span>
            {complaint.is_escalated && (
              <span className="inline-flex items-center gap-1 text-xs text-amber-300 bg-amber-500/20 border border-amber-500/40 rounded-full px-2 py-0.5 font-bold shadow-sm">
                <AlertTriangle className="w-3 h-3 text-amber-400" />
                Escalated
              </span>
            )}
            {complaint.is_duplicate && (
              <span className="inline-flex items-center gap-1 text-xs text-amber-400 bg-amber-400/10 border border-amber-400/20 rounded-full px-2 py-0.5">
                <Copy className="w-3 h-3" />
                Duplicate
              </span>
            )}
            {overdue && (
              <span className="inline-flex items-center gap-1 text-xs text-red-400 bg-red-400/10 border border-red-400/20 rounded-full px-2 py-0.5">
                <AlertTriangle className="w-3 h-3" />
                Overdue
              </span>
            )}
          </div>
          <h3 className="text-white font-medium text-sm truncate">{complaint.title}</h3>
        </div>
      </div>

      <div className="flex flex-wrap gap-2 mb-3">
        <Badge className={statusColor(complaint.status)}>{statusLabel(complaint.status)}</Badge>
        <Badge className={priorityColor(complaint.priority)}>{priorityLabel(complaint.priority)}</Badge>
        <Badge className="text-slate-400 bg-slate-400/10 border-slate-400/30">
          {categoryIcon(complaint.category)} {categoryLabel(complaint.category)}
        </Badge>
      </div>

      <div className="flex items-center justify-between text-xs text-slate-400">
        <div className="flex items-center gap-3">
          {complaint.location_address && (
            <span className="flex items-center gap-1 truncate max-w-[150px]">
              <MapPin className="w-3 h-3 flex-shrink-0" />
              {complaint.location_address}
            </span>
          )}
        </div>
        <div className="flex items-center gap-3">
          <span className="flex items-center gap-1">
            <ThumbsUp className="w-3 h-3" />
            {complaint.upvotes}
          </span>
          <span>{formatDate(complaint.created_at)}</span>
        </div>
      </div>

      {complaint.department_name && (
        <div className="mt-2 pt-2 border-t border-navy-700 text-xs text-slate-400">
          Dept: <span className="text-slate-300">{complaint.department_name}</span>
          {complaint.assigned_to_name && (
            <> • Assigned to: <span className="text-slate-300">{complaint.assigned_to_name}</span></>
          )}
        </div>
      )}
    </div>
  );
};

export default ComplaintCard;
