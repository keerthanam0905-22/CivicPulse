import React, { useEffect, useState, useCallback } from 'react';
import { getUsers, updateUser, getDepartments } from '../../api/users';
import { User, Department, Role } from '../../types';
import { Card } from '../../components/UI/Card';
import { Select } from '../../components/UI/Select';
import { Input } from '../../components/UI/Input';
import { Button } from '../../components/UI/Button';
import { Badge } from '../../components/UI/Badge';
import { Modal } from '../../components/UI/Modal';
import { formatDate } from '../../utils/helpers';
import { Search, Edit2, RefreshCw, AlertCircle, UserCheck, ShieldCheck } from 'lucide-react';
import toast from 'react-hot-toast';

export const UsersPage: React.FC = () => {
  const [users, setUsers] = useState<User[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Filters
  const [roleFilter, setRoleFilter] = useState<string>('');
  const [deptFilter, setDeptFilter] = useState<string>('');
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Edit user modal
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [selectedUser, setSelectedUser] = useState<User | null>(null);
  const [editRole, setEditRole] = useState<Role>('citizen');
  const [editDept, setEditDept] = useState<string>('');
  const [saving, setSaving] = useState(false);

  const fetchUsersData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [uList, dList] = await Promise.all([
        getUsers({
          role: roleFilter || undefined,
          department_id: deptFilter || undefined,
          search: searchQuery || undefined,
        }),
        getDepartments().catch(() => []),
      ]);
      setUsers(Array.isArray(uList) ? uList : []);
      if (Array.isArray(dList) && dList.length > 0) {
        setDepartments(dList);
      }
    } catch (err: any) {
      console.error('Failed to load user directory:', err);
      setError('Unable to load user directory.');
      toast.error('Failed to load user directory.');
    } finally {
      setLoading(false);
    }
  }, [roleFilter, deptFilter, searchQuery]);

  useEffect(() => {
    fetchUsersData();
  }, [fetchUsersData]);

  const openEdit = (user: User) => {
    setSelectedUser(user);
    setEditRole(user.role);
    setEditDept(user.department_id || '');
    setEditModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedUser) return;
    setSaving(true);
    try {
      const targetDept = editRole === 'staff' ? (editDept || null) : null;
      const updated = await updateUser(selectedUser.id, {
        role: editRole,
        department_id: targetDept,
      });

      // Update local state immediately so user sees change in UI instantly
      setUsers((prev) =>
        prev.map((u) =>
          u.id === selectedUser.id
            ? { ...u, role: updated.role, department_id: updated.department_id }
            : u
        )
      );

      toast.success(`User ${updated.full_name} updated successfully.`);
      setEditModalOpen(false);
    } catch (err: any) {
      const msg = err.response?.data?.detail || 'Failed to update user.';
      toast.error(msg);
    } finally {
      setSaving(false);
    }
  };

  const roleBadgeStyle = (role: Role) => {
    switch (role) {
      case 'admin':
        return 'bg-purple-500/20 text-purple-400 border-purple-500/30';
      case 'staff':
        return 'bg-blue-500/20 text-blue-400 border-blue-500/30';
      default:
        return 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30';
    }
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-white">Personnel & Access Management</h1>
          <p className="text-xs text-slate-400">
            Control system roles, citizen accounts, and departmental staff allocations.
          </p>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={fetchUsersData}
          icon={<RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />}
        >
          Refresh Directory
        </Button>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-[#0a1628] p-4 rounded-xl border border-navy-700/80 grid grid-cols-1 sm:grid-cols-3 gap-3">
        <Input
          placeholder="Search by name or email..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          icon={<Search className="w-4 h-4" />}
        />

        <Select
          value={roleFilter}
          onChange={(e) => setRoleFilter(e.target.value)}
          placeholder="All Roles"
          options={[
            { value: 'citizen', label: 'Citizen' },
            { value: 'staff', label: 'Department Staff' },
            { value: 'admin', label: 'Administrator' },
          ]}
        />

        <Select
          value={deptFilter}
          onChange={(e) => setDeptFilter(e.target.value)}
          placeholder="All Departments"
          options={departments.map((d) => ({ value: d.id, label: d.name }))}
        />
      </div>

      {/* Users Table */}
      <Card className="overflow-hidden border border-navy-700">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm text-slate-300">
            <thead className="bg-[#0a1628] text-xs uppercase text-slate-400 font-semibold tracking-wider border-b border-navy-700">
              <tr>
                <th className="px-6 py-3.5">User</th>
                <th className="px-6 py-3.5">Email</th>
                <th className="px-6 py-3.5">Role</th>
                <th className="px-6 py-3.5">Department</th>
                <th className="px-6 py-3.5">Joined</th>
                <th className="px-6 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-navy-700/60 font-medium">
              {loading ? (
                Array.from({ length: 5 }).map((_, i) => (
                  <tr key={i} className="animate-pulse">
                    <td className="px-6 py-4 flex items-center space-x-3">
                      <div className="w-8 h-8 rounded-full bg-navy-700"></div>
                      <div className="h-4 w-32 bg-navy-700 rounded"></div>
                    </td>
                    <td className="px-6 py-4">
                      <div className="h-4 w-36 bg-navy-700 rounded"></div>
                    </td>
                    <td className="px-6 py-4">
                      <div className="h-4 w-16 bg-navy-700 rounded"></div>
                    </td>
                    <td className="px-6 py-4">
                      <div className="h-4 w-28 bg-navy-700 rounded"></div>
                    </td>
                    <td className="px-6 py-4">
                      <div className="h-4 w-20 bg-navy-700 rounded"></div>
                    </td>
                    <td className="px-6 py-4 text-right">
                      <div className="h-4 w-8 bg-navy-700 rounded ml-auto"></div>
                    </td>
                  </tr>
                ))
              ) : error ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center">
                    <div className="inline-flex items-center space-x-2 text-red-400 text-sm mb-2">
                      <AlertCircle className="w-4 h-4" />
                      <span>{error}</span>
                    </div>
                    <div>
                      <Button size="sm" onClick={fetchUsersData}>
                        Retry Loading
                      </Button>
                    </div>
                  </td>
                </tr>
              ) : (users || []).length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-slate-500">
                    No users found matching your filters.
                  </td>
                </tr>
              ) : (
                (users || []).map((u) => {
                  const dept = departments.find((d) => d.id === u.department_id);

                  return (
                    <tr key={u.id} className="hover:bg-navy-800/40 transition-colors">
                      <td className="px-6 py-4 text-white font-semibold flex items-center space-x-3">
                        <div className="w-8 h-8 rounded-full bg-navy-800 border border-navy-600 flex items-center justify-center text-xs font-bold text-slate-300">
                          {u.full_name ? u.full_name.charAt(0).toUpperCase() : 'U'}
                        </div>
                        <span>{u.full_name}</span>
                      </td>
                      <td className="px-6 py-4 text-slate-300 text-xs font-mono">{u.email}</td>
                      <td className="px-6 py-4">
                        <Badge className={roleBadgeStyle(u.role)}>{u.role.toUpperCase()}</Badge>
                      </td>
                      <td className="px-6 py-4 text-xs text-slate-400">
                        {dept ? (
                          <span className="text-emerald-400 font-medium">{dept.name}</span>
                        ) : u.role === 'staff' ? (
                          <span className="text-amber-400 italic">Unassigned</span>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td className="px-6 py-4 text-xs text-slate-400">{formatDate(u.created_at)}</td>
                      <td className="px-6 py-4 text-right">
                        <button
                          onClick={() => openEdit(u)}
                          title="Edit User Role & Department"
                          className="p-1.5 rounded-lg text-slate-400 hover:text-emerald-400 hover:bg-emerald-500/10 transition-colors"
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Footer info */}
        <div className="px-6 py-3.5 bg-[#0a1628] border-t border-navy-700/80 flex items-center justify-between text-xs text-slate-400">
          <span>Total registered accounts: {(users || []).length}</span>
          <span>Role updates immediately persist to SQLite database.</span>
        </div>
      </Card>

      {/* Edit Role Modal */}
      <Modal
        isOpen={editModalOpen}
        onClose={() => setEditModalOpen(false)}
        title={`Edit User: ${selectedUser?.full_name}`}
      >
        <form onSubmit={handleSave} className="space-y-4">
          <Select
            label="Role *"
            value={editRole}
            onChange={(e) => {
              const newR = e.target.value as Role;
              setEditRole(newR);
              if (newR !== 'staff') {
                setEditDept('');
              }
            }}
            options={[
              { value: 'citizen', label: 'Citizen' },
              { value: 'staff', label: 'Department Staff' },
              { value: 'admin', label: 'Administrator' },
            ]}
          />

          {editRole === 'staff' && (
            <Select
              label="Assigned Department *"
              value={editDept}
              onChange={(e) => setEditDept(e.target.value)}
              placeholder="Select Department"
              options={departments.map((d) => ({
                value: d.id,
                label: `${d.name} (SLA: ${d.sla_days}d)`,
              }))}
              required
            />
          )}

          <div className="flex justify-end space-x-3 pt-4 border-t border-navy-700">
            <Button type="button" variant="ghost" onClick={() => setEditModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={saving} icon={<ShieldCheck className="w-4 h-4" />}>
              Save Changes
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

export default UsersPage;
