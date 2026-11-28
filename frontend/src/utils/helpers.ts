import { format, parseISO, isPast } from 'date-fns';
import { ComplaintStatus, Priority, Category } from '../types';

export const statusColor = (status: ComplaintStatus): string => {
  const map: Record<ComplaintStatus, string> = {
    pending: 'text-amber-400 bg-amber-400/10 border-amber-400/30',
    assigned: 'text-blue-400 bg-blue-400/10 border-blue-400/30',
    in_progress: 'text-purple-400 bg-purple-400/10 border-purple-400/30',
    resolved: 'text-emerald-400 bg-emerald-400/10 border-emerald-400/30',
    closed: 'text-slate-400 bg-slate-400/10 border-slate-400/30',
    rejected: 'text-red-400 bg-red-400/10 border-red-400/30',
  };
  return map[status] || 'text-slate-400 bg-slate-400/10 border-slate-400/30';
};

export const priorityColor = (priority: Priority): string => {
  const map: Record<Priority, string> = {
    low: 'text-slate-400 bg-slate-400/10 border-slate-400/30',
    medium: 'text-yellow-400 bg-yellow-400/10 border-yellow-400/30',
    high: 'text-orange-400 bg-orange-400/10 border-orange-400/30',
    critical: 'text-red-400 bg-red-400/10 border-red-400/30',
  };
  return map[priority] || 'text-slate-400 bg-slate-400/10 border-slate-400/30';
};

export const categoryLabel = (category: Category): string => {
  const map: Record<Category, string> = {
    road_damage: 'Road Damage',
    water_supply: 'Water Supply',
    electricity: 'Electricity',
    sanitation: 'Sanitation',
    public_safety: 'Public Safety',
    parks_recreation: 'Parks & Recreation',
    noise_complaint: 'Noise Complaint',
    illegal_construction: 'Illegal Construction',
    animal_control: 'Animal Control',
    other: 'Other',
  };
  return map[category] || category;
};

export const statusLabel = (status: ComplaintStatus): string => {
  const map: Record<ComplaintStatus, string> = {
    pending: 'Pending',
    assigned: 'Assigned',
    in_progress: 'In Progress',
    resolved: 'Resolved',
    closed: 'Closed',
    rejected: 'Rejected',
  };
  return map[status] || status;
};

export const priorityLabel = (priority: Priority): string => {
  const map: Record<Priority, string> = {
    low: 'Low',
    medium: 'Medium',
    high: 'High',
    critical: 'Critical',
  };
  return map[priority] || priority;
};

export const formatDate = (date: string | null | undefined): string => {
  if (!date) return 'N/A';
  try {
    return format(parseISO(date), 'MMM d, yyyy h:mm a');
  } catch {
    return date;
  }
};

export const formatDateShort = (date: string | null | undefined): string => {
  if (!date) return 'N/A';
  try {
    return format(parseISO(date), 'MMM d, yyyy');
  } catch {
    return date;
  }
};

export const isOverdue = (sla_deadline: string | null | undefined): boolean => {
  if (!sla_deadline) return false;
  try {
    return isPast(parseISO(sla_deadline));
  } catch {
    return false;
  }
};

export const categoryIcon = (category: Category): string => {
  const map: Record<Category, string> = {
    road_damage: '🛣️',
    water_supply: '💧',
    electricity: '⚡',
    sanitation: '🗑️',
    public_safety: '🚔',
    parks_recreation: '🌳',
    noise_complaint: '🔊',
    illegal_construction: '🏗️',
    animal_control: '🐕',
    other: '📋',
  };
  return map[category] || '📋';
};

export const formatFileSize = (bytes: number | null | undefined): string => {
  if (!bytes) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(1))} ${sizes[i]}`;
};

