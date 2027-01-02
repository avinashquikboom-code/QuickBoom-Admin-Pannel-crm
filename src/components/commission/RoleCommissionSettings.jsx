'use client';

import * as React from 'react';
import { RoleCommissionConfigurationsCard } from './RoleCommissionConfigurationsCard';
import { PreviewCommissionCard } from './PreviewCommissionCard';
import api from '../../../lib/api';

import { hrmError } from '@/modules/hrm/hrm-api';

const unwrap = (value) => value?.data ?? value;

export function RoleCommissionSettings() {
  const [roles, setRoles] = React.useState([]);
  const [previewRoles, setPreviewRoles] = React.useState([]);
  const [rolesLoading, setRolesLoading] = React.useState(false);
  const [rolesError, setRolesError] = React.useState('');

  const loadRoles = React.useCallback(async () => {
    setRolesLoading(true);
    setRolesError('');
    try {
      const [allRes, bpoRes] = await Promise.all([
        api.get('/commissions/configs/roles'),
        api.get('/commissions/configs/roles', { params: { department: 'BPO,Sales' } }),
      ]);
      const allData = unwrap(allRes);
      const bpoData = unwrap(bpoRes);
      setRoles(Array.isArray(allData) ? allData : Array.isArray(allData?.items) ? allData.items : []);
      setPreviewRoles(Array.isArray(bpoData) ? bpoData : Array.isArray(bpoData?.items) ? bpoData.items : []);
    } catch (err) {
      setRolesError(hrmError(err) || 'Failed to load BPO department roles.');
    } finally {
      setRolesLoading(false);
    }
  }, []);

  React.useEffect(() => {
    loadRoles();
  }, [loadRoles]);

  return (
    <div className="space-y-5 sm:space-y-6">
      <RoleCommissionConfigurationsCard
        roles={roles}
        onRolesLoaded={(loaded) => setRoles(loaded)}
      />
      <PreviewCommissionCard
        roles={previewRoles}
        rolesLoading={rolesLoading}
        rolesError={rolesError}
        onRetryRoles={loadRoles}
      />
    </div>
  );
}
