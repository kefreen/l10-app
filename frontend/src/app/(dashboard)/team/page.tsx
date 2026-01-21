'use client';

import { useState, useEffect } from 'react';
import {
  Users,
  User,
  Mail,
  Calendar,
  Clock,
  Shield,
  UserCircle,
  Loader2,
  AlertCircle,
  Building2,
  Plus,
  MoreHorizontal,
  Edit3,
  Trash2,
  X,
  UserMinus,
  Key,
} from 'lucide-react';
import { useUsers } from '@/hooks/useUsers';
import { useTeams } from '@/hooks/useTeams';
import { api } from '@/lib/api';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';
import type { Team, User as UserType } from '@/types';

const DAYS_OF_WEEK = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
];

export default function TeamPage() {
  const { users, currentUser, isLoading: usersLoading, error: usersError, fetchTeamMembers } = useUsers();
  const { teams } = useTeams();
  const [team, setTeam] = useState<Team | null>(null);
  const [teamLoading, setTeamLoading] = useState(true);
  const [teamError, setTeamError] = useState<string | null>(null);

  const [showAddMemberModal, setShowAddMemberModal] = useState(false);
  const [editingMember, setEditingMember] = useState<UserType | null>(null);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState<number | null>(null);
  const [actionMenuOpen, setActionMenuOpen] = useState<number | null>(null);
  const [members, setMembers] = useState<UserType[]>([]);

  useEffect(() => {
    setMembers(users);
  }, [users]);

  useEffect(() => {
    const fetchTeam = async () => {
      if (!currentUser?.team_id) return;

      try {
        setTeamLoading(true);
        const teamData = await api.getTeam(currentUser.team_id);
        setTeam(teamData);
      } catch (err: unknown) {
        const message = err instanceof Error ? err.message : 'Failed to fetch team';
        setTeamError(message);
      } finally {
        setTeamLoading(false);
      }
    };

    if (currentUser) {
      fetchTeam();
    }
  }, [currentUser]);

  const isLoading = usersLoading || teamLoading;
  const error = usersError || teamError;

  const isAdmin = currentUser?.role === 'admin';

  const getRoleConfig = (role: string) => {
    switch (role) {
      case 'admin':
        return {
          label: 'Admin',
          bgColor: 'bg-purple-100',
          textColor: 'text-purple-700',
          icon: Shield,
        };
      case 'facilitator':
        return {
          label: 'Facilitator',
          bgColor: 'bg-blue-100',
          textColor: 'text-blue-700',
          icon: Users,
        };
      default:
        return {
          label: 'Member',
          bgColor: 'bg-gray-100',
          textColor: 'text-gray-700',
          icon: User,
        };
    }
  };

  const getStats = () => {
    const total = members.length;
    const admins = members.filter((u) => u.role === 'admin').length;
    const regularMembers = members.filter((u) => u.role === 'member').length;
    const active = members.filter((u) => u.is_active).length;

    return { total, admins, members: regularMembers, active };
  };

  const handleAddMember = async (data: {
    email: string;
    name: string;
    password: string;
    role: string;
  }) => {
    if (!currentUser?.team_id) return null;

    try {
      const newMember = await api.createUser({
        ...data,
        team_id: currentUser.team_id,
      });
      setMembers((prev) => [...prev, newMember]);
      toast.success('Team member added successfully');
      return newMember;
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to add team member';
      toast.error(message);
      return null;
    }
  };

  const handleUpdateMember = async (id: number, data: Partial<UserType> & { password?: string }) => {
    try {
      const updated = await api.updateUser(id, data);
      setMembers((prev) =>
        prev.map((member) => (member.id === id ? updated : member))
      );
      toast.success('Team member updated successfully');
      return updated;
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to update team member';
      toast.error(message);
      return null;
    }
  };

  const handleDeleteMember = async (id: number) => {
    try {
      await api.deleteUser(id);
      setMembers((prev) => prev.filter((member) => member.id !== id));
      toast.success('Team member removed');
      setShowDeleteConfirm(null);
      return true;
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to remove team member';
      toast.error(message);
      return false;
    }
  };

  const handleChangeRole = async (id: number, newRole: string) => {
    return handleUpdateMember(id, { role: newRole as 'admin' | 'member' });
  };

  const stats = getStats();

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <Loader2 className="w-8 h-8 animate-spin text-primary-600" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-danger-50 border border-danger-200 rounded-lg p-6 text-center">
        <AlertCircle className="w-12 h-12 text-danger-600 mx-auto mb-4" />
        <h3 className="text-lg font-semibold text-danger-800 mb-2">Failed to load team</h3>
        <p className="text-danger-600 mb-4">{error}</p>
        <button onClick={() => window.location.reload()} className="btn-primary">
          Try Again
        </button>
      </div>
    );
  }

  return (
    <div>
      {/* Header */}
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Team</h1>
          <p className="text-gray-600">Manage your team members</p>
        </div>
        {isAdmin && (
          <button
            onClick={() => setShowAddMemberModal(true)}
            className="btn-primary flex items-center gap-2"
          >
            <Plus className="w-5 h-5" />
            Add Member
          </button>
        )}
      </div>

      {/* Team Info Card */}
      {team && (
        <div className="card mb-8">
          <div className="flex items-start gap-4">
            <div className="p-3 bg-primary-100 rounded-xl">
              <Building2 className="w-8 h-8 text-primary-600" />
            </div>
            <div className="flex-1">
              <h2 className="text-xl font-semibold text-gray-900">{team.name}</h2>
              <div className="flex flex-wrap items-center gap-4 mt-2 text-sm text-gray-600">
                <span className="flex items-center gap-1">
                  <Calendar className="w-4 h-4" />
                  Meeting Day: {DAYS_OF_WEEK[team.meeting_day]}
                </span>
                <span className="flex items-center gap-1">
                  <Clock className="w-4 h-4" />
                  Meeting Time: {team.meeting_time}
                </span>
              </div>
            </div>
            <div
              className={cn(
                'px-3 py-1 rounded-full text-sm font-medium',
                team.is_active
                  ? 'bg-success-100 text-success-700'
                  : 'bg-gray-100 text-gray-700'
              )}
            >
              {team.is_active ? 'Active' : 'Inactive'}
            </div>
          </div>
        </div>
      )}

      {/* Summary Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
        <div className="card">
          <p className="text-sm text-gray-600 mb-1">Total Members</p>
          <p className="text-2xl font-bold">{stats.total}</p>
        </div>
        <div className="card">
          <p className="text-sm text-gray-600 mb-1">Admins</p>
          <p className="text-2xl font-bold text-purple-600">{stats.admins}</p>
        </div>
        <div className="card">
          <p className="text-sm text-gray-600 mb-1">Members</p>
          <p className="text-2xl font-bold text-blue-600">{stats.members}</p>
        </div>
        <div className="card">
          <p className="text-sm text-gray-600 mb-1">Active</p>
          <p className="text-2xl font-bold text-success-600">{stats.active}</p>
        </div>
      </div>

      {/* Team Members Section */}
      <div className="mb-6">
        <h3 className="text-lg font-semibold text-gray-900 mb-4">Team Members</h3>
      </div>

      {/* Members List */}
      <div className="space-y-4">
        {members.map((member) => {
          const roleConfig = getRoleConfig(member.role);
          const RoleIcon = roleConfig.icon;
          const isCurrentUser = currentUser?.id === member.id;

          return (
            <div
              key={member.id}
              className={cn(
                'card relative',
                isCurrentUser && 'ring-2 ring-primary-500',
                actionMenuOpen === member.id && 'z-30'
              )}
            >
              <div className="flex items-start gap-4">
                <div className="flex-shrink-0">
                  {member.avatar_url ? (
                    <img
                      src={member.avatar_url}
                      alt={member.name}
                      className="w-12 h-12 rounded-full object-cover"
                    />
                  ) : (
                    <div className="w-12 h-12 rounded-full bg-gray-200 flex items-center justify-center">
                      <UserCircle className="w-8 h-8 text-gray-400" />
                    </div>
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <h4 className="font-medium text-gray-900 truncate">{member.name}</h4>
                    {isCurrentUser && (
                      <span className="text-xs bg-primary-100 text-primary-700 px-2 py-0.5 rounded-full">
                        You
                      </span>
                    )}
                  </div>
                  <p className="text-sm text-gray-500 truncate flex items-center gap-1 mt-1">
                    <Mail className="w-3 h-3" />
                    {member.email}
                  </p>
                  <div className="flex items-center gap-2 mt-2">
                    <span
                      className={cn(
                        'inline-flex items-center gap-1 px-2 py-1 rounded-full text-xs font-medium',
                        roleConfig.bgColor,
                        roleConfig.textColor
                      )}
                    >
                      <RoleIcon className="w-3 h-3" />
                      {roleConfig.label}
                    </span>
                    {!member.is_active && (
                      <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-gray-100 text-gray-600">
                        Inactive
                      </span>
                    )}
                  </div>
                </div>

                {/* Actions Menu (only for admins, not for self) */}
                {isAdmin && !isCurrentUser && (
                  <div className="relative">
                    <button
                      onClick={() =>
                        setActionMenuOpen(actionMenuOpen === member.id ? null : member.id)
                      }
                      className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
                    >
                      <MoreHorizontal className="w-5 h-5 text-gray-400" />
                    </button>

                    {actionMenuOpen === member.id && (
                      <>
                        <div
                          className="fixed inset-0 z-40"
                          onClick={() => setActionMenuOpen(null)}
                        />
                        <div className="absolute right-0 mt-2 w-48 bg-white rounded-lg shadow-lg border border-gray-200 py-1 z-50">
                          <button
                            onClick={() => {
                              setEditingMember(member);
                              setShowAddMemberModal(true);
                              setActionMenuOpen(null);
                            }}
                            className="w-full px-4 py-2 text-left text-sm text-gray-700 hover:bg-gray-50 flex items-center gap-2"
                          >
                            <Edit3 className="w-4 h-4" />
                            Edit
                          </button>
                          <button
                            onClick={async () => {
                              await handleChangeRole(
                                member.id,
                                member.role === 'admin' ? 'member' : 'admin'
                              );
                              setActionMenuOpen(null);
                            }}
                            className="w-full px-4 py-2 text-left text-sm text-gray-700 hover:bg-gray-50 flex items-center gap-2"
                          >
                            <Key className="w-4 h-4" />
                            {member.role === 'admin' ? 'Demote to Member' : 'Promote to Admin'}
                          </button>
                          <button
                            onClick={() => {
                              setShowDeleteConfirm(member.id);
                              setActionMenuOpen(null);
                            }}
                            className="w-full px-4 py-2 text-left text-sm text-danger-600 hover:bg-danger-50 flex items-center gap-2"
                          >
                            <UserMinus className="w-4 h-4" />
                            Remove from Team
                          </button>
                        </div>
                      </>
                    )}
                  </div>
                )}
              </div>
            </div>
          );
        })}

        {/* Empty State */}
        {members.length === 0 && (
          <div className="text-center py-12 text-gray-500">
            <Users className="w-12 h-12 mx-auto mb-4 text-gray-300" />
            <p className="mb-2">No team members found.</p>
            {isAdmin && (
              <button
                onClick={() => setShowAddMemberModal(true)}
                className="text-primary-600 hover:text-primary-700 font-medium"
              >
                Add the first member
              </button>
            )}
          </div>
        )}
      </div>

      {/* Add/Edit Member Modal */}
      {showAddMemberModal && (
        <MemberModal
          member={editingMember}
          currentUserId={currentUser?.id || 0}
          onClose={() => {
            setShowAddMemberModal(false);
            setEditingMember(null);
          }}
          onCreate={handleAddMember}
          onUpdate={handleUpdateMember}
        />
      )}

      {/* Delete Confirmation Modal */}
      {showDeleteConfirm !== null && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-xl max-w-md w-full p-6">
            <h3 className="text-lg font-semibold text-gray-900 mb-2">Remove Team Member</h3>
            <p className="text-gray-600 mb-6">
              Are you sure you want to remove this member from the team? They will lose access to all team data.
            </p>
            <div className="flex gap-3 justify-end">
              <button onClick={() => setShowDeleteConfirm(null)} className="btn-secondary">
                Cancel
              </button>
              <button
                onClick={() => handleDeleteMember(showDeleteConfirm)}
                className="bg-danger-600 hover:bg-danger-700 text-white px-4 py-2 rounded-lg font-medium"
              >
                Remove
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// Member Modal Component
interface MemberModalProps {
  member: UserType | null;
  currentUserId: number;
  onClose: () => void;
  onCreate: (data: {
    email: string;
    name: string;
    password: string;
    role: string;
  }) => Promise<UserType | null>;
  onUpdate: (id: number, data: Partial<UserType> & { password?: string }) => Promise<UserType | null>;
}

function MemberModal({
  member,
  currentUserId,
  onClose,
  onCreate,
  onUpdate,
}: MemberModalProps) {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formData, setFormData] = useState({
    name: member?.name || '',
    email: member?.email || '',
    password: '',
    role: member?.role || 'member',
  });
  const [errors, setErrors] = useState<{ name?: string; email?: string; password?: string }>({});

  const validateForm = () => {
    const newErrors: { name?: string; email?: string; password?: string } = {};
    if (!formData.name.trim()) {
      newErrors.name = 'Name is required';
    }
    if (!formData.email.trim()) {
      newErrors.email = 'Email is required';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)) {
      newErrors.email = 'Invalid email format';
    }
    if (!member && !formData.password) {
      newErrors.password = 'Password is required for new members';
    } else if (!member && formData.password.length < 8) {
      newErrors.password = 'Password must be at least 8 characters';
    }
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateForm()) return;

    setIsSubmitting(true);
    try {
      if (member) {
        const updateData: Partial<UserType> & { password?: string } = {
          name: formData.name,
          email: formData.email,
          role: formData.role as 'admin' | 'member',
        };
        if (formData.password) {
          updateData.password = formData.password;
        }
        await onUpdate(member.id, updateData);
      } else {
        await onCreate({
          name: formData.name,
          email: formData.email,
          password: formData.password,
          role: formData.role,
        });
      }
      onClose();
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl shadow-xl max-w-lg w-full">
        <div className="flex items-center justify-between p-6 border-b">
          <h2 className="text-xl font-semibold text-gray-900">
            {member ? 'Edit Member' : 'Add Team Member'}
          </h2>
          <button onClick={onClose} className="p-2 hover:bg-gray-100 rounded-lg">
            <X className="w-5 h-5 text-gray-500" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Full Name
            </label>
            <input
              type="text"
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              className={cn('input w-full', errors.name && 'border-danger-500')}
              placeholder="Enter full name"
            />
            {errors.name && (
              <p className="mt-1 text-sm text-danger-600">{errors.name}</p>
            )}
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Email Address
            </label>
            <input
              type="email"
              value={formData.email}
              onChange={(e) => setFormData({ ...formData, email: e.target.value })}
              className={cn('input w-full', errors.email && 'border-danger-500')}
              placeholder="Enter email address"
            />
            {errors.email && (
              <p className="mt-1 text-sm text-danger-600">{errors.email}</p>
            )}
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              {member ? 'New Password (leave blank to keep current)' : 'Password'}
            </label>
            <input
              type="password"
              value={formData.password}
              onChange={(e) => setFormData({ ...formData, password: e.target.value })}
              className={cn('input w-full', errors.password && 'border-danger-500')}
              placeholder={member ? 'Enter new password' : 'Enter password'}
            />
            {errors.password && (
              <p className="mt-1 text-sm text-danger-600">{errors.password}</p>
            )}
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Role
            </label>
            <select
              value={formData.role}
              onChange={(e) => setFormData({ ...formData, role: e.target.value })}
              className="input w-full"
            >
              <option value="member">Member</option>
              <option value="admin">Admin</option>
            </select>
          </div>

          <div className="flex gap-3 justify-end pt-4">
            <button
              type="button"
              onClick={onClose}
              className="btn-secondary"
              disabled={isSubmitting}
            >
              Cancel
            </button>
            <button type="submit" className="btn-primary" disabled={isSubmitting}>
              {isSubmitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin mr-2" />
                  Saving...
                </>
              ) : member ? (
                'Update Member'
              ) : (
                'Add Member'
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
