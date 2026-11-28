import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { getComplaints, assignComplaint, deleteComplaint } from '../../api/complaints';
import { getDepartments, getUsers } from '../../api/users';
import { Complaint, Department, User } from '../../types';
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
        skip: page * limit,
        limit,
      });
      setComplaints(Array.isArray(res?.items) ? res.items : []);
      setTotal(typeof res?.total === 'number' ? res.total : (res?.items?.length || 0));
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
  }, [statusFilter, categoryFilter, deptFilter, priorityFilter, escalatedFilter, page]);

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
          Review, assign, escalate, and resolve citizen issues across all municipal domains.
        </p>
      </div>

      {/* Filter Bar */}
      <div className="bg-[#0a1628] p-4 rounded-xl border border-navy-700/80 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-5 gap-3">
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
          value={priorityFilter}
          onChange={(e) => {
            setPriorityFilter(e.target.value);
            setPage(0);
          }}
          placeholder="All Priorities"
          options={[
            { value: 'low', label: 'Low' },
            { value: 'medium', label: 'Medium' },
            { value: 'high', label: 'High' },
            { value: 'critical', label: 'Critical' },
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
                <th className="px-5 py-3.5">ID & Title</th>
                <th className="px-5 py-3.5">Category</th>
                <th className="px-5 py-3.5">Priority</th>
                <th className="px-5 py-3.5">Status</th>
                <th className="px-5 py-3.5">Department</th>
                <th className="px-5 py-3.5">SLA / Date</th>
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
                    <td className="px-5 py-4"><div className="h-4 w-20 bg-navy-700 rounded"></div></td>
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
                        <div className="flex items-center space-x-2">
                          <span className="font-mono text-xs text-slate-400 font-bold">
                            {c.complaint_id}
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
                          {c.is_duplicate && (
                            <span className="text-[10px] bg-amber-500/20 text-amber-400 border border-amber-500/30 px-1.5 py-0.2 rounded font-bold">
                              DUP
                            </span>
                          )}
                          {overdue && (
                            <span className="text-[10px] bg-red-500/20 text-red-400 border border-red-500/30 px-1.5 py-0.2 rounded font-bold">
                              OVERDUE
                            </span>
                          )}
                        </div>
                        <p className="text-white font-semibold truncate max-w-xs">{c.title}</p>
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
                        {c.department_name || (
                          <span className="text-slate-500 italic">Unassigned</span>
                        )}
                      </td>
                      <td className="px-5 py-4 text-xs">
                        <div className="text-slate-400">{formatDate(c.created_at)}</div>
                      </td>
                      <td className="px-5 py-4 text-right">
                        <div className="flex items-center justify-end space-x-1.5">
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
