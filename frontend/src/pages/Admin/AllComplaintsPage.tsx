import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  getComplaints, assignComplaint, deleteComplaint,
  mergeComplaints, unmergeComplaint, getMasterIssue, getComplaint
} from '../../api/complaints';
import { getDepartments, getUsers } from '../../api/users';
import { Complaint, Department, User, MasterIssue } from '../../types';
import { Card } from '../../components/UI/Card';
import { Input } from '../../components/UI/Input';
import { Select } from '../../components/UI/Select';
import { Button } from '../../components/UI/Button';
import { Modal } from '../../components/UI/Modal';
import { Badge } from '../../components/UI/Badge';
import { LoadingSpinner } from '../../components/UI/LoadingSpinner';
import {
  statusColor,
  priorityColor,
  categoryLabel,
  statusLabel,
  priorityLabel,
  formatDate,
  isOverdue,
} from '../../utils/helpers';
import {
  Search,
  Filter,
  UserCheck,
  Trash2,
  Eye,
  AlertTriangle,
  Copy,
  ChevronLeft,
  ChevronRight,
  ShieldAlert,
  Layers,
  ExternalLink,
  CheckCircle2,
  Split,
} from 'lucide-react';
import toast from 'react-hot-toast';

export const AllComplaintsPage: React.FC = () => {
  const navigate = useNavigate();
  const [complaints, setComplaints] = useState<Complaint[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [staffUsers, setStaffUsers] = useState<User[]>([]);

  // Filters
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [deptFilter, setDeptFilter] = useState('');
  const [priorityFilter, setPriorityFilter] = useState('');
  const [escalatedFilter, setEscalatedFilter] = useState('');
  const [duplicateFilter, setDuplicateFilter] = useState('');
  const [page, setPage] = useState(0);
  const limit = 10;

  // Escalation Review modal state
  const [reviewModalOpen, setReviewModalOpen] = useState(false);
  const [reviewComplaint, setReviewComplaint] = useState<Complaint | null>(null);

  // Assign modal state
  const [assignModalOpen, setAssignModalOpen] = useState(false);
  const [selectedComplaint, setSelectedComplaint] = useState<Complaint | null>(null);
  const [assignDept, setAssignDept] = useState('');
  const [assignStaff, setAssignStaff] = useState('');
  const [submittingAssign, setSubmittingAssign] = useState(false);

  // Duplicate Review & Merge modal state
  const [mergeModalOpen, setMergeModalOpen] = useState(false);
  const [duplicateTarget, setDuplicateTarget] = useState<Complaint | null>(null);
  const [matchedPrimary, setMatchedPrimary] = useState<Complaint | null>(null);
  const [loadingMatch, setLoadingMatch] = useState(false);
  const [mergeReason, setMergeReason] = useState('Identified as duplicate physical issue');
  const [submittingMerge, setSubmittingMerge] = useState(false);

  // Master Issue Overview modal state
  const [masterIssueModalOpen, setMasterIssueModalOpen] = useState(false);
  const [selectedMasterIssueId, setSelectedMasterIssueId] = useState<string | null>(null);
  const [masterIssueDetails, setMasterIssueDetails] = useState<MasterIssue | null>(null);
  const [loadingMasterIssue, setLoadingMasterIssue] = useState(false);
  const [unmergingId, setUnmergingId] = useState<string | null>(null);

  const fetchComplaintsList = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await getComplaints({
        search: search || undefined,
        status: statusFilter || undefined,
        category: categoryFilter || undefined,
        department_id: deptFilter || undefined,
        priority: priorityFilter || undefined,
        is_escalated: escalatedFilter === 'true' ? true : (escalatedFilter === 'false' ? false : undefined),
        is_duplicate: duplicateFilter === 'duplicates' ? true : undefined,
        skip: page * limit,
        limit,
      });

      let items = Array.isArray(res?.items) ? res.items : [];
      if (duplicateFilter === 'master_issues') {
        items = items.filter((c) => Boolean(c.master_issue_id));
      }

      setComplaints(items);
      setTotal(typeof res?.total === 'number' ? res.total : items.length);
    } catch (err: any) {
      console.error(err);
      setComplaints([]);
      setTotal(0);
      setError('Unable to fetch complaints list.');
      toast.error('Failed to load complaints.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchComplaintsList();
  }, [statusFilter, categoryFilter, deptFilter, priorityFilter, escalatedFilter, duplicateFilter, page]);

  useEffect(() => {
    const loadMetadata = async () => {
      try {
        const [depts, users] = await Promise.all([getDepartments(), getUsers()]);
        setDepartments(depts);
        setStaffUsers(users.filter((u) => u.role === 'staff' || u.role === 'admin'));
      } catch (err) {
        console.error(err);
      }
    };
    loadMetadata();
  }, []);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setPage(0);
    fetchComplaintsList();
  };

  const openAssignModal = (complaint: Complaint) => {
    setSelectedComplaint(complaint);
    setAssignDept(complaint.department_id || '');
    setAssignStaff(complaint.assigned_to || '');
    setAssignModalOpen(true);
  };

  const handleAssignSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedComplaint || !assignDept) {
      toast.error('Please select a department.');
      return;
    }
    setSubmittingAssign(true);
    try {
      await assignComplaint(selectedComplaint.id, {
        department_id: assignDept,
        assigned_to: assignStaff || undefined,
      });
      toast.success('Complaint successfully assigned.');
      setAssignModalOpen(false);
      fetchComplaintsList();
    } catch (err) {
      toast.error('Failed to assign complaint.');
    } finally {
      setSubmittingAssign(false);
    }
  };

  const openDuplicateReviewModal = async (complaint: Complaint) => {
    setDuplicateTarget(complaint);
    setMatchedPrimary(null);
    setMergeReason('Identified as duplicate physical issue');
    setMergeModalOpen(true);

    if (complaint.duplicate_of) {
      setLoadingMatch(true);
      try {
        const primary = await getComplaint(complaint.duplicate_of);
        setMatchedPrimary(primary);
      } catch {
        // Ignored if target not directly resolvable
      } finally {
        setLoadingMatch(false);
      }
    }
  };

  const handleMergeSubmit = async () => {
    if (!duplicateTarget) return;
    const primaryId = matchedPrimary ? matchedPrimary.id : (duplicateTarget.duplicate_of || duplicateTarget.id);
    const secondaryId = duplicateTarget.id;

    if (primaryId === secondaryId) {
      toast.error('Primary and duplicate report cannot be the same item.');
      return;
    }

    setSubmittingMerge(true);
    try {
      await mergeComplaints(primaryId, [secondaryId], mergeReason);
      toast.success(`Reports merged successfully under Master Issue!`);
      setMergeModalOpen(false);
      fetchComplaintsList();
    } catch (err: any) {
      toast.error(err?.response?.data?.detail || 'Failed to merge reports.');
    } finally {
      setSubmittingMerge(false);
    }
  };

  const openMasterIssueModal = async (masterIssueId: string) => {
    setSelectedMasterIssueId(masterIssueId);
    setMasterIssueModalOpen(true);
    setLoadingMasterIssue(true);
    try {
      const data = await getMasterIssue(masterIssueId);
      setMasterIssueDetails(data);
    } catch (err: any) {
      toast.error('Failed to load Master Issue group.');
    } finally {
      setLoadingMasterIssue(false);
    }
  };

  const handleUnmergeReport = async (reportId: string) => {
    if (!confirm('Are you sure you want to separate this report from the Master Issue? It will be restored as an independent complaint.')) {
      return;
    }
    setUnmergingId(reportId);
    try {
      await unmergeComplaint(reportId, 'Admin unmerged report from Master Issue registry');
      toast.success('Report successfully unmerged from Master Issue.');
      if (selectedMasterIssueId) {
        const refreshed = await getMasterIssue(selectedMasterIssueId);
        setMasterIssueDetails(refreshed);
      }
      fetchComplaintsList();
    } catch (err: any) {
      toast.error(err?.response?.data?.detail || 'Failed to separate report.');
    } finally {
      setUnmergingId(null);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Are you sure you want to permanently delete this complaint?')) return;
    try {
      await deleteComplaint(id);
      toast.success('Complaint removed.');
      fetchComplaintsList();
    } catch (err) {
      toast.error('Could not delete complaint.');
    }
  };

  const filteredStaff = assignDept
    ? staffUsers.filter((u) => u.department_id === assignDept || u.role === 'admin')
    : staffUsers;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-black text-white">Central Complaint Registry</h1>
        <p className="text-xs text-slate-400">
          Review, assign, escalate, merge duplicates into Master Issues, and resolve citizen issues across all municipal domains.
        </p>
      </div>

      {/* Filter Bar */}
      <div className="bg-[#0a1628] p-4 rounded-xl border border-navy-700/80 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-6 gap-3">
        <form onSubmit={handleSearchSubmit}>
          <Input
            placeholder="Search title, ID..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            icon={<Search className="w-4 h-4" />}
          />
        </form>

        <Select
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            setPage(0);
          }}
          placeholder="All Statuses"
          options={[
            { value: 'pending', label: 'Pending' },
            { value: 'assigned', label: 'Assigned' },
            { value: 'in_progress', label: 'In Progress' },
            { value: 'resolved', label: 'Resolved' },
            { value: 'closed', label: 'Closed' },
            { value: 'rejected', label: 'Rejected' },
          ]}
        />

        <Select
          value={categoryFilter}
          onChange={(e) => {
            setCategoryFilter(e.target.value);
            setPage(0);
          }}
          placeholder="All Categories"
          options={[
            { value: 'road_damage', label: 'Road Damage' },
            { value: 'water_supply', label: 'Water Supply' },
            { value: 'electricity', label: 'Electricity' },
            { value: 'sanitation', label: 'Sanitation' },
            { value: 'public_safety', label: 'Public Safety' },
            { value: 'parks_recreation', label: 'Parks & Rec' },
          ]}
        />

        <Select
          value={deptFilter}
          onChange={(e) => {
            setDeptFilter(e.target.value);
            setPage(0);
          }}
          placeholder="All Departments"
          options={departments.map((d) => ({ value: d.id, label: d.name }))}
        />

        <Select
          value={duplicateFilter}
          onChange={(e) => {
            setDuplicateFilter(e.target.value);
            setPage(0);
          }}
          placeholder="All Duplicate Status"
          options={[
            { value: '', label: 'All Cases' },
            { value: 'duplicates', label: '👥 Potential Duplicates' },
            { value: 'master_issues', label: '🔗 Grouped Master Issues' },
          ]}
        />

        <Select
          value={escalatedFilter}
          onChange={(e) => {
            setEscalatedFilter(e.target.value);
            setPage(0);
          }}
          placeholder="All Escalation Status"
          options={[
            { value: 'true', label: '🚨 Escalated to Supervisor' },
            { value: 'false', label: 'Standard Cases' },
          ]}
        />
      </div>

      {/* Complaints Table */}
      <Card className="overflow-hidden border border-navy-700">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm text-slate-300">
            <thead className="bg-[#0a1628] text-xs uppercase text-slate-400 font-semibold tracking-wider border-b border-navy-700">
              <tr>
                <th className="px-5 py-3.5">Report ID & Title</th>
                <th className="px-5 py-3.5">Category</th>
                <th className="px-5 py-3.5">Priority</th>
                <th className="px-5 py-3.5">Status</th>
                <th className="px-5 py-3.5">Department & Staff</th>
                <th className="px-5 py-3.5">Smart Identity / Duplicates</th>
                <th className="px-5 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-navy-700/60 font-medium">
              {loading ? (
                Array.from({ length: 5 }).map((_, i) => (
                  <tr key={i} className="animate-pulse">
                    <td className="px-5 py-4 space-y-1">
                      <div className="h-3 w-20 bg-navy-700 rounded"></div>
                      <div className="h-4 w-48 bg-navy-700 rounded"></div>
                    </td>
                    <td className="px-5 py-4"><div className="h-4 w-24 bg-navy-700 rounded"></div></td>
                    <td className="px-5 py-4"><div className="h-4 w-16 bg-navy-700 rounded"></div></td>
                    <td className="px-5 py-4"><div className="h-4 w-20 bg-navy-700 rounded"></div></td>
                    <td className="px-5 py-4"><div className="h-4 w-28 bg-navy-700 rounded"></div></td>
                    <td className="px-5 py-4"><div className="h-4 w-24 bg-navy-700 rounded"></div></td>
                    <td className="px-5 py-4 text-right"><div className="h-4 w-16 bg-navy-700 rounded ml-auto"></div></td>
                  </tr>
                ))
              ) : error ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center">
                    <p className="text-red-400 text-sm mb-2">{error}</p>
                    <button
                      onClick={fetchComplaintsList}
                      className="text-xs px-3 py-1.5 rounded-lg bg-navy-700 hover:bg-navy-600 text-white font-medium"
                    >
                      Retry Loading
                    </button>
                  </td>
                </tr>
              ) : (complaints || []).length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-slate-500">
                    No complaints match your filters.
                  </td>
                </tr>
              ) : (
                (complaints || []).map((c) => {
                  const overdue =
                    isOverdue(c.sla_deadline) &&
                    !['resolved', 'closed', 'rejected'].includes(c.status);

                  return (
                    <tr key={c.id} className="hover:bg-navy-800/40 transition-colors">
                      <td className="px-5 py-4">
                        <div className="flex items-center space-x-2 flex-wrap gap-y-1">
                          <span className="font-mono text-xs text-emerald-400 font-bold">
                            #{c.report_id || c.complaint_id}
                          </span>
                          {c.is_escalated && (
                            <button
                              onClick={() => {
                                setReviewComplaint(c);
                                setReviewModalOpen(true);
                              }}
                              className="text-[10px] bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 border border-amber-500/40 px-1.5 py-0.2 rounded font-bold flex items-center gap-1 shadow-sm transition-all cursor-pointer"
                              title="Click to Review Escalation Note"
                            >
                              <ShieldAlert className="w-3 h-3 text-amber-400" />
                              ESCALATED
                            </button>
                          )}
                          {overdue && (
                            <span className="text-[10px] bg-red-500/20 text-red-400 border border-red-500/30 px-1.5 py-0.2 rounded font-bold">
                              OVERDUE
                            </span>
                          )}
                        </div>
                        <p className="text-white font-semibold truncate max-w-xs">{c.title}</p>
                        <p className="text-[11px] text-slate-500">Filed by: {c.citizen_name}</p>
                      </td>
                      <td className="px-5 py-4 text-xs text-slate-300">
                        {categoryLabel(c.category)}
                      </td>
                      <td className="px-5 py-4">
                        <Badge className={priorityColor(c.priority)}>
                          {priorityLabel(c.priority)}
                        </Badge>
                      </td>
                      <td className="px-5 py-4">
                        <Badge className={statusColor(c.status)}>{statusLabel(c.status)}</Badge>
                      </td>
                      <td className="px-5 py-4 text-xs text-slate-300">
                        <div className="font-medium text-white">{c.department_name || <span className="text-slate-500 italic">Unassigned</span>}</div>
                        <div className="text-[11px] text-slate-400">
                          {c.assigned_to_name ? `Officer: ${c.assigned_to_name}` : <span className="text-amber-400">Unclaimed</span>}
                        </div>
                      </td>
                      <td className="px-5 py-4 text-xs">
                        <div className="space-y-1">
                          {c.master_issue_id ? (
                            <button
                              onClick={() => openMasterIssueModal(c.master_issue_id!)}
                              className="inline-flex items-center gap-1 text-[11px] text-purple-300 bg-purple-500/20 hover:bg-purple-500/30 border border-purple-500/40 px-2 py-0.5 rounded-full font-bold transition-all"
                            >
                              <Layers className="w-3 h-3 text-purple-400" />
                              <span>{c.master_issue_id}</span>
                            </button>
                          ) : c.is_duplicate ? (
                            <button
                              onClick={() => openDuplicateReviewModal(c)}
                              className="inline-flex items-center gap-1 text-[11px] text-amber-300 bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/40 px-2 py-0.5 rounded-full font-bold transition-all"
                              title="Click to Review and Merge Duplicate"
                            >
                              <Copy className="w-3 h-3 text-amber-400" />
                              <span>
                                {c.duplicate_confidence ? `${Math.round(c.duplicate_confidence * 100)}% Match` : 'Potential Dup'}
                              </span>
                            </button>
                          ) : (
                            <span className="text-[11px] text-slate-500">Independent Case</span>
                          )}

                          {c.citizen_unique_id && (
                            <div className="text-[10px] font-mono text-slate-500">
                              {c.citizen_unique_id}
                            </div>
                          )}
                        </div>
                      </td>
                      <td className="px-5 py-4 text-right">
                        <div className="flex items-center justify-end space-x-1.5">
                          {c.is_duplicate && !c.master_issue_id && (
                            <button
                              onClick={() => openDuplicateReviewModal(c)}
                              title="Review & Merge Duplicate"
                              className="p-1.5 rounded-lg text-amber-400 hover:bg-amber-500/10 transition-colors"
                            >
                              <Copy className="w-4 h-4" />
                            </button>
                          )}
                          <button
                            onClick={() => openAssignModal(c)}
                            title="Assign Department/Staff"
                            className="p-1.5 rounded-lg text-slate-400 hover:text-emerald-400 hover:bg-emerald-500/10 transition-colors"
                          >
                            <UserCheck className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => navigate(`/complaints/${c.id}`)}
                            title="View Details"
                            className="p-1.5 rounded-lg text-slate-400 hover:text-blue-400 hover:bg-blue-500/10 transition-colors"
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => handleDelete(c.id)}
                            title="Delete Complaint"
                            className="p-1.5 rounded-lg text-slate-400 hover:text-red-400 hover:bg-red-500/10 transition-colors"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Footer */}
        <div className="px-6 py-4 bg-[#0a1628] border-t border-navy-700/80 flex items-center justify-between text-xs text-slate-400">
          <span>
            Showing {(complaints || []).length > 0 ? page * limit + 1 : 0} to{' '}
            {Math.min((page + 1) * limit, total)} of {total} records
          </span>
          <div className="flex items-center space-x-2">
            <Button
              variant="outline"
              size="sm"
              disabled={page === 0}
              onClick={() => setPage(page - 1)}
            >
              <ChevronLeft className="w-3.5 h-3.5 mr-1" />
              Prev
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={(page + 1) * limit >= total}
              onClick={() => setPage(page + 1)}
            >
              Next
              <ChevronRight className="w-3.5 h-3.5 ml-1" />
            </Button>
          </div>
        </div>
      </Card>

      {/* Duplicate Review & Merge Modal */}
      <Modal
        isOpen={mergeModalOpen}
        onClose={() => setMergeModalOpen(false)}
        title="Admin Duplicate Review & Merge Interface"
      >
        {duplicateTarget && (
          <div className="space-y-4">
            <div className="p-3 bg-amber-500/10 border border-amber-500/30 rounded-xl text-xs space-y-1">
              <div className="flex items-center justify-between text-amber-300 font-bold">
                <span className="flex items-center gap-1.5">
                  <Copy className="w-4 h-4 text-amber-400" />
                  Similarity Match Review
                </span>
                <span className="px-2 py-0.5 rounded bg-amber-500/20 text-[11px]">
                  {Math.round((duplicateTarget.duplicate_confidence || 0.7) * 100)}% Confidence
                </span>
              </div>
              <p className="text-slate-300">
                Multi-factor algorithm detected proximity (within 150m), matching category, and high text similarity between these complaints.
              </p>
            </div>

            {/* Side-by-side comparison */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="p-3 bg-navy-800 rounded-xl border border-navy-700 space-y-1">
                <div className="flex justify-between items-center border-b border-navy-700/60 pb-1">
                  <span className="font-bold text-amber-400">Candidate Duplicate Report</span>
                  <span className="font-mono text-slate-400">#{duplicateTarget.complaint_id}</span>
                </div>
                <p className="font-semibold text-white pt-1">{duplicateTarget.title}</p>
                <p className="text-slate-400 line-clamp-3">{duplicateTarget.description}</p>
                <div className="pt-2 text-[11px] text-slate-500 space-y-0.5">
                  <p>Citizen: {duplicateTarget.citizen_name}</p>
                  <p>Location: {duplicateTarget.location_address || 'Coordinates set'}</p>
                  <p>Date: {formatDate(duplicateTarget.created_at)}</p>
                </div>
              </div>

              <div className="p-3 bg-navy-800 rounded-xl border border-navy-700 space-y-1">
                <div className="flex justify-between items-center border-b border-navy-700/60 pb-1">
                  <span className="font-bold text-emerald-400">Matched Primary Case</span>
                  <span className="font-mono text-slate-400">#{duplicateTarget.duplicate_of || 'Target'}</span>
                </div>
                {loadingMatch ? (
                  <p className="text-slate-500 py-4 text-center">Loading matched case details...</p>
                ) : matchedPrimary ? (
                  <>
                    <p className="font-semibold text-white pt-1">{matchedPrimary.title}</p>
                    <p className="text-slate-400 line-clamp-3">{matchedPrimary.description}</p>
                    <div className="pt-2 text-[11px] text-slate-500 space-y-0.5">
                      <p>Citizen: {matchedPrimary.citizen_name}</p>
                      <p>Location: {matchedPrimary.location_address || 'Coordinates set'}</p>
                      <p>Date: {formatDate(matchedPrimary.created_at)}</p>
                    </div>
                  </>
                ) : (
                  <p className="text-slate-400 py-2">
                    Primary Report #{duplicateTarget.duplicate_of} will anchor the Master Issue group.
                  </p>
                )}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">
                Consolidation Reason / Administrative Note
              </label>
              <input
                type="text"
                value={mergeReason}
                onChange={(e) => setMergeReason(e.target.value)}
                className="w-full bg-navy-800 border border-navy-600 rounded-lg p-2.5 text-xs text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>

            <div className="flex justify-between items-center pt-3 border-t border-navy-700">
              <Button variant="ghost" onClick={() => setMergeModalOpen(false)}>
                Cancel
              </Button>
              <Button
                className="bg-emerald-600 hover:bg-emerald-700 text-white"
                loading={submittingMerge}
                icon={<Layers className="w-4 h-4" />}
                onClick={handleMergeSubmit}
              >
                Confirm Merge into Master Issue
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {/* Master Issue Details & Linked Reports Modal */}
      <Modal
        isOpen={masterIssueModalOpen}
        onClose={() => setMasterIssueModalOpen(false)}
        title={`Master Issue Registry #${selectedMasterIssueId}`}
      >
        <div className="space-y-4">
          {masterIssueDetails && (
            <div className="p-3 bg-purple-500/10 border border-purple-500/30 rounded-xl text-xs space-y-1">
              <div className="flex items-center justify-between text-purple-300 font-bold">
                <span className="flex items-center gap-1.5 font-mono">
                  <Layers className="w-4 h-4 text-purple-400" />
                  #{masterIssueDetails.master_issue_id}
                </span>
                <Badge className={statusColor(masterIssueDetails.status)}>
                  {statusLabel(masterIssueDetails.status)}
                </Badge>
              </div>
              <p className="text-white font-semibold text-sm">{masterIssueDetails.title}</p>
              <p className="text-slate-300">
                Primary Anchor Case: #{masterIssueDetails.primary_complaint_id} • Total Linked Citizen Reports: {masterIssueDetails.total_reports}
              </p>
            </div>
          )}

          <div>
            <h4 className="text-xs font-bold text-slate-300 uppercase tracking-wider mb-2">
              All Consolidated Citizen Reports
            </h4>

            {loadingMasterIssue ? (
              <div className="p-6 flex justify-center"><LoadingSpinner size="md" /></div>
            ) : masterIssueDetails?.reports && masterIssueDetails.reports.length > 0 ? (
              <div className="space-y-2 max-h-72 overflow-y-auto">
                {masterIssueDetails.reports.map((rep) => (
                  <div
                    key={rep.id}
                    className="p-3 bg-navy-800 rounded-lg border border-navy-700 flex items-center justify-between gap-3 text-xs"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-emerald-400 font-bold">#{rep.complaint_id}</span>
                        <span className="text-slate-400">{formatDate(rep.created_at)}</span>
                      </div>
                      <p className="text-white font-medium truncate max-w-sm">{rep.title}</p>
                      <p className="text-[11px] text-slate-500">Citizen: {rep.citizen_name} ({rep.citizen_unique_id || 'Registered'})</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => navigate(`/complaints/${rep.id}`)}
                      >
                        <Eye className="w-3.5 h-3.5" />
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        className="text-red-400 border-red-500/40 hover:bg-red-500/10 text-[11px]"
                        disabled={unmergingId === rep.id}
                        loading={unmergingId === rep.id}
                        onClick={() => handleUnmergeReport(rep.id)}
                      >
                        Unmerge
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-slate-400 py-3 text-center">No reports attached.</p>
            )}
          </div>

          <div className="flex justify-end pt-3 border-t border-navy-700">
            <Button variant="secondary" onClick={() => setMasterIssueModalOpen(false)}>
              Close
            </Button>
          </div>
        </div>
      </Modal>

      {/* Assignment Modal */}
      <Modal
        isOpen={assignModalOpen}
        onClose={() => setAssignModalOpen(false)}
        title={`Assign Complaint #${selectedComplaint?.complaint_id}`}
      >
        <form onSubmit={handleAssignSubmit} className="space-y-4">
          <p className="text-xs text-slate-400">
            Select the designated municipal department and assign a specific field officer or engineer.
          </p>

          <Select
            label="Department *"
            value={assignDept}
            onChange={(e) => {
              setAssignDept(e.target.value);
              setAssignStaff('');
            }}
            placeholder="Select Department"
            options={departments.map((d) => ({ value: d.id, label: `${d.name} (SLA: ${d.sla_days}d)` }))}
            required
          />

          <Select
            label="Assign Staff Member (Optional)"
            value={assignStaff}
            onChange={(e) => setAssignStaff(e.target.value)}
            placeholder="Auto-assign to Department Queue"
            options={filteredStaff.map((s) => ({
              value: s.id,
              label: `${s.full_name} (${s.email})`,
            }))}
          />

          <div className="flex justify-end space-x-3 pt-4 border-t border-navy-700">
            <Button
              type="button"
              variant="ghost"
              onClick={() => setAssignModalOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" loading={submittingAssign}>
              Confirm Assignment
            </Button>
          </div>
        </form>
      </Modal>

      {/* Escalation Review Modal */}
      <Modal
        isOpen={reviewModalOpen}
        onClose={() => setReviewModalOpen(false)}
        title={`Supervisor Escalation Review #${reviewComplaint?.complaint_id}`}
      >
        {reviewComplaint && (
          <div className="space-y-4">
            <div className="p-4 bg-amber-500/10 border border-amber-500/30 rounded-xl space-y-2">
              <div className="flex items-center gap-2 text-amber-300 font-bold text-sm">
                <ShieldAlert className="w-5 h-5 text-amber-400" />
                <span>Urgent Supervisory Intervention Requested</span>
              </div>
              <p className="text-white font-semibold text-sm">{reviewComplaint.title}</p>
              <div className="grid grid-cols-2 gap-2 text-xs pt-2 border-t border-amber-500/20">
                <div>
                  <span className="text-slate-400">Department:</span>
                  <p className="text-slate-200 font-medium">{reviewComplaint.department_name || 'Unassigned'}</p>
                </div>
                <div>
                  <span className="text-slate-400">Current Status:</span>
                  <p className="text-slate-200 font-medium capitalize">{reviewComplaint.status.replace('_', ' ')}</p>
                </div>
              </div>
            </div>

            {reviewComplaint.escalations && reviewComplaint.escalations.length > 0 ? (
              <div className="p-4 bg-navy-800 rounded-xl border border-navy-700 space-y-2">
                <h4 className="text-xs font-bold text-slate-300 uppercase tracking-wider">
                  Escalation Report Details
                </h4>
                <div>
                  <span className="text-[11px] text-slate-400">Trigger Reason:</span>
                  <p className="text-sm font-semibold text-amber-300">
                    {reviewComplaint.escalations[0].reason}
                  </p>
                </div>
                {reviewComplaint.escalations[0].note && (
                  <div>
                    <span className="text-[11px] text-slate-400">Staff Explanation & Request:</span>
                    <p className="text-xs text-slate-200 italic bg-navy-900/80 p-3 rounded-lg border border-navy-700 mt-1 whitespace-pre-wrap">
                      "{reviewComplaint.escalations[0].note}"
                    </p>
                  </div>
                )}
                <div className="text-[11px] text-slate-500 pt-2 border-t border-navy-700/60 flex items-center justify-between">
                  <span>Reported by: <strong className="text-slate-300">{reviewComplaint.escalations[0].staff_name || 'Staff Member'}</strong></span>
                  <span>{formatDate(reviewComplaint.escalations[0].created_at)}</span>
                </div>
              </div>
            ) : (
              <div className="p-4 bg-navy-800 rounded-xl border border-navy-700 text-xs text-slate-400 text-center">
                This case has been flagged for supervisory escalation.
              </div>
            )}

            <div className="flex justify-between items-center pt-3 border-t border-navy-700">
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setReviewModalOpen(false);
                  openAssignModal(reviewComplaint);
                }}
              >
                Reassign Department / Staff
              </Button>
              <div className="flex gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => navigate(`/complaints/${reviewComplaint.id}`)}
                >
                  Full Case Details
                </Button>
                <Button
                  size="sm"
                  onClick={() => setReviewModalOpen(false)}
                >
                  Close
                </Button>
              </div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};

export default AllComplaintsPage;
