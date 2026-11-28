import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';
import { getComplaints, updateStatus, escalateComplaint, claimComplaint } from '../../api/complaints';
import { Complaint, ComplaintStatus } from '../../types';
import { LoadingSpinner } from '../../components/UI/LoadingSpinner';
import { Card } from '../../components/UI/Card';
import { Select } from '../../components/UI/Select';
import { Button } from '../../components/UI/Button';
import { Modal } from '../../components/UI/Modal';
import { Badge } from '../../components/UI/Badge';
import {
  statusColor,
  priorityColor,
  statusLabel,
  priorityLabel,
  categoryLabel,
  formatDate,
  isOverdue,
} from '../../utils/helpers';
import {
  CheckCircle2,
  AlertTriangle,
  Edit,
  Eye,
  ShieldAlert,
  Building,
  Calendar,
  Clock,
  Send,
  UserCheck,
  Layers,
} from 'lucide-react';
import toast from 'react-hot-toast';

export const StaffQueuePage: React.FC = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState<'my' | 'dept'>('my');
  const [complaints, setComplaints] = useState<Complaint[]>([]);
  const [loading, setLoading] = useState(true);
  const [claimingId, setClaimingId] = useState<string | null>(null);

  // Status update modal
  const [statusModalOpen, setStatusModalOpen] = useState(false);
  const [selectedComplaint, setSelectedComplaint] = useState<Complaint | null>(null);
  const [newStatus, setNewStatus] = useState<ComplaintStatus>('in_progress');
  const [comment, setComment] = useState('');
  const [submittingStatus, setSubmittingStatus] = useState(false);

  // Escalation modal state
  const [escalateModalOpen, setEscalateModalOpen] = useState(false);
  const [escalateTarget, setEscalateTarget] = useState<Complaint | null>(null);
  const [escalateReason, setEscalateReason] = useState('Exceeded SLA Resolution Window');
  const [escalateNote, setEscalateNote] = useState('');
  const [submittingEscalate, setSubmittingEscalate] = useState(false);

  const fetchStaffQueue = async () => {
    setLoading(true);
    try {
      const res = await getComplaints({
        department_id: user?.department_id || undefined,
        limit: 50,
      });

      const items = Array.isArray(res?.items) ? res.items : (Array.isArray(res) ? res : []);
      if (activeTab === 'my') {
        setComplaints(items.filter((c) => c.assigned_to === user?.id));
      } else {
        setComplaints(items);
      }
    } catch (err) {
      console.error(err);
      toast.error('Failed to load department queue.');
    } finally {
      setLoading(false);
    }
  };

  const handleClaimTicket = async (complaintId: string) => {
    setClaimingId(complaintId);
    try {
      await claimComplaint(complaintId);
      toast.success('Ticket successfully claimed! Assigned to you.');
      fetchStaffQueue();
    } catch (err: any) {
      toast.error(err?.response?.data?.detail || 'Failed to claim complaint ticket.');
    } finally {
      setClaimingId(null);
    }
  };

  useEffect(() => {
    fetchStaffQueue();
  }, [activeTab]);

  const openStatusModal = (complaint: Complaint) => {
    setSelectedComplaint(complaint);
    setNewStatus(complaint.status);
    setComment('');
    setStatusModalOpen(true);
  };

  const handleStatusSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedComplaint) return;
    setSubmittingStatus(true);
    try {
      await updateStatus(selectedComplaint.id, {
        status: newStatus,
        comment: comment || `Status updated to ${statusLabel(newStatus)}`,
      });
      toast.success('Complaint status updated.');
      setStatusModalOpen(false);
      fetchStaffQueue();
    } catch (err) {
      toast.error('Failed to update status.');
    } finally {
      setSubmittingStatus(false);
    }
  };

  const openEscalateModal = (complaint?: Complaint) => {
    const target = complaint || overdueComplaints[0] || null;
    setEscalateTarget(target);
    setEscalateReason('Exceeded SLA Resolution Window');
    setEscalateNote('');
    setEscalateModalOpen(true);
  };

  const handleEscalateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!escalateTarget) {
      toast.error('No complaint selected for escalation.');
      return;
    }
    if (!escalateReason.trim()) {
      toast.error('Please specify an escalation reason.');
      return;
    }

    setSubmittingEscalate(true);
    try {
      await escalateComplaint(escalateTarget.id, {
        reason: escalateReason,
        note: escalateNote.trim() || undefined,
      });
      toast.success(`Complaint #${escalateTarget.complaint_id} successfully escalated to Supervisor!`);
      setEscalateModalOpen(false);
      fetchStaffQueue();
    } catch (err: any) {
      const msg = err.response?.data?.detail || 'Failed to submit escalation request.';
      toast.error(msg);
    } finally {
      setSubmittingEscalate(false);
    }
  };

  const overdueComplaints = complaints.filter(
    (c) => isOverdue(c.sla_deadline) && !['resolved', 'closed', 'rejected'].includes(c.status)
  );
  const overdueCount = overdueComplaints.length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-white">Department Action Queue</h1>
          <p className="text-xs text-slate-400">
            Assigned complaints, field investigations, and direct resolution dispatch.
          </p>
        </div>

        {/* Tab switcher */}
        <div className="flex bg-[#0a1628] p-1 rounded-xl border border-navy-700">
          <button
            onClick={() => setActiveTab('my')}
            className={`px-4 py-1.5 rounded-lg text-xs font-semibold transition-all ${
              activeTab === 'my'
                ? 'bg-emerald-500 text-white shadow-sm'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            Assigned to Me
          </button>
          <button
            onClick={() => setActiveTab('dept')}
            className={`px-4 py-1.5 rounded-lg text-xs font-semibold transition-all ${
              activeTab === 'dept'
                ? 'bg-emerald-500 text-white shadow-sm'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            All Department Work
          </button>
        </div>
      </div>

      {/* Overdue alert banner if any */}
      {overdueCount > 0 && (
        <div className="p-4 rounded-xl bg-red-500/10 border border-red-500/30 text-red-400 text-xs font-semibold flex items-center justify-between gap-4 animate-fade-in shadow-lg shadow-red-500/5">
          <div className="flex items-center space-x-2">
            <AlertTriangle className="w-4 h-4 flex-shrink-0 animate-bounce" />
            <span>
              Action Required: {overdueCount} complaint{overdueCount > 1 ? 's' : ''} have exceeded the department SLA resolution threshold!
            </span>
          </div>
          <button
            onClick={() => openEscalateModal(overdueComplaints[0])}
            className="px-3 py-1.5 rounded-lg bg-red-500/20 hover:bg-red-500/30 text-red-300 border border-red-500/40 font-bold transition-all flex items-center gap-1.5 flex-shrink-0"
          >
            <ShieldAlert className="w-3.5 h-3.5" />
            <span>Escalate to Supervisor</span>
          </button>
        </div>
      )}

      {/* Queue items */}
      {loading ? (
        <div className="p-16 flex justify-center">
          <LoadingSpinner size="lg" />
        </div>
      ) : complaints.length === 0 ? (
        <Card className="p-12 text-center border-dashed border-navy-700">
          <CheckCircle2 className="w-8 h-8 text-emerald-400 mx-auto mb-2" />
          <h3 className="text-base font-semibold text-white">Queue is clear!</h3>
          <p className="text-xs text-slate-400 mt-1">
            No active pending assignments in this queue currently.
          </p>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {complaints.map((c) => {
            const overdue =
              isOverdue(c.sla_deadline) &&
              !['resolved', 'closed', 'rejected'].includes(c.status);

            return (
              <Card
                key={c.id}
                className={`p-5 relative transition-all ${
                  c.is_escalated
                    ? 'border-amber-500/50 bg-gradient-to-br from-[#0a1628] to-amber-950/10'
                    : overdue
                    ? 'border-red-500/40 bg-gradient-to-br from-[#0a1628] to-red-950/10'
                    : 'border-navy-700'
                }`}
              >
                <div className="flex items-start justify-between gap-3 mb-2">
                  <div>
                    <div className="flex items-center space-x-2 flex-wrap gap-y-1">
                      <span className="font-mono text-xs text-slate-400 font-bold">
                        {c.complaint_id}
                      </span>

                      {/* Ownership badge */}
                      {c.assigned_to === user?.id ? (
                        <span className="text-[10px] bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 px-2 py-0.5 rounded font-bold flex items-center gap-1">
                          <CheckCircle2 className="w-3 h-3 text-emerald-400" />
                          Claimed by You
                        </span>
                      ) : !c.assigned_to ? (
                        <span className="text-[10px] bg-amber-500/20 text-amber-300 border border-amber-500/40 px-2 py-0.5 rounded font-bold flex items-center gap-1 animate-pulse">
                          ⚡ Available to Claim
                        </span>
                      ) : (
                        <span className="text-[10px] bg-sky-500/20 text-sky-300 border border-sky-500/40 px-2 py-0.5 rounded font-medium flex items-center gap-1">
                          Assigned: {c.assigned_to_name}
                        </span>
                      )}

                      {c.master_issue_id && (
                        <span className="text-[10px] bg-purple-500/20 text-purple-300 border border-purple-500/40 px-2 py-0.5 rounded font-bold flex items-center gap-1">
                          <Layers className="w-3 h-3 text-purple-400" />
                          {c.master_issue_id}
                        </span>
                      )}

                      {c.is_escalated ? (
                        <span className="text-[10px] bg-amber-500/20 text-amber-300 border border-amber-500/40 px-2 py-0.5 rounded font-bold flex items-center gap-1">
                          <ShieldAlert className="w-3 h-3 text-amber-400" />
                          ESCALATED TO SUPERVISOR
                        </span>
                      ) : overdue ? (
                        <span className="text-[10px] bg-red-500/20 text-red-400 border border-red-500/30 px-1.5 py-0.5 rounded font-bold">
                          BREACHED SLA
                        </span>
                      ) : null}
                    </div>
                    <h3 className="text-white font-semibold text-sm mt-1">{c.title}</h3>
                  </div>
                  <div className="flex items-center space-x-1.5">
                    {/* Claim Ticket Action Button */}
                    {!c.assigned_to && (
                      <button
                        onClick={() => handleClaimTicket(c.id)}
                        disabled={claimingId === c.id}
                        className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1 shadow-sm transition-all"
                        title="Claim Ticket Ownership"
                      >
                        <UserCheck className="w-3.5 h-3.5" />
                        <span>{claimingId === c.id ? 'Claiming...' : 'Claim Ticket'}</span>
                      </button>
                    )}

                    {/* Escalation button for overdue non-escalated cases */}
                    {overdue && !c.is_escalated && (
                      <button
                        onClick={() => openEscalateModal(c)}
                        className="px-2 py-1.5 rounded-lg bg-red-500/10 hover:bg-red-500/20 text-red-400 border border-red-500/30 text-xs font-semibold flex items-center gap-1 transition-all"
                        title="Escalate Overdue Issue"
                      >
                        <ShieldAlert className="w-3.5 h-3.5" />
                        <span className="hidden sm:inline">Escalate</span>
                      </button>
                    )}
                    <button
                      onClick={() => openStatusModal(c)}
                      className="p-1.5 rounded-lg bg-emerald-500/10 text-emerald-400 hover:bg-emerald-500/20 border border-emerald-500/30"
                      title="Update Status"
                    >
                      <Edit className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => navigate(`/complaints/${c.id}`)}
                      className="p-1.5 rounded-lg bg-navy-700 text-slate-300 hover:text-white"
                      title="Details"
                    >
                      <Eye className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <p className="text-xs text-slate-400 line-clamp-2 mb-3">{c.description}</p>

                <div className="flex flex-wrap gap-2 text-xs mb-3">
                  <Badge className={statusColor(c.status)}>{statusLabel(c.status)}</Badge>
                  <Badge className={priorityColor(c.priority)}>
                    {priorityLabel(c.priority)}
                  </Badge>
                  <Badge className="text-slate-400 bg-navy-800 border-navy-700">
                    {categoryLabel(c.category)}
                  </Badge>
                </div>

                <div className="flex items-center justify-between text-[11px] text-slate-500 pt-2 border-t border-navy-700/60">
                  <span>Filed by: {c.citizen_name}</span>
                  <span>{formatDate(c.created_at)}</span>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* Status Update Modal */}
      <Modal
        isOpen={statusModalOpen}
        onClose={() => setStatusModalOpen(false)}
        title={`Update Case #${selectedComplaint?.complaint_id}`}
      >
        <form onSubmit={handleStatusSubmit} className="space-y-4">
          <Select
            label="Resolution Status *"
            value={newStatus}
            onChange={(e) => setNewStatus(e.target.value as ComplaintStatus)}
            options={[
              { value: 'pending', label: 'Pending' },
              { value: 'assigned', label: 'Assigned' },
              { value: 'in_progress', label: 'In Progress (Field Work Started)' },
              { value: 'resolved', label: 'Resolved (Issue Solved)' },
              { value: 'closed', label: 'Closed' },
              { value: 'rejected', label: 'Rejected' },
            ]}
          />

          <div>
            <label className="block text-sm font-medium text-slate-300 mb-1.5">
              Work Log / Resolution Notes
            </label>
            <textarea
              rows={3}
              className="w-full bg-navy-800 border border-navy-600 rounded-lg p-3 text-white text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
              placeholder="e.g. Dispatched road repair crew, filled pothole with bitumen patch."
              value={comment}
              onChange={(e) => setComment(e.target.value)}
            />
          </div>

          <div className="flex justify-end space-x-3 pt-4 border-t border-navy-700">
            <Button
              type="button"
              variant="ghost"
              onClick={() => setStatusModalOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" loading={submittingStatus}>
              Commit Status Update
            </Button>
          </div>
        </form>
      </Modal>

      {/* Professional Supervisor Escalation Modal */}
      <Modal
        isOpen={escalateModalOpen}
        onClose={() => !submittingEscalate && setEscalateModalOpen(false)}
        title="Escalate Overdue Complaint to Supervisor"
      >
        {escalateTarget && (
          <form onSubmit={handleEscalateSubmit} className="space-y-5">
            {/* Target Case Selector (if multiple overdue cases available) */}
            {overdueComplaints.length > 1 && (
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5 uppercase tracking-wider">
                  Select Overdue Case to Escalate
                </label>
                <select
                  value={escalateTarget.id}
                  onChange={(e) => {
                    const match = overdueComplaints.find((c) => c.id === e.target.value);
                    if (match) setEscalateTarget(match);
                  }}
                  className="w-full bg-navy-800 border border-navy-600 rounded-lg p-2.5 text-xs text-white focus:outline-none focus:ring-2 focus:ring-red-500"
                >
                  {overdueComplaints.map((c) => (
                    <option key={c.id} value={c.id}>
                      #{c.complaint_id} - {c.title.substring(0, 45)}...
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* Complaint Context Summary Card */}
            <div className="p-4 rounded-xl bg-navy-800/80 border border-navy-700/80 space-y-2.5 text-xs">
              <div className="flex items-center justify-between border-b border-navy-700/60 pb-2">
                <span className="font-mono text-emerald-400 font-bold text-sm">
                  #{escalateTarget.complaint_id}
                </span>
                <Badge className={statusColor(escalateTarget.status)}>
                  {statusLabel(escalateTarget.status)}
                </Badge>
              </div>

              <div>
                <span className="text-slate-400 block text-[11px]">Title:</span>
                <p className="font-semibold text-white text-sm mt-0.5">{escalateTarget.title}</p>
              </div>

              <div className="grid grid-cols-2 gap-3 pt-1">
                <div>
                  <span className="text-slate-400 flex items-center gap-1 text-[11px]">
                    <Building className="w-3.5 h-3.5 text-slate-400" />
                    Department:
                  </span>
                  <p className="text-slate-200 font-medium mt-0.5">
                    {escalateTarget.department_name || 'Assigned Department'}
                  </p>
                </div>

                <div>
                  <span className="text-slate-400 flex items-center gap-1 text-[11px]">
                    <Clock className="w-3.5 h-3.5 text-red-400" />
                    SLA Deadline:
                  </span>
                  <p className="text-red-400 font-bold mt-0.5 flex items-center gap-1">
                    <span>{formatDate(escalateTarget.sla_deadline)}</span>
                    <span className="text-[10px] bg-red-500/20 px-1 py-0.2 rounded font-bold">
                      EXCEEDED
                    </span>
                  </p>
                </div>
              </div>
            </div>

            {/* Escalation Reason */}
            <Select
              label="Primary Escalation Trigger *"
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

            {/* Detailed Escalation Note */}
            <div>
              <label className="block text-sm font-medium text-slate-300 mb-1.5">
                Staff Escalation Note & Requested Intervention *
              </label>
              <textarea
                rows={3}
                required
                className="w-full bg-navy-800 border border-navy-600 rounded-lg p-3 text-white text-sm focus:outline-none focus:ring-2 focus:ring-red-500"
                placeholder="Explain the specific blocker preventing field resolution, why supervisor intervention is needed, and any resource requirements..."
                value={escalateNote}
                onChange={(e) => setEscalateNote(e.target.value)}
              />
              <p className="text-[11px] text-slate-500 mt-1">
                This notice will immediately flag the case in the Administrator command portal and generate an urgent supervisory notification.
              </p>
            </div>

            {/* Modal Actions */}
            <div className="flex justify-end space-x-3 pt-4 border-t border-navy-700">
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
                className="bg-red-600 hover:bg-red-700 text-white font-semibold shadow-lg shadow-red-600/30"
                icon={<Send className="w-4 h-4" />}
              >
                Confirm Escalation
              </Button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
};

export default StaffQueuePage;
