import React, { useState, useEffect } from 'react';
import {
  MapPin, ThumbsUp, User, Calendar, Clock, AlertTriangle,
  Copy, Building, ChevronDown, ShieldAlert, Send, Film,
  Image as ImageIcon, Layers, Play, CheckCircle2, RefreshCw,
  ExternalLink, UserCheck, Shield
} from 'lucide-react';
import {
  Complaint, ComplaintUpdate, ComplaintAssignment,
  ComplaintMedia, MasterIssue, Department, User as UserType
} from '../../types';
import Badge from '../UI/Badge';
import Button from '../UI/Button';
import { Modal } from '../UI/Modal';
import { Select } from '../UI/Select';
import {
  statusColor, priorityColor, categoryLabel, statusLabel,
  priorityLabel, formatDate, isOverdue, categoryIcon
} from '../../utils/helpers';
import {
  getComplaintUpdates, upvoteComplaint, updateStatus,
  assignComplaint, escalateComplaint, claimComplaint,
  getComplaintAssignments, unmergeComplaint, getMasterIssue
} from '../../api/complaints';
import { getDepartments, getUsers } from '../../api/users';
import { useAuth } from '../../hooks/useAuth';
import toast from 'react-hot-toast';

interface ComplaintDetailProps {
  complaint: Complaint;
  onUpdate?: () => void;
}

export const ComplaintDetail: React.FC<ComplaintDetailProps> = ({ complaint, onUpdate }) => {
  const { user } = useAuth();
  const [updates, setUpdates] = useState<ComplaintUpdate[]>(complaint.updates_history || []);
  const [assignments, setAssignments] = useState<ComplaintAssignment[]>(complaint.assignment_history || []);
  const [loadingAssignments, setLoadingAssignments] = useState(false);
  const [loadingUpdates, setLoadingUpdates] = useState(false);
  const [upvoting, setUpvoting] = useState(false);
  const [claiming, setClaiming] = useState(false);

  // Status & Assignment forms
  const [showStatusUpdate, setShowStatusUpdate] = useState(false);
  const [showAssign, setShowAssign] = useState(false);
  const [newStatus, setNewStatus] = useState(complaint.status);
  const [comment, setComment] = useState('');
  const [updating, setUpdating] = useState(false);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [staff, setStaff] = useState<UserType[]>([]);
  const [selectedDept, setSelectedDept] = useState(complaint.department_id || '');
  const [selectedStaff, setSelectedStaff] = useState(complaint.assigned_to || '');

  // Media lightboxes
  const [activeMedia, setActiveMedia] = useState<ComplaintMedia | null>(null);
  const [videoModalOpen, setVideoModalOpen] = useState(false);
  const [activeVideoUrl, setActiveVideoUrl] = useState<string | null>(null);

  // Master Issue modal
  const [masterIssueModalOpen, setMasterIssueModalOpen] = useState(false);
  const [masterIssueData, setMasterIssueData] = useState<MasterIssue | null>(null);
  const [loadingMasterIssue, setLoadingMasterIssue] = useState(false);
  const [unmerging, setUnmerging] = useState(false);

  // Escalation state
  const [escalateModalOpen, setEscalateModalOpen] = useState(false);
  const [escalateReason, setEscalateReason] = useState('Exceeded SLA Resolution Window');
  const [escalateNote, setEscalateNote] = useState('');
  const [submittingEscalate, setSubmittingEscalate] = useState(false);

  const overdue = isOverdue(complaint.sla_deadline) && !['resolved', 'closed', 'rejected'].includes(complaint.status);

  // Fetch updates and assignment audit trail
  useEffect(() => {
    const fetchHistory = async () => {
      setLoadingUpdates(true);
      setLoadingAssignments(true);
      try {
        const [updatesData, assignmentsData] = await Promise.all([
          getComplaintUpdates(complaint.id).catch(() => []),
          getComplaintAssignments(complaint.id).catch(() => []),
        ]);
        setUpdates(updatesData);
        setAssignments(assignmentsData);
      } finally {
        setLoadingUpdates(false);
        setLoadingAssignments(false);
      }
    };
    fetchHistory();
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

  const handleClaim = async () => {
    setClaiming(true);
    try {
      await claimComplaint(complaint.id);
      toast.success('Ticket claimed successfully! You now own this complaint.');
      onUpdate?.();
    } catch (err: any) {
      toast.error(err?.response?.data?.detail || 'Failed to claim ticket');
    } finally {
      setClaiming(false);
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

  const handleOpenMasterIssue = async () => {
    if (!complaint.master_issue_id) return;
    setMasterIssueModalOpen(true);
    setLoadingMasterIssue(true);
    try {
      const data = await getMasterIssue(complaint.master_issue_id);
      setMasterIssueData(data);
    } catch (err) {
      toast.error('Failed to load Master Issue details.');
    } finally {
      setLoadingMasterIssue(false);
    }
  };

  const handleUnmerge = async () => {
    if (!confirm(`Are you sure you want to separate report #${complaint.complaint_id} from Master Issue #${complaint.master_issue_id}?`)) {
      return;
    }
    setUnmerging(true);
    try {
      await unmergeComplaint(complaint.id, 'Separated by Administrator in complaint detail');
      toast.success('Report successfully separated from Master Issue.');
      setMasterIssueModalOpen(false);
      onUpdate?.();
    } catch (err: any) {
      toast.error(err?.response?.data?.detail || 'Failed to separate report.');
    } finally {
      setUnmerging(false);
    }
  };

  const statusOptions = ['pending', 'assigned', 'in_progress', 'resolved', 'closed', 'rejected'];

  // Media collection: either new multi-media attachments or legacy image_url fallback
  const mediaList: ComplaintMedia[] = (complaint.media_attachments && complaint.media_attachments.length > 0)
    ? complaint.media_attachments
    : (complaint.image_url ? [{
        id: 'legacy-1',
        complaint_id: complaint.id,
        media_type: 'image',
        file_url: complaint.image_url,
        thumbnail_url: complaint.image_url,
        status: 'ready',
        created_at: complaint.created_at,
      }] : []);

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div>
        <div className="flex items-start justify-between gap-3 flex-wrap">
          <div>
            <div className="flex items-center gap-2 flex-wrap mb-1">
              <span className="text-xs font-mono font-bold text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-2 py-0.5 rounded">
                Report #{complaint.report_id || complaint.complaint_id}
              </span>
              {complaint.citizen_unique_id && (
                <span className="text-xs font-mono text-slate-400 bg-navy-900 border border-navy-700 px-2 py-0.5 rounded">
                  Citizen: {complaint.citizen_unique_id}
                </span>
              )}
              {complaint.master_issue_id && (
                <button
                  onClick={handleOpenMasterIssue}
                  className="inline-flex items-center gap-1.5 text-xs text-purple-300 bg-purple-500/20 hover:bg-purple-500/30 border border-purple-500/40 rounded-full px-2.5 py-0.5 font-bold transition-all"
                >
                  <Layers className="w-3.5 h-3.5 text-purple-400" />
                  <span>Master Issue #{complaint.master_issue_id}</span>
                  <ExternalLink className="w-3 h-3 text-purple-300 ml-0.5" />
                </button>
              )}
            </div>
            <h1 className="text-2xl font-bold text-white mt-1">{complaint.title}</h1>
          </div>
          <div className="flex flex-wrap gap-2">
            <Badge className={statusColor(complaint.status)}>{statusLabel(complaint.status)}</Badge>
            <Badge className={priorityColor(complaint.priority)}>{priorityLabel(complaint.priority)}</Badge>
          </div>
        </div>

        {/* Master Issue Banner */}
        {complaint.master_issue_id && (
          <div className="mt-3 p-3.5 rounded-xl bg-purple-500/10 border border-purple-500/30 text-purple-200 text-xs flex items-center justify-between gap-3 flex-wrap shadow-lg shadow-purple-500/5">
            <div className="flex items-center space-x-2">
              <Layers className="w-4 h-4 text-purple-400 flex-shrink-0" />
              <span>
                <strong>Consolidated Master Issue:</strong> This report is grouped under Master Issue{' '}
                <span className="font-mono font-bold text-white">#{complaint.master_issue_id}</span>.
              </span>
            </div>
            <button
              onClick={handleOpenMasterIssue}
              className="px-3 py-1 bg-purple-600 hover:bg-purple-700 text-white rounded-lg font-semibold text-xs transition-colors flex items-center gap-1"
            >
              <span>View All Linked Reports</span>
            </button>
          </div>
        )}

        {/* Escalation Alert */}
        {complaint.is_escalated && (
          <div className="mt-3 p-4 rounded-xl bg-amber-500/15 border border-amber-500/40 text-amber-200 text-xs space-y-2.5 shadow-lg shadow-amber-500/5">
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

        {complaint.is_duplicate && !complaint.master_issue_id && (
          <div className="mt-3 flex items-center gap-2 text-sm text-amber-400 bg-amber-400/10 border border-amber-400/20 rounded-lg px-3 py-2">
            <Copy className="w-4 h-4" />
            Flagged as potential duplicate of {complaint.duplicate_of}{' '}
            {complaint.duplicate_confidence ? `(${Math.round(complaint.duplicate_confidence * 100)}% match)` : ''}
          </div>
        )}
      </div>

      {/* Grid Info */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="bg-navy-700/30 rounded-xl p-4 space-y-3">
          <h3 className="text-sm font-semibold text-slate-300 uppercase tracking-wider">Details</h3>
          <InfoRow icon={<span>{categoryIcon(complaint.category)}</span>} label="Category" value={categoryLabel(complaint.category)} />
          <InfoRow
            icon={<User className="w-4 h-4" />}
            label="Submitted by"
            value={`${complaint.citizen_name} ${complaint.citizen_unique_id ? `(${complaint.citizen_unique_id})` : ''}`}
          />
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
          <h3 className="text-sm font-semibold text-slate-300 uppercase tracking-wider">Assignment & Ownership</h3>
          <InfoRow icon={<Building className="w-4 h-4" />} label="Department" value={complaint.department_name || 'Unassigned'} />
          <InfoRow
            icon={<UserCheck className="w-4 h-4" />}
            label="Assigned To"
            value={complaint.assigned_to_name ? complaint.assigned_to_name : (
              <span className="text-amber-400 font-medium">Unclaimed (Available in Queue)</span>
            )}
          />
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

      {/* Multi-Media Evidence Gallery */}
      {mediaList.length > 0 && (
        <div className="bg-navy-700/30 rounded-xl p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-300 uppercase tracking-wider">
              Evidence Attachments ({mediaList.length})
            </h3>
            <span className="text-xs text-slate-500">WebP Compressed & Video Posters</span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
            {mediaList.map((med, index) => {
              const fullUrl = med.file_url.startsWith('http')
                ? med.file_url
                : `http://localhost:8000${med.file_url}`;
              const thumbUrl = med.thumbnail_url
                ? (med.thumbnail_url.startsWith('http') ? med.thumbnail_url : `http://localhost:8000${med.thumbnail_url}`)
                : fullUrl;

              return (
                <div
                  key={med.id || index}
                  className="group relative rounded-xl overflow-hidden border border-navy-700 bg-navy-950 aspect-video flex items-center justify-center cursor-pointer hover:border-emerald-500/60 transition-all shadow-md"
                  onClick={() => {
                    if (med.media_type === 'video') {
                      setActiveVideoUrl(fullUrl);
                      setVideoModalOpen(true);
                    } else {
                      setActiveMedia(med);
                    }
                  }}
                >
                  <img src={thumbUrl} alt="Evidence" className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300" />
                  {med.media_type === 'video' ? (
                    <div className="absolute inset-0 bg-black/40 flex items-center justify-center">
                      <div className="w-10 h-10 rounded-full bg-emerald-500/90 text-white flex items-center justify-center shadow-lg group-hover:scale-110 transition-transform">
                        <Play className="w-5 h-5 ml-0.5 fill-current" />
                      </div>
                      <span className="absolute bottom-2 right-2 px-1.5 py-0.5 rounded bg-black/70 text-[10px] text-white font-mono">
                        VIDEO
                      </span>
                    </div>
                  ) : (
                    <div className="absolute inset-0 bg-black/20 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity">
                      <ImageIcon className="w-6 h-6 text-white drop-shadow" />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Action Buttons */}
      <div className="flex flex-wrap gap-3">
        {/* Staff Self-Claim Ticket */}
        {user?.role === 'staff' && complaint.assigned_to !== user.id && (
          <Button
            className="bg-emerald-600 hover:bg-emerald-700 text-white font-semibold"
            icon={<UserCheck className="w-4 h-4" />}
            loading={claiming}
            onClick={handleClaim}
          >
            Claim Ticket (Take Ownership)
          </Button>
        )}

        {user?.role === 'admin' && (
          <Button variant="secondary" icon={<Building className="w-4 h-4" />} onClick={() => setShowAssign(!showAssign)}>
            Assign / Reassign
          </Button>
        )}

        {(user?.role === 'admin' || user?.role === 'staff') && (
          <Button variant="secondary" icon={<ChevronDown className="w-4 h-4" />} onClick={() => setShowStatusUpdate(!showStatusUpdate)}>
            Update Status
          </Button>
        )}

        {user?.role === 'admin' && complaint.master_issue_id && (
          <Button
            variant="outline"
            className="border-purple-500/40 text-purple-300 hover:bg-purple-500/10"
            icon={<Layers className="w-4 h-4" />}
            loading={unmerging}
            onClick={handleUnmerge}
          >
            Separate from Master Issue
          </Button>
        )}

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
                <option value="">Unassigned (Department Pool)</option>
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

      {/* Structured Assignment Audit Trail */}
      {assignments.length > 0 && (
        <div className="bg-navy-700/30 rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-300 uppercase tracking-wider flex items-center gap-2">
              <Shield className="w-4 h-4 text-emerald-400" />
              <span>Assignment & Accountability Audit Trail ({assignments.length})</span>
            </h3>
            <span className="text-xs text-slate-500">Immutable Audit Record</span>
          </div>

          <div className="space-y-3">
            {assignments.map((asgn, i) => (
              <div key={asgn.id || i} className="flex gap-3 text-xs">
                <div className="flex flex-col items-center">
                  <div className="w-2.5 h-2.5 rounded-full bg-emerald-400 mt-1 flex-shrink-0" />
                  {i < assignments.length - 1 && <div className="w-0.5 h-full bg-navy-700 mt-1" />}
                </div>
                <div className="pb-3 flex-1 bg-navy-800/60 p-3 rounded-lg border border-navy-700/70">
                  <div className="flex items-center justify-between flex-wrap gap-2 mb-1">
                    <span className="font-bold text-white capitalize flex items-center gap-1.5">
                      {asgn.action_type === 'auto_routed' && '⚡ Category Auto-Routed'}
                      {asgn.action_type === 'staff_claimed' && '👤 Staff Claimed Ticket'}
                      {asgn.action_type === 'admin_assigned' && '🏢 Admin Assigned'}
                      {asgn.action_type === 'reassigned' && '🔄 Reassigned'}
                    </span>
                    <span className="text-[10px] text-slate-500 font-mono">{formatDate(asgn.created_at)}</span>
                  </div>
                  <div className="text-slate-300 space-y-0.5">
                    <p>
                      Department:{' '}
                      <span className="text-emerald-400 font-medium">
                        {asgn.new_department_name || 'Unassigned'}
                      </span>
                    </p>
                    {asgn.new_assigned_to_name && (
                      <p>
                        Assigned Officer:{' '}
                        <span className="text-white font-medium">{asgn.new_assigned_to_name}</span>
                      </p>
                    )}
                    {asgn.assigned_by_name && (
                      <p className="text-[11px] text-slate-400">
                        Action performed by: {asgn.assigned_by_name}
                      </p>
                    )}
                    {asgn.notes && <p className="text-[11px] text-slate-400 italic pt-1">"{asgn.notes}"</p>}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Activity Timeline */}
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

      {/* Video Playback Modal */}
      <Modal
        isOpen={videoModalOpen}
        onClose={() => setVideoModalOpen(false)}
        title="Evidence Video Playback"
      >
        <div className="space-y-4">
          {activeVideoUrl && (
            <div className="rounded-xl overflow-hidden bg-black aspect-video flex items-center justify-center">
              <video
                src={activeVideoUrl}
                controls
                autoPlay
                className="w-full h-full object-contain"
              />
            </div>
          )}
          <div className="flex justify-end">
            <Button variant="secondary" onClick={() => setVideoModalOpen(false)}>
              Close Player
            </Button>
          </div>
        </div>
      </Modal>

      {/* Image Lightbox Modal */}
      <Modal
        isOpen={activeMedia !== null}
        onClose={() => setActiveMedia(null)}
        title="Evidence Photo Inspection"
      >
        {activeMedia && (
          <div className="space-y-3">
            <div className="rounded-xl overflow-hidden bg-navy-950 flex items-center justify-center max-h-[70vh]">
              <img
                src={activeMedia.file_url.startsWith('http') ? activeMedia.file_url : `http://localhost:8000${activeMedia.file_url}`}
                alt="Full Evidence"
                className="max-h-[70vh] w-auto object-contain rounded-lg"
              />
            </div>
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>{activeMedia.original_filename || 'Evidence Photo'}</span>
              <Button size="sm" variant="secondary" onClick={() => setActiveMedia(null)}>
                Close
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {/* Master Issue Consolidated Overview Modal */}
      <Modal
        isOpen={masterIssueModalOpen}
        onClose={() => setMasterIssueModalOpen(false)}
        title={`Master Issue Overview #${complaint.master_issue_id}`}
      >
        <div className="space-y-4">
          <div className="p-4 bg-navy-800/80 rounded-xl border border-navy-700 space-y-2 text-xs">
            <div className="flex items-center justify-between">
              <span className="font-mono text-purple-400 font-bold text-sm">
                #{complaint.master_issue_id}
              </span>
              <Badge className={statusColor(complaint.status)}>{statusLabel(complaint.status)}</Badge>
            </div>
            <p className="text-white font-semibold text-sm">{complaint.title}</p>
            <p className="text-slate-400">
              All individual citizen reports grouped below describe this exact physical civic issue in the vicinity.
            </p>
          </div>

          <div>
            <h4 className="text-xs font-semibold text-slate-300 uppercase tracking-wider mb-2">
              Linked Citizen Reports ({masterIssueData?.reports.length || 0})
            </h4>
            <div className="space-y-2 max-h-60 overflow-y-auto">
              {loadingMasterIssue ? (
                <div className="p-4 text-center text-xs text-slate-400">Loading linked reports...</div>
              ) : masterIssueData?.reports && masterIssueData.reports.length > 0 ? (
                masterIssueData.reports.map((rep) => (
                  <div
                    key={rep.id}
                    className="p-3 bg-navy-900 rounded-lg border border-navy-700/70 flex items-center justify-between gap-3 text-xs"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-emerald-400 font-bold">
                          #{rep.complaint_id}
                        </span>
                        <span className="text-slate-400">{formatDate(rep.created_at)}</span>
                      </div>
                      <p className="text-white font-medium truncate max-w-sm">{rep.title}</p>
                      <p className="text-[11px] text-slate-500">Citizen: {rep.citizen_name}</p>
                    </div>
                    <Badge className={statusColor(rep.status)}>{statusLabel(rep.status)}</Badge>
                  </div>
                ))
              ) : (
                <div className="p-4 text-center text-xs text-slate-400">No other linked reports.</div>
              )}
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-navy-700">
            {user?.role === 'admin' && (
              <Button
                variant="outline"
                className="text-red-400 border-red-500/40 hover:bg-red-500/10 text-xs"
                loading={unmerging}
                onClick={handleUnmerge}
              >
                Separate from Master Issue
              </Button>
            )}
            <Button variant="secondary" onClick={() => setMasterIssueModalOpen(false)}>
              Close
            </Button>
          </div>
        </div>
      </Modal>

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
  value: React.ReactNode;
  valueClass?: string;
}> = ({ icon, label, value, valueClass = 'text-white' }) => (
  <div className="flex items-start gap-2 text-sm">
    <span className="text-slate-400 mt-0.5 flex-shrink-0">{icon}</span>
    <span className="text-slate-500 min-w-[90px] flex-shrink-0">{label}:</span>
    <span className={`${valueClass} flex-1`}>{value}</span>
  </div>
);

export default ComplaintDetail;
