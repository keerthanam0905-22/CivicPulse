import React, { useState, useEffect } from 'react';
import {
  MapPin, ThumbsUp, User, Calendar, Clock, AlertTriangle,
  Copy, Building, ChevronDown, ShieldAlert, Send
} from 'lucide-react';
import { Complaint, ComplaintUpdate } from '../../types';
import Badge from '../UI/Badge';
import Button from '../UI/Button';
import { Modal } from '../UI/Modal';
import { Select } from '../UI/Select';
import {
  statusColor, priorityColor, categoryLabel, statusLabel,
  priorityLabel, formatDate, isOverdue, categoryIcon
} from '../../utils/helpers';
import { getComplaintUpdates, upvoteComplaint, updateStatus, assignComplaint, escalateComplaint } from '../../api/complaints';
import { getDepartments, getUsers } from '../../api/users';
import { Department, User as UserType } from '../../types';
import { useAuth } from '../../hooks/useAuth';
import toast from 'react-hot-toast';

interface ComplaintDetailProps {
  complaint: Complaint;
  onUpdate?: () => void;
}

export const ComplaintDetail: React.FC<ComplaintDetailProps> = ({ complaint, onUpdate }) => {
  const { user } = useAuth();
  const [updates, setUpdates] = useState<ComplaintUpdate[]>(complaint.updates_history || []);
  const [loadingUpdates, setLoadingUpdates] = useState(false);
  const [upvoting, setUpvoting] = useState(false);
  const [showStatusUpdate, setShowStatusUpdate] = useState(false);
  const [showAssign, setShowAssign] = useState(false);
  const [newStatus, setNewStatus] = useState(complaint.status);
  const [comment, setComment] = useState('');
  const [updating, setUpdating] = useState(false);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [staff, setStaff] = useState<UserType[]>([]);
  const [selectedDept, setSelectedDept] = useState(complaint.department_id || '');
  const [selectedStaff, setSelectedStaff] = useState(complaint.assigned_to || '');

  // Escalation state
  const [escalateModalOpen, setEscalateModalOpen] = useState(false);
  const [escalateReason, setEscalateReason] = useState('Exceeded SLA Resolution Window');
  const [escalateNote, setEscalateNote] = useState('');
  const [submittingEscalate, setSubmittingEscalate] = useState(false);

  const handleEscalateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!escalateReason.trim()) {
      toast.error('Please specify an escalation reason.');
      return;
    }
    setSubmittingEscalate(true);
    try {
      await escalateComplaint(complaint.id, {
        reason: escalateReason,
        note: escalateNote.trim() || undefined,
      });
      toast.success(`Case #${complaint.complaint_id} successfully escalated to Supervisor!`);
      setEscalateModalOpen(false);
      onUpdate?.();
    } catch (err: any) {
      toast.error(err.response?.data?.detail || 'Failed to submit escalation.');
    } finally {
      setSubmittingEscalate(false);
    }
  };

  const overdue = isOverdue(complaint.sla_deadline) && !['resolved', 'closed', 'rejected'].includes(complaint.status);

  useEffect(() => {
    const fetchUpdates = async () => {
      setLoadingUpdates(true);
      try {
        const data = await getComplaintUpdates(complaint.id);
        setUpdates(data);
      } catch {
        // No updates endpoint, ignore
      } finally {
        setLoadingUpdates(false);
      }
    };
    fetchUpdates();
  }, [complaint.id]);

  useEffect(() => {
    if (user?.role === 'admin' || user?.role === 'staff') {
      getDepartments().then(setDepartments).catch(() => {});
    }
  }, [user]);

  useEffect(() => {
    if (selectedDept) {
      getUsers().then(u => setStaff(u.filter(x => x.department_id === selectedDept && x.role === 'staff'))).catch(() => {});
    }
  }, [selectedDept]);

  const handleUpvote = async () => {
    if (upvoting) return;
    setUpvoting(true);
    try {
      await upvoteComplaint(complaint.id);
      toast.success('Upvoted!');
      onUpdate?.();
    } catch {
      toast.error('Could not upvote');
    } finally {
      setUpvoting(false);
    }
  };

  const handleStatusUpdate = async () => {
    if (!comment.trim()) {
      toast.error('Comment is required');
      return;
    }
    setUpdating(true);
    try {
      await updateStatus(complaint.id, { status: newStatus, comment });
      toast.success('Status updated!');
      setShowStatusUpdate(false);
      setComment('');
      onUpdate?.();
    } catch {
      toast.error('Update failed');
    } finally {
      setUpdating(false);
    }
  };

  const handleAssign = async () => {
    if (!selectedDept) {
      toast.error('Select a department');
      return;
    }
    setUpdating(true);
    try {
      await assignComplaint(complaint.id, {
        department_id: selectedDept,
        assigned_to: selectedStaff || undefined,
      });
      toast.success('Complaint assigned!');
      setShowAssign(false);
      onUpdate?.();
    } catch {
      toast.error('Assignment failed');
    } finally {
      setUpdating(false);
    }
  };

  const statusOptions = ['pending', 'assigned', 'in_progress', 'resolved', 'closed', 'rejected'];

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div>
        <div className="flex items-start justify-between gap-3 flex-wrap">
          <div>
            <span className="text-xs font-mono text-slate-400">{complaint.complaint_id}</span>
            <h1 className="text-2xl font-bold text-white mt-1">{complaint.title}</h1>
          </div>
          <div className="flex flex-wrap gap-2">
            <Badge className={statusColor(complaint.status)}>{statusLabel(complaint.status)}</Badge>
            <Badge className={priorityColor(complaint.priority)}>{priorityLabel(complaint.priority)}</Badge>
          </div>
        </div>

        {complaint.is_escalated && (
          <div className="mt-3 p-4 rounded-xl bg-amber-500/15 border border-amber-500/40 text-amber-200 text-xs space-y-2.5 shadow-lg shadow-amber-500/5 animate-fade-in">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 font-bold text-amber-300 text-sm">
                <ShieldAlert className="w-4 h-4 text-amber-400" />
                <span>SUPERVISOR ESCALATION ACTIVE</span>
              </div>
              <span className="px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 text-[10px] font-bold border border-amber-500/30 uppercase">
                Under Administrative Review
              </span>
            </div>
            {complaint.escalations && complaint.escalations.length > 0 && (
              <div className="p-3 bg-navy-950/70 rounded-lg border border-navy-700/80 space-y-1.5">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <span className="font-semibold text-white">
                    Reason: <span className="text-amber-300">{complaint.escalations[0].reason}</span>
                  </span>
                  <span className="text-[10px] text-slate-400 font-mono">
                    {formatDate(complaint.escalations[0].created_at)}
                  </span>
                </div>
                {complaint.escalations[0].note && (
                  <p className="text-slate-300 italic text-[11px] mt-1 bg-navy-900/60 p-2 rounded">
                    "{complaint.escalations[0].note}"
                  </p>
                )}
                <p className="text-[10px] text-slate-500 pt-1">
                  Escalated by: <span className="text-slate-300 font-medium">{complaint.escalations[0].staff_name || 'Department Staff'}</span>
                </p>
              </div>
            )}
          </div>
        )}

        {overdue && !complaint.is_escalated && (
          <div className="mt-3 flex items-center gap-2 text-sm text-red-400 bg-red-400/10 border border-red-400/20 rounded-lg px-3 py-2">
            <AlertTriangle className="w-4 h-4" />
            SLA Deadline exceeded – this complaint is overdue
          </div>
        )}

        {complaint.is_duplicate && (
          <div className="mt-3 flex items-center gap-2 text-sm text-amber-400 bg-amber-400/10 border border-amber-400/20 rounded-lg px-3 py-2">
            <Copy className="w-4 h-4" />
            This complaint may be a duplicate of {complaint.duplicate_of}
          </div>
        )}
      </div>

      {/* Grid Info */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="bg-navy-700/30 rounded-xl p-4 space-y-3">
          <h3 className="text-sm font-semibold text-slate-300 uppercase tracking-wider">Details</h3>
          <InfoRow icon={<span>{categoryIcon(complaint.category)}</span>} label="Category" value={categoryLabel(complaint.category)} />
          <InfoRow icon={<User className="w-4 h-4" />} label="Submitted by" value={complaint.citizen_name} />
          <InfoRow icon={<Calendar className="w-4 h-4" />} label="Submitted" value={formatDate(complaint.created_at)} />
          <InfoRow icon={<Clock className="w-4 h-4" />} label="Last Updated" value={formatDate(complaint.updated_at)} />
          {complaint.sla_deadline && (
            <InfoRow
              icon={<AlertTriangle className="w-4 h-4" />}
              label="SLA Deadline"
              value={formatDate(complaint.sla_deadline)}
              valueClass={overdue ? 'text-red-400' : 'text-emerald-400'}
            />
          )}
        </div>

        <div className="bg-navy-700/30 rounded-xl p-4 space-y-3">
          <h3 className="text-sm font-semibold text-slate-300 uppercase tracking-wider">Assignment</h3>
          <InfoRow icon={<Building className="w-4 h-4" />} label="Department" value={complaint.department_name || 'Unassigned'} />
          <InfoRow icon={<User className="w-4 h-4" />} label="Assigned To" value={complaint.assigned_to_name || 'Unassigned'} />
          <InfoRow icon={<MapPin className="w-4 h-4" />} label="Location" value={complaint.location_address || 'No address'} />
          {complaint.resolved_at && (
            <InfoRow icon={<Clock className="w-4 h-4" />} label="Resolved At" value={formatDate(complaint.resolved_at)} />
          )}
          <div className="flex items-center gap-2 text-sm text-slate-400">
            <ThumbsUp className="w-4 h-4" />
            <span className="text-slate-500">Upvotes:</span>
            <span className="text-white font-medium">{complaint.upvotes}</span>
            {user?.role === 'citizen' && (
              <Button size="sm" variant="ghost" onClick={handleUpvote} loading={upvoting} className="ml-2">
                Upvote
              </Button>
            )}
          </div>
        </div>
      </div>

      {/* Description */}
      <div className="bg-navy-700/30 rounded-xl p-4">
        <h3 className="text-sm font-semibold text-slate-300 uppercase tracking-wider mb-3">Description</h3>
        <p className="text-slate-300 text-sm leading-relaxed whitespace-pre-wrap">{complaint.description}</p>
      </div>

      {/* Image */}
      {complaint.image_url && (
        <div className="bg-navy-700/30 rounded-xl p-4">
          <h3 className="text-sm font-semibold text-slate-300 uppercase tracking-wider mb-3">Attached Image</h3>
          <img
            src={`http://localhost:8000${complaint.image_url}`}
            alt="Complaint"
            className="rounded-lg max-h-64 object-cover"
          />
        </div>
      )}

      {/* Actions */}
      {(user?.role === 'admin' || user?.role === 'staff') && (
        <div className="flex flex-wrap gap-3">
          {user.role === 'admin' && (
            <Button variant="secondary" icon={<Building className="w-4 h-4" />} onClick={() => setShowAssign(!showAssign)}>
              Assign
            </Button>
          )}
          <Button variant="secondary" icon={<ChevronDown className="w-4 h-4" />} onClick={() => setShowStatusUpdate(!showStatusUpdate)}>
            Update Status
          </Button>
          {user?.role === 'staff' && overdue && !complaint.is_escalated && (
            <Button
              variant="outline"
              className="text-red-400 border-red-500/40 hover:bg-red-500/10 font-semibold"
              icon={<ShieldAlert className="w-4 h-4" />}
              onClick={() => setEscalateModalOpen(true)}
            >
              Escalate to Supervisor
            </Button>
          )}
        </div>
      )}

      {/* Assign Form */}
      {showAssign && (
        <div className="bg-navy-700/30 rounded-xl p-4 space-y-3">
          <h3 className="text-sm font-semibold text-slate-300">Assign Complaint</h3>
          <div>
            <label className="block text-xs text-slate-400 mb-1">Department</label>
            <select
              value={selectedDept}
              onChange={e => setSelectedDept(e.target.value)}
              className="w-full bg-navy-800 border border-navy-600 rounded-lg text-white px-3 py-2 text-sm"
            >
              <option value="">Select department...</option>
              {departments.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
            </select>
          </div>
          {staff.length > 0 && (
            <div>
              <label className="block text-xs text-slate-400 mb-1">Staff Member (optional)</label>
              <select
                value={selectedStaff}
                onChange={e => setSelectedStaff(e.target.value)}
                className="w-full bg-navy-800 border border-navy-600 rounded-lg text-white px-3 py-2 text-sm"
              >
                <option value="">Unassigned</option>
                {staff.map(s => <option key={s.id} value={s.id}>{s.full_name}</option>)}
              </select>
            </div>
          )}
          <Button onClick={handleAssign} loading={updating}>Confirm Assignment</Button>
        </div>
      )}

      {/* Status Update Form */}
      {showStatusUpdate && (
        <div className="bg-navy-700/30 rounded-xl p-4 space-y-3">
          <h3 className="text-sm font-semibold text-slate-300">Update Status</h3>
          <div>
            <label className="block text-xs text-slate-400 mb-1">New Status</label>
            <select
              value={newStatus}
              onChange={e => setNewStatus(e.target.value as any)}
              className="w-full bg-navy-800 border border-navy-600 rounded-lg text-white px-3 py-2 text-sm"
            >
              {statusOptions.map(s => <option key={s} value={s}>{statusLabel(s as any)}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-xs text-slate-400 mb-1">Comment *</label>
            <textarea
              value={comment}
              onChange={e => setComment(e.target.value)}
              rows={3}
              placeholder="Add a comment about this status change..."
              className="w-full bg-navy-800 border border-navy-600 rounded-lg text-white px-3 py-2 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>
          <Button onClick={handleStatusUpdate} loading={updating}>Update Status</Button>
        </div>
      )}

      {/* Timeline */}
      {updates.length > 0 && (
        <div>
          <h3 className="text-sm font-semibold text-slate-300 uppercase tracking-wider mb-4">Activity Timeline</h3>
          <div className="space-y-3">
            {updates.map((update, i) => (
              <div key={update.id} className="flex gap-3">
                <div className="flex flex-col items-center">
                  <div className="w-2 h-2 rounded-full bg-emerald-500 mt-1 flex-shrink-0" />
                  {i < updates.length - 1 && <div className="w-0.5 h-full bg-navy-700 mt-1" />}
                </div>
                <div className="pb-3 flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <Badge className={statusColor(update.status)}>{statusLabel(update.status)}</Badge>
                    <span className="text-xs text-slate-500">{formatDate(update.created_at)}</span>
                  </div>
                  {update.comment && (
                    <p className="text-sm text-slate-300 mt-1">{update.comment}</p>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
      {/* Escalation Modal */}
      <Modal
        isOpen={escalateModalOpen}
        onClose={() => !submittingEscalate && setEscalateModalOpen(false)}
        title={`Escalate Case #${complaint.complaint_id} to Supervisor`}
      >
        <form onSubmit={handleEscalateSubmit} className="space-y-4">
          <div className="p-3.5 bg-navy-800/80 rounded-xl border border-navy-700 space-y-1.5 text-xs">
            <div className="flex items-center justify-between">
              <span className="font-bold text-white text-sm">#{complaint.complaint_id}</span>
              <Badge className={statusColor(complaint.status)}>{statusLabel(complaint.status)}</Badge>
            </div>
            <p className="text-slate-300 font-medium">{complaint.title}</p>
            <div className="flex justify-between items-center text-[11px] pt-1 text-slate-400">
              <span>Dept: {complaint.department_name || 'Assigned'}</span>
              <span className="text-red-400 font-semibold">SLA: {formatDate(complaint.sla_deadline)}</span>
            </div>
          </div>

          <Select
            label="Escalation Reason *"
            value={escalateReason}
            onChange={(e) => setEscalateReason(e.target.value)}
            options={[
              { value: 'Exceeded SLA Resolution Window', label: 'Exceeded SLA Resolution Window' },
              { value: 'Requires Additional Municipal Budget', label: 'Requires Additional Municipal Budget' },
              { value: 'Specialized Heavy Machinery / Contractor Required', label: 'Specialized Heavy Machinery / Contractor Required' },
              { value: 'Inter-departmental Coordination Blocked', label: 'Inter-departmental Coordination Blocked' },
              { value: 'Unsafe Site / Police Assistance Needed', label: 'Unsafe Site / Police Assistance Needed' },
              { value: 'Contractor Delay / Manpower Shortage', label: 'Contractor Delay / Manpower Shortage' },
              { value: 'Other Operational Impediment', label: 'Other Operational Impediment' },
            ]}
          />

          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1">
              Staff Explanation / Justification Note *
            </label>
            <textarea
              rows={3}
              required
              value={escalateNote}
              onChange={(e) => setEscalateNote(e.target.value)}
              placeholder="State the roadblock, reasons for SLA breach, and required supervisory action..."
              className="w-full bg-navy-800 border border-navy-600 rounded-lg p-2.5 text-white text-xs focus:outline-none focus:ring-2 focus:ring-red-500"
            />
          </div>

          <div className="flex justify-end gap-3 pt-3 border-t border-navy-700">
            <Button
              type="button"
              variant="ghost"
              disabled={submittingEscalate}
              onClick={() => setEscalateModalOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              loading={submittingEscalate}
              disabled={submittingEscalate}
              className="bg-red-600 hover:bg-red-700 text-white"
              icon={<Send className="w-4 h-4" />}
            >
              Confirm Escalation
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

const InfoRow: React.FC<{
  icon: React.ReactNode;
  label: string;
  value: string;
  valueClass?: string;
}> = ({ icon, label, value, valueClass = 'text-white' }) => (
  <div className="flex items-start gap-2 text-sm">
    <span className="text-slate-400 mt-0.5 flex-shrink-0">{icon}</span>
    <span className="text-slate-500 min-w-[90px] flex-shrink-0">{label}:</span>
    <span className={`${valueClass} flex-1`}>{value}</span>
  </div>
);

export default ComplaintDetail;
