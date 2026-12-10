'use client';

import * as React from 'react';
import {
  AlertTriangle,
  ChevronRight,
  ClipboardCopy,
  Copy,
  Download,
  Eye,
  FolderInput,
  FolderPlus,
  Globe,
  Grid3X3,
  HardDrive,
  Info,
  KeyRound,
  Link2,
  List,
  Lock,
  LockOpen,
  Pencil,
  RefreshCw,
  RotateCcw,
  Search,
  Settings2,
  Share2,
  ShieldAlert,
  ShieldOff,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { AdminSelectCheckbox } from '@/components/admin/bulk-selection';
import { Button } from '@/components/common/Button';
import { Input } from '@/components/common/Input';
import { Label } from '@/components/common/Label';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { toast } from '@/hooks/use-toast';
import {
  createShareLink,
  createStorageFolder,
  fetchStorageFileBlob,
  getFileManageAccess,
  getShareLinkForFile,
  getStorageFileDetails,
  listStorageItems,
  listStorageTeams,
  moveStorageItems,
  permanentDeleteStorageItems,
  regenerateShareLink,
  removeStorageFilePassword,
  renameStorageFile,
  renameStorageFolder,
  restoreStorageItems,
  revokeShareLink,
  revokeStorageShare,
  searchStorageEmployees,
  setStorageFilePassword,
  shareStorageItems,
  softDeleteStorageItems,
  storageError,
  updateShareLink,
  uploadStorageFiles,
  verifyStorageFilePassword,
} from './storage-api';
import {
  FOLDER_VISUAL,
  TOTAL_QUOTA_BYTES,
  formatBytes,
  formatDateTime,
  getFileVisual,
} from './storage-utils';

const CATEGORIES = [
  { value: '', label: 'All Types' },
  { value: 'PDF', label: 'PDF' },
  { value: 'WORD', label: 'Word' },
  { value: 'EXCEL', label: 'Excel / CSV' },
  { value: 'POWERPOINT', label: 'PowerPoint' },
  { value: 'IMAGE', label: 'Images' },
  { value: 'ARCHIVE', label: 'ZIP / RAR / 7Z' },
  { value: 'TEXT', label: 'Text' },
  { value: 'AUDIO', label: 'Audio' },
  { value: 'VIDEO', label: 'Video' },
];

export default function StorageWorkspace({
  scope = 'my-files',
  title = 'My Files',
  subtitle = 'Private 1 GB cloud storage with folder organization, password protection, and employee sharing.',
}) {
  const isTrash = scope === 'recently-deleted';

  const [folderId, setFolderId] = React.useState(null);
  const [folders, setFolders] = React.useState([]);
  const [files, setFiles] = React.useState([]);
  const [breadcrumbs, setBreadcrumbs] = React.useState([]);
  const [overview, setOverview] = React.useState(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState('');

  const [viewMode, setViewMode] = React.useState('grid');
  const [searchInput, setSearchInput] = React.useState('');
  const [search, setSearch] = React.useState('');
  const [category, setCategory] = React.useState('');
  const [sortBy, setSortBy] = React.useState('latest');
  const [sharedOnly, setSharedOnly] = React.useState(false);

  // Selection
  const [selectedFileIds, setSelectedFileIds] = React.useState([]);
  const [selectedFolderIds, setSelectedFolderIds] = React.useState([]);

  // Upload modal
  const [uploadOpen, setUploadOpen] = React.useState(false);
  const [queuedFiles, setQueuedFiles] = React.useState([]);
  const [uploadProtect, setUploadProtect] = React.useState(false);
  const [uploadPassword, setUploadPassword] = React.useState('');
  const [uploadConfirm, setUploadConfirm] = React.useState('');
  const [uploadProgress, setUploadProgress] = React.useState(0);
  const [uploading, setUploading] = React.useState(false);
  const abortRef = React.useRef(null);

  // Create/Rename folder or file
  const [newFolderOpen, setNewFolderOpen] = React.useState(false);
  const [newFolderName, setNewFolderName] = React.useState('');
  const [renameTarget, setRenameTarget] = React.useState(null); // { type: 'file'|'folder', item }
  const [renameValue, setRenameValue] = React.useState('');

  // Move modal
  const [moveOpen, setMoveOpen] = React.useState(false);
  const [movePayload, setMovePayload] = React.useState({ fileIds: [], folderIds: [] });
  const [moveTargetFolderId, setMoveTargetFolderId] = React.useState('');
  const [allFoldersForMove, setAllFoldersForMove] = React.useState([]);

  // Password modal (set/update/remove)
  const [pwTarget, setPwTarget] = React.useState(null);
  const [pwValue, setPwValue] = React.useState('');
  const [pwConfirm, setPwConfirm] = React.useState('');

  // Unlock modal (for preview/download of password-protected file)
  const [unlockTarget, setUnlockTarget] = React.useState(null); // { file, mode: 'preview'|'download' }
  const [unlockPassword, setUnlockPassword] = React.useState('');
  const [unlocking, setUnlocking] = React.useState(false);

  // Preview modal
  const [previewState, setPreviewState] = React.useState(null); // { file, url, textContent, kind }

  // Details modal
  const [detailsFile, setDetailsFile] = React.useState(null);

  // Share modal
  const [shareOpen, setShareOpen] = React.useState(false);
  const [shareTargets, setShareTargets] = React.useState({ fileIds: [], folderIds: [], label: '' });
  const [employees, setEmployees] = React.useState([]);
  const [teams, setTeams] = React.useState([]);
  const [empSearch, setEmpSearch] = React.useState('');
  const [selectedEmpIds, setSelectedEmpIds] = React.useState([]);
  const [selectedTeamIds, setSelectedTeamIds] = React.useState([]);
  const [sharePermission, setSharePermission] = React.useState('DOWNLOAD');
  const [shareExpiresAt, setShareExpiresAt] = React.useState('');
  const [shareSendEmail, setShareSendEmail] = React.useState(true);
  const [sharing, setSharing] = React.useState(false);

  // General access (link sharing) in share modal
  const [generalAccess, setGeneralAccess] = React.useState('restricted'); // 'restricted' | 'anyone'
  const [linkPermission, setLinkPermission] = React.useState('DOWNLOAD');
  const [linkExpiresAt, setLinkExpiresAt] = React.useState('');
  const [linkData, setLinkData] = React.useState(null); // { id, token, shareUrl, ... }
  const [linkLoading, setLinkLoading] = React.useState(false);
  const [linkCopied, setLinkCopied] = React.useState(false);

  // Manage Access modal
  const [manageAccessOpen, setManageAccessOpen] = React.useState(false);
  const [manageAccessFileId, setManageAccessFileId] = React.useState(null);
  const [manageAccessData, setManageAccessData] = React.useState(null);
  const [manageAccessLoading, setManageAccessLoading] = React.useState(false);

  // Delete / Permanent delete confirmation
  const [deleteConfirm, setDeleteConfirm] = React.useState(null); // { permanent: boolean, fileIds: [], folderIds: [], label: string }
  const [busyAction, setBusyAction] = React.useState(false);

  React.useEffect(() => {
    const t = setTimeout(() => setSearch(searchInput.trim()), 300);
    return () => clearTimeout(t);
  }, [searchInput]);

  const fetchItems = React.useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await listStorageItems({
        scope,
        folderId: folderId || undefined,
        search: search || undefined,
        category: category || undefined,
        sortBy,
        sortOrder: sortBy === 'name' || sortBy === 'oldest' ? 'asc' : 'desc',
        sharedOnly: sharedOnly ? 'true' : undefined,
      });
      setFolders(Array.isArray(res?.folders) ? res.folders : []);
      setFiles(Array.isArray(res?.files) ? res.files : []);
      setBreadcrumbs(Array.isArray(res?.breadcrumbs) ? res.breadcrumbs : []);
      setOverview(res?.overview || null);
    } catch (err) {
      setError(storageError(err));
    } finally {
      setLoading(false);
    }
  }, [scope, folderId, search, category, sortBy, sharedOnly]);

  React.useEffect(() => {
    fetchItems();
  }, [fetchItems]);

  const totalSelected = selectedFileIds.length + selectedFolderIds.length;
  const allSelected =
    folders.length + files.length > 0 &&
    folders.every((f) => selectedFolderIds.includes(f.id)) &&
    files.every((f) => selectedFileIds.includes(f.id));

  const toggleSelectAll = (checked) => {
    if (checked) {
      setSelectedFolderIds(folders.map((f) => f.id));
      setSelectedFileIds(files.map((f) => f.id));
    } else {
      setSelectedFolderIds([]);
      setSelectedFileIds([]);
    }
  };

  const clearSelection = () => {
    setSelectedFileIds([]);
    setSelectedFolderIds([]);
  };

  const handleUploadSubmit = async () => {
    if (queuedFiles.length === 0 || uploading) return;
    if (uploadProtect) {
      if (uploadPassword.length < 4) {
        toast.error('Password must be at least 4 characters.');
        return;
      }
      if (uploadPassword !== uploadConfirm) {
        toast.error('Password and confirm password do not match.');
        return;
      }
    }
    const controller = new AbortController();
    abortRef.current = controller;
    setUploading(true);
    setUploadProgress(0);
    try {
      const res = await uploadStorageFiles(queuedFiles, {
        folderId,
        passwordProtect: uploadProtect,
        password: uploadPassword,
        confirmPassword: uploadConfirm,
        signal: controller.signal,
        onUploadProgress: (evt) => {
          if (evt.total) setUploadProgress(Math.round((evt.loaded / evt.total) * 100));
        },
      });
      const ok = Number(res?.uploadedCount || 0);
      const fail = Number(res?.failedCount || 0);
      if (ok > 0) toast.success(`${ok} file(s) uploaded${fail ? `, ${fail} failed` : ''}.`);
      if (fail > 0) {
        const firstErr = res?.results?.find((r) => !r.success)?.error;
        toast.error(firstErr || `${fail} file(s) failed to upload.`);
      }
      setUploadOpen(false);
      setQueuedFiles([]);
      setUploadProtect(false);
      setUploadPassword('');
      setUploadConfirm('');
      fetchItems();
    } catch (err) {
      if (err?.name === 'CanceledError' || err?.code === 'ERR_CANCELED') {
        toast.info('Upload cancelled.');
      } else {
        toast.error(storageError(err));
      }
    } finally {
      setUploading(false);
      abortRef.current = null;
    }
  };

  const handleCreateFolder = async () => {
    if (!newFolderName.trim()) return;
    setBusyAction(true);
    try {
      await createStorageFolder(newFolderName.trim(), folderId);
      toast.success('Folder created.');
      setNewFolderOpen(false);
      setNewFolderName('');
      fetchItems();
    } catch (err) {
      toast.error(storageError(err));
    } finally {
      setBusyAction(false);
    }
  };

  const handleRenameSubmit = async () => {
    if (!renameTarget || !renameValue.trim()) return;
    setBusyAction(true);
    try {
      if (renameTarget.type === 'folder') {
        await renameStorageFolder(renameTarget.item.id, renameValue.trim());
      } else {
        await renameStorageFile(renameTarget.item.id, renameValue.trim());
      }
      toast.success('Renamed successfully.');
      setRenameTarget(null);
      fetchItems();
    } catch (err) {
      toast.error(storageError(err));
    } finally {
      setBusyAction(false);
    }
  };

  const openMoveDialog = async (fileIds, folderIds) => {
    setMovePayload({ fileIds, folderIds });
    setMoveTargetFolderId('');
    setMoveOpen(true);
    try {
      const res = await listStorageItems({ scope: 'folders' });
      setAllFoldersForMove(Array.isArray(res?.folders) ? res.folders : []);
    } catch {
      setAllFoldersForMove([]);
    }
  };

  const handleMoveSubmit = async () => {
    setBusyAction(true);
    try {
      await moveStorageItems({
        ...movePayload,
        targetFolderId: moveTargetFolderId ? Number(moveTargetFolderId) : null,
      });
      toast.success('Moved successfully.');
      setMoveOpen(false);
      clearSelection();
      fetchItems();
    } catch (err) {
      toast.error(storageError(err));
    } finally {
      setBusyAction(false);
    }
  };

  const executeFileAccess = async (file, mode, unlockToken) => {
    try {
      const blob = await fetchStorageFileBlob(file.id, { mode, unlockToken });
      const blobObj = blob instanceof Blob ? blob : new Blob([blob], { type: file.mimeType });
      const url = URL.createObjectURL(blobObj);
      if (mode === 'download') {
        const a = document.createElement('a');
        a.href = url;
        a.download = file.originalName;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 10000);
        return;
      }
      const ext = String(file.extension || '').toLowerCase();
      if (['txt', 'csv', 'rtf'].includes(ext)) {
        const textContent = await blobObj.text();
        URL.revokeObjectURL(url);
        setPreviewState({ file, kind: 'text', textContent, url: null });
      } else if (file.fileCategory === 'IMAGE') {
        setPreviewState({ file, kind: 'image', url, textContent: '' });
      } else if (ext === 'pdf') {
        setPreviewState({ file, kind: 'pdf', url, textContent: '' });
      } else {
        setPreviewState({ file, kind: 'unsupported', url, textContent: '' });
      }
    } catch (err) {
      toast.error(storageError(err));
    }
  };

  const handleFileAccess = (file, mode) => {
    if (file.isPasswordProtected) {
      setUnlockPassword('');
      setUnlockTarget({ file, mode });
    } else {
      executeFileAccess(file, mode, undefined);
    }
  };

  const handleUnlockSubmit = async () => {
    if (!unlockTarget || !unlockPassword) return;
    setUnlocking(true);
    try {
      const res = await verifyStorageFilePassword(unlockTarget.file.id, unlockPassword);
      const token = res?.unlockToken;
      const target = unlockTarget;
      setUnlockTarget(null);
      setUnlockPassword('');
      await executeFileAccess(target.file, target.mode, token);
    } catch (err) {
      toast.error(storageError(err));
    } finally {
      setUnlocking(false);
    }
  };

  const handleSavePassword = async () => {
    if (!pwTarget || pwValue.length < 4) {
      toast.error('Password must be at least 4 characters.');
      return;
    }
    if (pwValue !== pwConfirm) {
      toast.error('Passwords do not match.');
      return;
    }
    setBusyAction(true);
    try {
      await setStorageFilePassword(pwTarget.id, pwValue, pwConfirm);
      toast.success('File password protection updated.');
      setPwTarget(null);
      setPwValue('');
      setPwConfirm('');
      fetchItems();
    } catch (err) {
      toast.error(storageError(err));
    } finally {
      setBusyAction(false);
    }
  };

  const handleRemovePassword = async () => {
    if (!pwTarget) return;
    setBusyAction(true);
    try {
      await removeStorageFilePassword(pwTarget.id);
      toast.success('Password protection removed.');
      setPwTarget(null);
      fetchItems();
    } catch (err) {
      toast.error(storageError(err));
    } finally {
      setBusyAction(false);
    }
  };

  const openShareDialog = async (fileIds, folderIds, label) => {
    setShareTargets({ fileIds, folderIds, label });
    setSelectedEmpIds([]);
    setSelectedTeamIds([]);
    setSharePermission('DOWNLOAD');
    setShareExpiresAt('');
    setGeneralAccess('restricted');
    setLinkData(null);
    setLinkPermission('DOWNLOAD');
    setLinkExpiresAt('');
    setLinkCopied(false);
    setShareOpen(true);
    try {
      const [emps, tms] = await Promise.all([searchStorageEmployees(''), listStorageTeams()]);
      setEmployees(emps);
      setTeams(tms);
    } catch {
      setEmployees([]);
      setTeams([]);
    }
    if (fileIds.length === 1 && folderIds.length === 0) {
      try {
        const existing = await getShareLinkForFile(fileIds[0]);
        if (existing && existing.accessStatus === 'ACTIVE') {
          setGeneralAccess('anyone');
          setLinkData(existing);
          setLinkPermission(existing.permission || 'DOWNLOAD');
          if (existing.expiresAt) setLinkExpiresAt(existing.expiresAt.slice(0, 10));
        }
      } catch {}
    }
  };

  const handleCreateLink = async () => {
    if (shareTargets.fileIds.length !== 1) return;
    setLinkLoading(true);
    try {
      const res = await createShareLink(shareTargets.fileIds[0], {
        permission: linkPermission,
        expiresAt: linkExpiresAt ? new Date(linkExpiresAt).toISOString() : null,
      });
      setLinkData(res);
      setGeneralAccess('anyone');
      toast.success('Share link created.');
    } catch (err) {
      toast.error(storageError(err));
    } finally {
      setLinkLoading(false);
    }
  };

  const handleRevokeLink = async () => {
    if (!linkData?.id) return;
    setLinkLoading(true);
    try {
      await revokeShareLink(linkData.id);
      setLinkData(null);
      setGeneralAccess('restricted');
      toast.success('Share link revoked.');
    } catch (err) {
      toast.error(storageError(err));
    } finally {
      setLinkLoading(false);
    }
  };

  const handleRegenerateLink = async () => {
    if (!linkData?.id) return;
    setLinkLoading(true);
    try {
      const res = await regenerateShareLink(linkData.id);
      setLinkData(res);
      setLinkCopied(false);
      toast.success('Link regenerated. Old link is now invalid.');
    } catch (err) {
      toast.error(storageError(err));
    } finally {
      setLinkLoading(false);
    }
  };

  const handleUpdateLink = async (field, value) => {
    if (!linkData?.id) return;
    try {
      await updateShareLink(linkData.id, { [field]: value });
      setLinkData((d) => ({ ...d, [field]: value }));
      toast.success('Link updated.');
    } catch (err) {
      toast.error(storageError(err));
    }
  };

  const handleCopyLink = () => {
    const url = linkData?.shareUrl || linkData?.token;
    if (!url) return;
    const shareUrl = url.startsWith('http') ? url : `${window.location.origin}/shared/file/${url}`;
    navigator.clipboard.writeText(shareUrl);
    setLinkCopied(true);
    toast.success('Link copied to clipboard.');
    setTimeout(() => setLinkCopied(false), 3000);
  };

  const openManageAccess = async (fileId) => {
    setManageAccessFileId(fileId);
    setManageAccessOpen(true);
    setManageAccessLoading(true);
    try {
      const data = await getFileManageAccess(fileId);
      setManageAccessData(data);
    } catch (err) {
      toast.error(storageError(err));
    } finally {
      setManageAccessLoading(false);
    }
  };

  const handleRevokeEmployeeAccess = async (shareId) => {
    try {
      await revokeStorageShare(shareId);
      toast.success('Employee access revoked.');
      if (manageAccessFileId) openManageAccess(manageAccessFileId);
    } catch (err) {
      toast.error(storageError(err));
    }
  };

  const handleShareSubmit = async () => {
    if (selectedEmpIds.length === 0 && selectedTeamIds.length === 0 && generalAccess === 'restricted') {
      toast.error('Select at least one employee or team.');
      return;
    }
    setSharing(true);
    try {
      if (selectedEmpIds.length > 0 || selectedTeamIds.length > 0) {
        const res = await shareStorageItems({
          fileIds: shareTargets.fileIds,
          folderIds: shareTargets.folderIds,
          employeeIds: selectedEmpIds,
          teamIds: selectedTeamIds,
          permission: sharePermission,
          expiresAt: shareExpiresAt ? new Date(shareExpiresAt).toISOString() : null,
          sendEmail: shareSendEmail,
        });
        toast.success(`Shared with ${res?.sharedCount || selectedEmpIds.length} recipient(s).`);
      }
      if (generalAccess === 'anyone' && !linkData && shareTargets.fileIds.length === 1) {
        await handleCreateLink();
      }
      setShareOpen(false);
      clearSelection();
      fetchItems();
    } catch (err) {
      toast.error(storageError(err));
    } finally {
      setSharing(false);
    }
  };

  const handleDeleteConfirm = async () => {
    if (!deleteConfirm || busyAction) return;
    setBusyAction(true);
    try {
      if (deleteConfirm.permanent) {
        await permanentDeleteStorageItems({
          fileIds: deleteConfirm.fileIds,
          folderIds: deleteConfirm.folderIds,
        });
        toast.success('Permanently deleted and storage reclaimed.');
      } else {
        await softDeleteStorageItems({
          fileIds: deleteConfirm.fileIds,
          folderIds: deleteConfirm.folderIds,
        });
        toast.success('Moved to Recently Deleted.');
      }
      setDeleteConfirm(null);
      clearSelection();
      fetchItems();
    } catch (err) {
      toast.error(storageError(err));
    } finally {
      setBusyAction(false);
    }
  };

  const handleRestore = async (fileIds, folderIds) => {
    setBusyAction(true);
    try {
      await restoreStorageItems({ fileIds, folderIds });
      toast.success('Restored successfully.');
      clearSelection();
      fetchItems();
    } catch (err) {
      toast.error(storageError(err));
    } finally {
      setBusyAction(false);
    }
  };

  const openDetails = async (file) => {
    setDetailsFile(file);
    try {
      const full = await getStorageFileDetails(file.id);
      if (full) setDetailsFile(full);
    } catch {
      // keep summary
    }
  };

  const usedBytes = overview?.usedBytes ?? 0;
  const pct = overview?.usagePercentage ?? 0;

  const filteredEmployees = employees.filter((e) => {
    if (!empSearch.trim()) return true;
    const q = empSearch.toLowerCase();
    const name = `${e.firstName || ''} ${e.lastName || ''}`.toLowerCase();
    return (
      name.includes(q) ||
      (e.email || '').toLowerCase().includes(q) ||
      (e.employeeCode || '').toLowerCase().includes(q) ||
      (e.department?.name || '').toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-5 p-4 md:p-6">
      {/* Header + 1 GB Storage Quota Bar */}
      <div className="rounded-2xl border border-emerald-100 bg-white p-5 shadow-sm">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-start gap-3">
            <div className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-[#16A34A]">
              <HardDrive className="size-5" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-slate-900">{title}</h1>
              <p className="mt-0.5 text-sm text-slate-500">{subtitle}</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {!isTrash ? (
              <>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    setNewFolderName('');
                    setNewFolderOpen(true);
                  }}
                  className="h-10 rounded-xl border-slate-200 px-3.5 text-sm font-semibold text-slate-700"
                >
                  <FolderPlus className="mr-1.5 size-4 text-amber-500" />
                  New Folder
                </Button>
                <Button
                  type="button"
                  disabled={overview?.isQuotaFull}
                  onClick={() => setUploadOpen(true)}
                  className="h-10 rounded-xl bg-[#16A34A] px-4 text-sm font-semibold text-white hover:bg-[#15803D] disabled:opacity-50"
                >
                  <Upload className="mr-1.5 size-4" />
                  Upload Files
                </Button>
              </>
            ) : null}
            <Button
              type="button"
              variant="outline"
              onClick={fetchItems}
              disabled={loading}
              className="h-10 rounded-xl border-slate-200 px-3 text-sm font-semibold"
            >
              <RefreshCw className={`size-4 ${loading ? 'animate-spin text-[#16A34A]' : ''}`} />
            </Button>
          </div>
        </div>

        {/* 1 GB Quota Progress */}
        <div className="mt-4 rounded-xl border border-slate-100 bg-slate-50/70 p-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-semibold text-slate-700">
              Storage Used: <span className="text-[#16A34A]">{formatBytes(usedBytes)}</span> of 1 GB ({formatBytes(TOTAL_QUOTA_BYTES)})
            </span>
            <span className="text-slate-500">
              Available: <b>{formatBytes(overview?.availableBytes ?? TOTAL_QUOTA_BYTES)}</b> · {pct}% used ·{' '}
              {overview?.fileCount ?? 0} files · {overview?.folderCount ?? 0} folders
            </span>
          </div>
          <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-slate-200">
            <div
              className={`h-full rounded-full transition-all duration-500 ${
                pct >= 95 ? 'bg-rose-600' : pct >= 80 ? 'bg-amber-500' : 'bg-[#16A34A]'
              }`}
              style={{ width: `${Math.min(100, pct)}%` }}
            />
          </div>
          {overview?.isQuotaFull ? (
            <p className="mt-2 flex items-center gap-1.5 text-xs font-semibold text-rose-700">
              <AlertTriangle className="size-3.5" />
              Storage limit reached (1 GB). Permanently delete files from Recently Deleted to free up space.
            </p>
          ) : null}
        </div>
      </div>

      {/* Breadcrumbs + Search / Filters / View Toggle */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-3">
        {!isTrash && scope !== 'shared-files' ? (
          <div className="flex flex-wrap items-center gap-1.5 text-xs font-semibold text-slate-600">
            <button
              type="button"
              onClick={() => setFolderId(null)}
              className={`rounded-lg px-2 py-1 hover:bg-emerald-50 ${!folderId ? 'bg-emerald-50 text-[#15803D]' : ''}`}
            >
              {title}
            </button>
            {breadcrumbs.map((b) => (
              <React.Fragment key={b.id}>
                <ChevronRight className="size-3.5 text-slate-400" />
                <button
                  type="button"
                  onClick={() => setFolderId(b.id)}
                  className={`rounded-lg px-2 py-1 hover:bg-emerald-50 ${folderId === b.id ? 'bg-emerald-50 text-[#15803D]' : ''}`}
                >
                  {b.name}
                </button>
              </React.Fragment>
            ))}
          </div>
        ) : null}

        <div className="grid grid-cols-1 gap-3 md:grid-cols-12 md:items-center">
          <div className="md:col-span-5 relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
            <Input
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search files or folders..."
              className="h-10 rounded-xl border-slate-200 pl-9"
            />
          </div>
          <div className="md:col-span-2">
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm"
            >
              {CATEGORIES.map((c) => (
                <option key={c.value} value={c.value}>{c.label}</option>
              ))}
            </select>
          </div>
          <div className="md:col-span-2">
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm"
            >
              <option value="latest">Latest first</option>
              <option value="oldest">Oldest first</option>
              <option value="name">Name (A–Z)</option>
              <option value="size">Size</option>
              <option value="type">Type</option>
            </select>
          </div>
          <div className="md:col-span-3 flex items-center justify-end gap-2">
            {!isTrash && scope === 'my-files' ? (
              <label className="flex cursor-pointer items-center gap-1.5 text-xs font-medium text-slate-600">
                <input
                  type="checkbox"
                  checked={sharedOnly}
                  onChange={(e) => setSharedOnly(e.target.checked)}
                  className="size-4 rounded accent-[#16A34A]"
                />
                Shared only
              </label>
            ) : null}
            <div className="inline-flex rounded-xl border border-slate-200 p-0.5">
              <button
                type="button"
                onClick={() => setViewMode('grid')}
                className={`rounded-lg p-1.5 ${viewMode === 'grid' ? 'bg-emerald-50 text-[#16A34A]' : 'text-slate-500'}`}
                title="Grid view"
              >
                <Grid3X3 className="size-4" />
              </button>
              <button
                type="button"
                onClick={() => setViewMode('list')}
                className={`rounded-lg p-1.5 ${viewMode === 'list' ? 'bg-emerald-50 text-[#16A34A]' : 'text-slate-500'}`}
                title="List view"
              >
                <List className="size-4" />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Bulk Toolbar */}
      {totalSelected > 0 ? (
        <div className="flex flex-col gap-3 rounded-2xl border border-emerald-200 bg-emerald-50/80 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <span className="rounded-full bg-[#16A34A] px-2.5 py-0.5 text-xs font-semibold text-white">
              {totalSelected} selected
            </span>
            <button type="button" onClick={clearSelection} className="text-xs font-semibold text-[#15803D] underline">
              Clear Selection
            </button>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {!isTrash ? (
              <>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => openMoveDialog(selectedFileIds, selectedFolderIds)}
                  className="h-8 rounded-lg border-slate-200 bg-white px-3 text-xs font-semibold"
                >
                  <FolderInput className="mr-1 size-3.5" /> Move
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => openShareDialog(selectedFileIds, selectedFolderIds, `${totalSelected} selected items`)}
                  className="h-8 rounded-lg border-emerald-200 bg-white px-3 text-xs font-semibold text-[#15803D]"
                >
                  <Share2 className="mr-1 size-3.5" /> Share
                </Button>
                <Button
                  type="button"
                  onClick={() =>
                    setDeleteConfirm({
                      permanent: false,
                      fileIds: selectedFileIds,
                      folderIds: selectedFolderIds,
                      label: `${totalSelected} selected item(s)`,
                    })
                  }
                  className="h-8 rounded-lg bg-rose-600 px-3 text-xs font-semibold text-white hover:bg-rose-700"
                >
                  <Trash2 className="mr-1 size-3.5" /> Delete
                </Button>
              </>
            ) : (
              <>
                <Button
                  type="button"
                  onClick={() => handleRestore(selectedFileIds, selectedFolderIds)}
                  className="h-8 rounded-lg bg-[#16A34A] px-3 text-xs font-semibold text-white"
                >
                  <RotateCcw className="mr-1 size-3.5" /> Restore
                </Button>
                <Button
                  type="button"
                  onClick={() =>
                    setDeleteConfirm({
                      permanent: true,
                      fileIds: selectedFileIds,
                      folderIds: selectedFolderIds,
                      label: `${totalSelected} selected item(s)`,
                    })
                  }
                  className="h-8 rounded-lg bg-rose-600 px-3 text-xs font-semibold text-white"
                >
                  <Trash2 className="mr-1 size-3.5" /> Delete Forever
                </Button>
              </>
            )}
          </div>
        </div>
      ) : null}

      {/* Content Area */}
      {error ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center">
          <AlertTriangle className="mx-auto size-10 text-rose-500" />
          <p className="mt-3 text-sm font-semibold text-slate-800">{error}</p>
          <Button type="button" onClick={fetchItems} className="mt-4 rounded-xl bg-[#16A34A] text-white">
            Retry
          </Button>
        </div>
      ) : loading ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-14 text-center text-sm text-slate-500">
          <RefreshCw className="mx-auto mb-2 size-5 animate-spin text-[#16A34A]" />
          Loading storage...
        </div>
      ) : folders.length === 0 && files.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-14 text-center">
          <HardDrive className="mx-auto size-10 text-emerald-500" />
          <h2 className="mt-3 text-base font-bold text-slate-900">
            {isTrash ? 'Recently Deleted is empty' : 'No files or folders yet'}
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            {isTrash
              ? 'Deleted files and folders will appear here until permanently removed.'
              : 'Upload files or create a folder to organize your private 1 GB storage.'}
          </p>
        </div>
      ) : viewMode === 'grid' ? (
        <div className="space-y-5">
          {folders.length > 0 ? (
            <div>
              <div className="mb-2 flex items-center justify-between">
                <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500">Folders ({folders.length})</h2>
                <label className="flex items-center gap-1.5 text-xs text-slate-500">
                  <AdminSelectCheckbox checked={allSelected} onChange={toggleSelectAll} label="Select all" />
                  Select All
                </label>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {folders.map((folder) => {
                  const FolderIcon = FOLDER_VISUAL.Icon;
                  const checked = selectedFolderIds.includes(folder.id);
                  return (
                    <div
                      key={folder.id}
                      className={`group rounded-2xl border bg-white p-4 shadow-sm transition hover:border-emerald-300 ${
                        checked ? 'border-[#16A34A] bg-emerald-50/30' : 'border-slate-200'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => !isTrash && setFolderId(folder.id)}
                          className="flex items-center gap-3 text-left"
                        >
                          <div className={`flex size-10 items-center justify-center rounded-xl border ${FOLDER_VISUAL.colorClass}`}>
                            <FolderIcon className="size-5 fill-amber-400/30" />
                          </div>
                          <div>
                            <div className="line-clamp-1 font-semibold text-slate-900">{folder.name}</div>
                            <div className="text-xs text-slate-500">
                              {folder.fileCount} files · {folder.subfolderCount} folders
                            </div>
                          </div>
                        </button>
                        <AdminSelectCheckbox
                          checked={checked}
                          onChange={(c) =>
                            setSelectedFolderIds((prev) => (c ? [...prev, folder.id] : prev.filter((x) => x !== folder.id)))
                          }
                          label={`Select ${folder.name}`}
                        />
                      </div>
                      <div className="mt-3 flex items-center justify-end gap-1 border-t border-slate-100 pt-2">
                        {!isTrash ? (
                          <>
                            <button type="button" onClick={() => { setRenameTarget({ type: 'folder', item: folder }); setRenameValue(folder.name); }} className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100" title="Rename"><Pencil className="size-3.5" /></button>
                            <button type="button" onClick={() => openMoveDialog([], [folder.id])} className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100" title="Move"><FolderInput className="size-3.5" /></button>
                            <button type="button" onClick={() => openShareDialog([], [folder.id], folder.name)} className="rounded-lg p-1.5 text-[#16A34A] hover:bg-emerald-50" title="Share"><Share2 className="size-3.5" /></button>
                            <button type="button" onClick={() => setDeleteConfirm({ permanent: false, fileIds: [], folderIds: [folder.id], label: folder.name })} className="rounded-lg p-1.5 text-rose-600 hover:bg-rose-50" title="Delete"><Trash2 className="size-3.5" /></button>
                          </>
                        ) : (
                          <>
                            <button type="button" onClick={() => handleRestore([], [folder.id])} className="rounded-lg px-2 py-1 text-xs font-semibold text-[#16A34A] hover:bg-emerald-50">Restore</button>
                            <button type="button" onClick={() => setDeleteConfirm({ permanent: true, fileIds: [], folderIds: [folder.id], label: folder.name })} className="rounded-lg px-2 py-1 text-xs font-semibold text-rose-600 hover:bg-rose-50">Delete Forever</button>
                          </>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : null}

          {files.length > 0 ? (
            <div>
              <div className="mb-2 flex items-center justify-between">
                <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500">Files ({files.length})</h2>
                {folders.length === 0 ? (
                  <label className="flex items-center gap-1.5 text-xs text-slate-500">
                    <AdminSelectCheckbox checked={allSelected} onChange={toggleSelectAll} label="Select all" />
                    Select All
                  </label>
                ) : null}
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {files.map((file) => {
                  const vis = getFileVisual(file.fileCategory, file.extension);
                  const FileIcon = vis.Icon;
                  const checked = selectedFileIds.includes(file.id);
                  return (
                    <div
                      key={file.id}
                      className={`rounded-2xl border bg-white p-4 shadow-sm transition hover:border-emerald-300 ${
                        checked ? 'border-[#16A34A] bg-emerald-50/30' : 'border-slate-200'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-3 min-w-0">
                          <div className={`flex size-10 shrink-0 items-center justify-center rounded-xl border ${vis.colorClass}`}>
                            <FileIcon className="size-5" />
                          </div>
                          <div className="min-w-0">
                            <div className="truncate font-semibold text-slate-900" title={file.originalName}>
                              {file.originalName}
                            </div>
                            <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
                              <span className={`rounded border px-1.5 py-0.2 text-[10px] font-bold uppercase ${vis.badgeClass}`}>
                                {file.extension}
                              </span>
                              <span>{formatBytes(file.sizeBytes)}</span>
                              {file.isPasswordProtected ? <Lock className="size-3 text-amber-600" title="Password protected" /> : null}
                              {file.isShared ? <Share2 className="size-3 text-[#16A34A]" title="Shared with employees" /> : null}
                            </div>
                          </div>
                        </div>
                        <AdminSelectCheckbox
                          checked={checked}
                          onChange={(c) =>
                            setSelectedFileIds((prev) => (c ? [...prev, file.id] : prev.filter((x) => x !== file.id)))
                          }
                          label={`Select ${file.originalName}`}
                        />
                      </div>

                      <div className="mt-3 flex flex-wrap items-center justify-end gap-1 border-t border-slate-100 pt-2">
                        {!isTrash ? (
                          <>
                            <button type="button" onClick={() => handleFileAccess(file, 'preview')} className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100" title="Preview"><Eye className="size-3.5" /></button>
                            <button type="button" onClick={() => handleFileAccess(file, 'download')} className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100" title="Download"><Download className="size-3.5" /></button>
                            <button type="button" onClick={() => openShareDialog([file.id], [], file.originalName)} className="rounded-lg p-1.5 text-[#16A34A] hover:bg-emerald-50" title="Share"><Share2 className="size-3.5" /></button>
                            <button type="button" onClick={() => openManageAccess(file.id)} className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100" title="Manage Access"><Settings2 className="size-3.5" /></button>
                            <button type="button" onClick={() => { setPwTarget(file); setPwValue(''); setPwConfirm(''); }} className="rounded-lg p-1.5 text-amber-600 hover:bg-amber-50" title="Password Protection"><KeyRound className="size-3.5" /></button>
                            <button type="button" onClick={() => { setRenameTarget({ type: 'file', item: file }); setRenameValue(file.originalName); }} className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100" title="Rename"><Pencil className="size-3.5" /></button>
                            <button type="button" onClick={() => openMoveDialog([file.id], [])} className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100" title="Move"><FolderInput className="size-3.5" /></button>
                            <button type="button" onClick={() => openDetails(file)} className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100" title="Details"><Info className="size-3.5" /></button>
                            <button type="button" onClick={() => setDeleteConfirm({ permanent: false, fileIds: [file.id], folderIds: [], label: file.originalName })} className="rounded-lg p-1.5 text-rose-600 hover:bg-rose-50" title="Move to Recently Deleted"><Trash2 className="size-3.5" /></button>
                          </>
                        ) : (
                          <>
                            <button type="button" onClick={() => handleRestore([file.id], [])} className="rounded-lg px-2 py-1 text-xs font-semibold text-[#16A34A] hover:bg-emerald-50">Restore</button>
                            <button type="button" onClick={() => setDeleteConfirm({ permanent: true, fileIds: [file.id], folderIds: [], label: file.originalName })} className="rounded-lg px-2 py-1 text-xs font-semibold text-rose-600 hover:bg-rose-50">Delete Forever</button>
                          </>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : null}
        </div>
      ) : (
        /* List View */
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[900px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-emerald-50/60 text-xs font-bold uppercase tracking-wider text-slate-600">
                  <th className="w-11 px-4 py-3">
                    <AdminSelectCheckbox checked={allSelected} onChange={toggleSelectAll} label="Select all" />
                  </th>
                  <th className="px-4 py-3">Name</th>
                  <th className="px-4 py-3">Type</th>
                  <th className="px-4 py-3">Size</th>
                  <th className="px-4 py-3">Security / Sharing</th>
                  <th className="px-4 py-3">Updated</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {folders.map((folder) => {
                  const FolderIcon = FOLDER_VISUAL.Icon;
                  return (
                    <tr key={`f-${folder.id}`} className="hover:bg-emerald-50/30">
                      <td className="px-4 py-3">
                        <AdminSelectCheckbox
                          checked={selectedFolderIds.includes(folder.id)}
                          onChange={(c) => setSelectedFolderIds((prev) => (c ? [...prev, folder.id] : prev.filter((x) => x !== folder.id)))}
                        />
                      </td>
                      <td className="px-4 py-3">
                        <button type="button" onClick={() => !isTrash && setFolderId(folder.id)} className="flex items-center gap-2.5 font-semibold text-slate-900">
                          <span className={`flex size-8 items-center justify-center rounded-lg border ${FOLDER_VISUAL.colorClass}`}>
                            <FolderIcon className="size-4" />
                          </span>
                          {folder.name}
                        </button>
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-500">Folder</td>
                      <td className="px-4 py-3 text-xs text-slate-500">—</td>
                      <td className="px-4 py-3 text-xs text-slate-500">{folder.sharedCount > 0 ? `${folder.sharedCount} share(s)` : 'Private'}</td>
                      <td className="px-4 py-3 text-xs text-slate-500">{formatDateTime(folder.updatedAt)}</td>
                      <td className="px-4 py-3 text-right">
                        {!isTrash ? (
                          <div className="inline-flex gap-1">
                            <button type="button" onClick={() => openShareDialog([], [folder.id], folder.name)} className="rounded p-1.5 text-[#16A34A] hover:bg-emerald-50"><Share2 className="size-4" /></button>
                            <button type="button" onClick={() => setDeleteConfirm({ permanent: false, fileIds: [], folderIds: [folder.id], label: folder.name })} className="rounded p-1.5 text-rose-600 hover:bg-rose-50"><Trash2 className="size-4" /></button>
                          </div>
                        ) : (
                          <div className="inline-flex gap-2">
                            <button type="button" onClick={() => handleRestore([], [folder.id])} className="text-xs font-semibold text-[#16A34A]">Restore</button>
                            <button type="button" onClick={() => setDeleteConfirm({ permanent: true, fileIds: [], folderIds: [folder.id], label: folder.name })} className="text-xs font-semibold text-rose-600">Delete Forever</button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
                {files.map((file) => {
                  const vis = getFileVisual(file.fileCategory, file.extension);
                  const FileIcon = vis.Icon;
                  return (
                    <tr key={`file-${file.id}`} className="hover:bg-emerald-50/30">
                      <td className="px-4 py-3">
                        <AdminSelectCheckbox
                          checked={selectedFileIds.includes(file.id)}
                          onChange={(c) => setSelectedFileIds((prev) => (c ? [...prev, file.id] : prev.filter((x) => x !== file.id)))}
                        />
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2.5 font-semibold text-slate-900">
                          <span className={`flex size-8 items-center justify-center rounded-lg border ${vis.colorClass}`}>
                            <FileIcon className="size-4" />
                          </span>
                          <span>{file.originalName}</span>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <span className={`rounded border px-1.5 py-0.5 text-[10px] font-bold uppercase ${vis.badgeClass}`}>{file.extension}</span>
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600">{formatBytes(file.sizeBytes)}</td>
                      <td className="px-4 py-3 text-xs">
                        <div className="flex items-center gap-2">
                          {file.isPasswordProtected ? <span className="inline-flex items-center gap-1 rounded bg-amber-50 px-2 py-0.5 text-amber-700"><Lock className="size-3" />Protected</span> : null}
                          {file.isShared ? <span className="inline-flex items-center gap-1 rounded bg-emerald-50 px-2 py-0.5 text-[#15803D]"><Share2 className="size-3" />{file.sharedCount}</span> : null}
                          {!file.isPasswordProtected && !file.isShared ? <span className="text-slate-400">Private</span> : null}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-500">{formatDateTime(file.updatedAt)}</td>
                      <td className="px-4 py-3 text-right">
                        {!isTrash ? (
                          <div className="inline-flex gap-1">
                            <button type="button" onClick={() => handleFileAccess(file, 'preview')} className="rounded p-1.5 text-slate-600 hover:bg-slate-100"><Eye className="size-4" /></button>
                            <button type="button" onClick={() => handleFileAccess(file, 'download')} className="rounded p-1.5 text-slate-600 hover:bg-slate-100"><Download className="size-4" /></button>
                            <button type="button" onClick={() => openShareDialog([file.id], [], file.originalName)} className="rounded p-1.5 text-[#16A34A] hover:bg-emerald-50"><Share2 className="size-4" /></button>
                            <button type="button" onClick={() => openManageAccess(file.id)} className="rounded p-1.5 text-slate-600 hover:bg-slate-100" title="Manage Access"><Settings2 className="size-4" /></button>
                            <button type="button" onClick={() => { setPwTarget(file); setPwValue(''); setPwConfirm(''); }} className="rounded p-1.5 text-amber-600 hover:bg-amber-50"><KeyRound className="size-4" /></button>
                            <button type="button" onClick={() => setDeleteConfirm({ permanent: false, fileIds: [file.id], folderIds: [], label: file.originalName })} className="rounded p-1.5 text-rose-600 hover:bg-rose-50"><Trash2 className="size-4" /></button>
                          </div>
                        ) : (
                          <div className="inline-flex gap-2">
                            <button type="button" onClick={() => handleRestore([file.id], [])} className="text-xs font-semibold text-[#16A34A]">Restore</button>
                            <button type="button" onClick={() => setDeleteConfirm({ permanent: true, fileIds: [file.id], folderIds: [], label: file.originalName })} className="text-xs font-semibold text-rose-600">Delete Forever</button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Upload Modal (Drag & Drop + Multi-File + Optional Password Protection) */}
      <Dialog open={uploadOpen} onOpenChange={(o) => !o && !uploading && setUploadOpen(false)}>
        <DialogContent className="max-w-lg rounded-2xl bg-white p-6">
          <DialogTitle className="text-lg font-bold text-slate-900">Upload Files</DialogTitle>
          <DialogDescription className="text-sm text-slate-500">
            Available storage: {formatBytes(overview?.availableBytes ?? TOTAL_QUOTA_BYTES)} of 1 GB.
          </DialogDescription>

          <div
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              const dropped = Array.from(e.dataTransfer.files || []);
              if (dropped.length) setQueuedFiles((prev) => [...prev, ...dropped]);
            }}
            className="mt-4 flex flex-col items-center justify-center rounded-2xl border-2 border-dashed border-emerald-200 bg-emerald-50/40 p-6 text-center"
          >
            <Upload className="size-8 text-[#16A34A]" />
            <p className="mt-2 text-sm font-semibold text-slate-800">Drag & drop files here</p>
            <p className="mt-0.5 text-xs text-slate-500">PDF, Word, Excel, CSV, PPT, Images, ZIP/RAR/7Z, TXT</p>
            <label className="mt-3 cursor-pointer rounded-xl bg-[#16A34A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#15803D]">
              Browse Files
              <input
                type="file"
                multiple
                className="hidden"
                onChange={(e) => {
                  const chosen = Array.from(e.target.files || []);
                  if (chosen.length) setQueuedFiles((prev) => [...prev, ...chosen]);
                }}
              />
            </label>
          </div>

          {queuedFiles.length > 0 ? (
            <div className="mt-3 max-h-36 space-y-1.5 overflow-y-auto rounded-xl border border-slate-200 p-2.5 text-xs">
              {queuedFiles.map((f, idx) => (
                <div key={`${f.name}-${idx}`} className="flex items-center justify-between gap-2">
                  <span className="truncate font-medium text-slate-800">{f.name}</span>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="text-slate-500">{formatBytes(f.size)}</span>
                    <button
                      type="button"
                      disabled={uploading}
                      onClick={() => setQueuedFiles((prev) => prev.filter((_, i) => i !== idx))}
                      className="text-rose-500"
                    >
                      <X className="size-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          ) : null}

          <div className="mt-4 rounded-xl border border-slate-200 p-3">
            <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold text-slate-800">
              <input
                type="checkbox"
                checked={uploadProtect}
                onChange={(e) => setUploadProtect(e.target.checked)}
                className="size-4 rounded accent-[#16A34A]"
              />
              <Lock className="size-3.5 text-amber-600" />
              Password Protect This File
            </label>
            {uploadProtect ? (
              <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
                <Input type="password" value={uploadPassword} onChange={(e) => setUploadPassword(e.target.value)} placeholder="Password (min 4 chars)" className="h-9 rounded-xl" />
                <Input type="password" value={uploadConfirm} onChange={(e) => setUploadConfirm(e.target.value)} placeholder="Confirm password" className="h-9 rounded-xl" />
              </div>
            ) : null}
          </div>

          {uploading ? (
            <div className="mt-3">
              <div className="mb-1 flex justify-between text-xs font-semibold text-slate-600">
                <span>Uploading...</span>
                <span>{uploadProgress}%</span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200">
                <div className="h-full bg-[#16A34A] transition-all" style={{ width: `${uploadProgress}%` }} />
              </div>
            </div>
          ) : null}

          <div className="mt-5 flex justify-end gap-2">
            {uploading ? (
              <Button type="button" variant="outline" onClick={() => abortRef.current?.abort()} className="rounded-xl border-rose-200 text-rose-600">
                Cancel Upload
              </Button>
            ) : (
              <Button type="button" variant="outline" onClick={() => setUploadOpen(false)} className="rounded-xl">
                Cancel
              </Button>
            )}
            <Button
              type="button"
              disabled={uploading || queuedFiles.length === 0}
              onClick={handleUploadSubmit}
              className="rounded-xl bg-[#16A34A] text-white hover:bg-[#15803D]"
            >
              {uploading ? 'Uploading...' : `Upload (${queuedFiles.length})`}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* New Folder Dialog */}
      <Dialog open={newFolderOpen} onOpenChange={(o) => !o && setNewFolderOpen(false)}>
        <DialogContent className="max-w-sm rounded-2xl bg-white p-6">
          <DialogTitle className="text-base font-bold text-slate-900">New Folder</DialogTitle>
          <div className="mt-3">
            <Label className="mb-1 block text-xs font-semibold text-slate-600">Folder Name</Label>
            <Input value={newFolderName} onChange={(e) => setNewFolderName(e.target.value)} placeholder="e.g. Client Contracts" className="h-10 rounded-xl" />
          </div>
          <div className="mt-4 flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setNewFolderOpen(false)} className="rounded-xl">Cancel</Button>
            <Button type="button" disabled={busyAction || !newFolderName.trim()} onClick={handleCreateFolder} className="rounded-xl bg-[#16A34A] text-white">Create</Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Rename Dialog */}
      <Dialog open={Boolean(renameTarget)} onOpenChange={(o) => !o && setRenameTarget(null)}>
        <DialogContent className="max-w-sm rounded-2xl bg-white p-6">
          <DialogTitle className="text-base font-bold text-slate-900">Rename {renameTarget?.type === 'folder' ? 'Folder' : 'File'}</DialogTitle>
          <div className="mt-3">
            <Input value={renameValue} onChange={(e) => setRenameValue(e.target.value)} className="h-10 rounded-xl" />
          </div>
          <div className="mt-4 flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setRenameTarget(null)} className="rounded-xl">Cancel</Button>
            <Button type="button" disabled={busyAction || !renameValue.trim()} onClick={handleRenameSubmit} className="rounded-xl bg-[#16A34A] text-white">Save</Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Move Dialog */}
      <Dialog open={moveOpen} onOpenChange={(o) => !o && setMoveOpen(false)}>
        <DialogContent className="max-w-sm rounded-2xl bg-white p-6">
          <DialogTitle className="text-base font-bold text-slate-900">Move Items</DialogTitle>
          <div className="mt-3">
            <Label className="mb-1 block text-xs font-semibold text-slate-600">Destination Folder</Label>
            <select
              value={moveTargetFolderId}
              onChange={(e) => setMoveTargetFolderId(e.target.value)}
              className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm"
            >
              <option value="">Root (My Files)</option>
              {allFoldersForMove
                .filter((f) => !movePayload.folderIds.includes(f.id))
                .map((f) => (
                  <option key={f.id} value={f.id}>{f.name}</option>
                ))}
            </select>
          </div>
          <div className="mt-4 flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setMoveOpen(false)} className="rounded-xl">Cancel</Button>
            <Button type="button" disabled={busyAction} onClick={handleMoveSubmit} className="rounded-xl bg-[#16A34A] text-white">Move Here</Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Password Protection Settings Dialog */}
      <Dialog open={Boolean(pwTarget)} onOpenChange={(o) => !o && setPwTarget(null)}>
        <DialogContent className="max-w-md rounded-2xl bg-white p-6">
          <DialogTitle className="text-base font-bold text-slate-900">
            {pwTarget?.isPasswordProtected ? 'Update or Remove File Password' : 'Password Protect File'}
          </DialogTitle>
          <DialogDescription className="text-xs text-slate-500">
            {pwTarget?.originalName}
          </DialogDescription>
          <div className="mt-3 space-y-2.5">
            <Input type="password" value={pwValue} onChange={(e) => setPwValue(e.target.value)} placeholder="New password (min 4 characters)" className="h-10 rounded-xl" />
            <Input type="password" value={pwConfirm} onChange={(e) => setPwConfirm(e.target.value)} placeholder="Confirm password" className="h-10 rounded-xl" />
          </div>
          <div className="mt-4 flex flex-wrap justify-between gap-2">
            {pwTarget?.isPasswordProtected ? (
              <Button type="button" variant="outline" disabled={busyAction} onClick={handleRemovePassword} className="rounded-xl border-rose-200 text-rose-600">
                <LockOpen className="mr-1 size-3.5" /> Remove Protection
              </Button>
            ) : <span />}
            <div className="flex gap-2">
              <Button type="button" variant="outline" onClick={() => setPwTarget(null)} className="rounded-xl">Cancel</Button>
              <Button type="button" disabled={busyAction} onClick={handleSavePassword} className="rounded-xl bg-[#16A34A] text-white">Save Password</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Unlock Password-Protected File Dialog */}
      <Dialog open={Boolean(unlockTarget)} onOpenChange={(o) => !o && setUnlockTarget(null)}>
        <DialogContent className="max-w-sm rounded-2xl bg-white p-6">
          <DialogTitle className="flex items-center gap-2 text-base font-bold text-slate-900">
            <Lock className="size-4 text-amber-600" />
            Protected File
          </DialogTitle>
          <DialogDescription className="text-xs text-slate-500">
            Enter the password to {unlockTarget?.mode} <b>{unlockTarget?.file?.originalName}</b>.
          </DialogDescription>
          <div className="mt-3">
            <Input type="password" value={unlockPassword} onChange={(e) => setUnlockPassword(e.target.value)} placeholder="Enter file password" className="h-10 rounded-xl" />
          </div>
          <div className="mt-4 flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setUnlockTarget(null)} className="rounded-xl">Cancel</Button>
            <Button type="button" disabled={unlocking || !unlockPassword} onClick={handleUnlockSubmit} className="rounded-xl bg-[#16A34A] text-white">
              {unlocking ? 'Verifying...' : 'Unlock'}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Preview Dialog */}
      <Dialog
        open={Boolean(previewState)}
        onOpenChange={(o) => {
          if (!o) {
            if (previewState?.url) URL.revokeObjectURL(previewState.url);
            setPreviewState(null);
          }
        }}
      >
        <DialogContent className="max-h-[90vh] max-w-4xl overflow-hidden rounded-2xl bg-white p-5">
          <div className="flex items-center justify-between gap-3">
            <DialogTitle className="truncate text-base font-bold text-slate-900">{previewState?.file?.originalName}</DialogTitle>
            <Button type="button" variant="outline" onClick={() => handleFileAccess(previewState.file, 'download')} className="h-8 rounded-lg text-xs">
              <Download className="mr-1 size-3.5" /> Download
            </Button>
          </div>
          <div className="mt-3 max-h-[72vh] overflow-auto rounded-xl border border-slate-200 bg-slate-50 p-2">
            {previewState?.kind === 'image' ? (
              <img src={previewState.url} alt={previewState.file.originalName} className="mx-auto max-h-[68vh] object-contain" />
            ) : previewState?.kind === 'pdf' ? (
              <iframe src={previewState.url} title={previewState.file.originalName} className="h-[68vh] w-full rounded-lg border-0" />
            ) : previewState?.kind === 'text' ? (
              <pre className="whitespace-pre-wrap break-words p-3 font-mono text-xs text-slate-800">{previewState.textContent}</pre>
            ) : (
              <div className="p-10 text-center text-sm text-slate-500">
                In-browser preview is not available for this file type. Use the Download button above.
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>

      {/* Share Dialog */}
      <Dialog open={shareOpen} onOpenChange={(o) => !o && !sharing && setShareOpen(false)}>
        <DialogContent className="max-h-[90vh] max-w-lg overflow-y-auto rounded-2xl bg-white p-6">
          <DialogTitle className="flex items-center gap-2 text-base font-bold text-slate-900">
            <Share2 className="size-4" /> Share
          </DialogTitle>
          <DialogDescription className="text-xs text-slate-500">
            Sharing: <b>{shareTargets.label}</b>
          </DialogDescription>

          <div className="mt-3 space-y-4">
            {/* People Section */}
            <div>
              <Label className="mb-1.5 block text-[10px] font-semibold uppercase tracking-wider text-slate-400">People</Label>
              <Input
                value={empSearch}
                onChange={(e) => setEmpSearch(e.target.value)}
                placeholder="Search employees by name, ID, email, or department..."
                className="h-9 rounded-xl"
              />
              <div className="mt-2 max-h-36 space-y-1 overflow-y-auto rounded-xl border border-slate-200 p-2">
                {filteredEmployees.map((emp) => {
                  const checked = selectedEmpIds.includes(emp.id);
                  const fullName = `${emp.firstName || ''} ${emp.lastName || ''}`.trim() || emp.email;
                  return (
                    <label key={emp.id} className="flex cursor-pointer items-center justify-between rounded-lg px-2 py-1.5 text-xs hover:bg-slate-50">
                      <div>
                        <span className="font-semibold text-slate-800">{fullName}</span>{' '}
                        <span className="text-slate-500">({emp.employeeCode || `#${emp.id}`})</span>
                        {emp.department?.name ? <span className="ml-1 text-slate-400">· {emp.department.name}</span> : null}
                      </div>
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={(e) =>
                          setSelectedEmpIds((prev) => (e.target.checked ? [...prev, emp.id] : prev.filter((x) => x !== emp.id)))
                        }
                        className="size-4 rounded accent-slate-900"
                      />
                    </label>
                  );
                })}
                {filteredEmployees.length === 0 ? <p className="text-center text-xs text-slate-400">No employees found.</p> : null}
              </div>
            </div>

            {teams.length > 0 ? (
              <div>
                <Label className="mb-1.5 block text-[10px] font-semibold uppercase tracking-wider text-slate-400">Teams</Label>
                <div className="flex flex-wrap gap-2">
                  {teams.map((t) => {
                    const active = selectedTeamIds.includes(t.id);
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() =>
                          setSelectedTeamIds((prev) => (active ? prev.filter((x) => x !== t.id) : [...prev, t.id]))
                        }
                        className={`rounded-lg border px-2.5 py-1 text-xs font-semibold transition-colors ${
                          active ? 'border-slate-900 bg-slate-900 text-white' : 'border-slate-200 text-slate-600 hover:border-slate-300'
                        }`}
                      >
                        {t.name}
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : null}

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <Label className="mb-1 block text-xs font-semibold text-slate-600">Permission</Label>
                <select
                  value={sharePermission}
                  onChange={(e) => setSharePermission(e.target.value)}
                  className="h-9 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs"
                >
                  <option value="DOWNLOAD">Viewer + Download</option>
                  <option value="PREVIEW">Viewer (Preview Only)</option>
                  <option value="VIEW">View Metadata Only</option>
                </select>
              </div>
              <div>
                <Label className="mb-1 block text-xs font-semibold text-slate-600">Expiry Date (Optional)</Label>
                <Input type="date" value={shareExpiresAt} onChange={(e) => setShareExpiresAt(e.target.value)} className="h-9 rounded-xl text-xs" />
              </div>
            </div>

            <label className="flex cursor-pointer items-center gap-2 text-xs text-slate-700">
              <input
                type="checkbox"
                checked={shareSendEmail}
                onChange={(e) => setShareSendEmail(e.target.checked)}
                className="size-4 rounded accent-slate-900"
              />
              Notify employees via Email &amp; Employee App push notification
            </label>

            {/* General Access Section (file-only, single file) */}
            {shareTargets.fileIds.length === 1 && shareTargets.folderIds.length === 0 ? (
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                <Label className="mb-2 block text-[10px] font-semibold uppercase tracking-wider text-slate-400">General Access</Label>
                <div className="flex items-center gap-2">
                  <div className={`flex size-8 shrink-0 items-center justify-center rounded-lg ${generalAccess === 'anyone' ? 'bg-slate-900 text-white' : 'bg-slate-200 text-slate-500'}`}>
                    {generalAccess === 'anyone' ? <Globe className="size-4" /> : <Lock className="size-4" />}
                  </div>
                  <select
                    value={generalAccess}
                    onChange={(e) => {
                      const v = e.target.value;
                      setGeneralAccess(v);
                      if (v === 'restricted' && linkData) handleRevokeLink();
                    }}
                    className="h-9 flex-1 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold"
                  >
                    <option value="restricted">Restricted</option>
                    <option value="anyone">Anyone with the link</option>
                  </select>
                </div>

                {generalAccess === 'anyone' ? (
                  <div className="mt-3 space-y-2.5">
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      <div>
                        <Label className="mb-0.5 block text-xs text-slate-500">Link Permission</Label>
                        <select
                          value={linkPermission}
                          onChange={(e) => {
                            setLinkPermission(e.target.value);
                            if (linkData?.id) handleUpdateLink('permission', e.target.value);
                          }}
                          className="h-8 w-full rounded-lg border border-slate-200 bg-white px-2 text-xs"
                        >
                          <option value="DOWNLOAD">Viewer + Download</option>
                          <option value="PREVIEW">Viewer (No Download)</option>
                          <option value="VIEW">View Info Only</option>
                        </select>
                      </div>
                      <div>
                        <Label className="mb-0.5 block text-xs text-slate-500">Link Expiry</Label>
                        <Input
                          type="date"
                          value={linkExpiresAt}
                          onChange={(e) => {
                            setLinkExpiresAt(e.target.value);
                            if (linkData?.id) handleUpdateLink('expiresAt', e.target.value ? new Date(e.target.value).toISOString() : null);
                          }}
                          className="h-8 rounded-lg text-xs"
                        />
                      </div>
                    </div>

                    {linkData ? (
                      <div className="space-y-2">
                        <div className="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5">
                          <Link2 className="size-3.5 shrink-0 text-slate-400" />
                          <span className="flex-1 truncate text-xs text-slate-600">{linkData.shareUrl || `${window.location.origin}/shared/file/${linkData.token}`}</span>
                        </div>
                        <div className="flex gap-1.5">
                          <Button type="button" onClick={handleCopyLink} className="h-7 flex-1 rounded-lg bg-slate-900 text-xs text-white hover:bg-slate-800">
                            {linkCopied ? <><ClipboardCopy className="mr-1 size-3" /> Copied</> : <><Copy className="mr-1 size-3" /> Copy Link</>}
                          </Button>
                          <Button type="button" variant="outline" onClick={handleRegenerateLink} disabled={linkLoading} className="h-7 rounded-lg text-xs">
                            <RefreshCw className={`mr-1 size-3 ${linkLoading ? 'animate-spin' : ''}`} /> Regenerate
                          </Button>
                        </div>
                      </div>
                    ) : (
                      <Button
                        type="button"
                        onClick={handleCreateLink}
                        disabled={linkLoading}
                        className="h-8 w-full rounded-lg bg-slate-900 text-xs text-white hover:bg-slate-800"
                      >
                        {linkLoading ? 'Creating...' : 'Generate Share Link'}
                      </Button>
                    )}
                  </div>
                ) : (
                  <p className="mt-1.5 text-xs text-slate-500">Only explicitly selected employees and teams can access this file.</p>
                )}
              </div>
            ) : null}
          </div>

          <div className="mt-5 flex justify-end gap-2">
            <Button type="button" variant="outline" disabled={sharing} onClick={() => setShareOpen(false)} className="rounded-xl">Cancel</Button>
            <Button type="button" disabled={sharing} onClick={handleShareSubmit} className="rounded-xl bg-slate-900 text-white hover:bg-slate-800">
              {sharing ? 'Sharing...' : 'Done'}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Manage Access Dialog */}
      <Dialog open={manageAccessOpen} onOpenChange={(o) => !o && setManageAccessOpen(false)}>
        <DialogContent className="max-h-[88vh] max-w-lg overflow-y-auto rounded-2xl bg-white p-6">
          <DialogTitle className="flex items-center gap-2 text-base font-bold text-slate-900">
            <Settings2 className="size-4" /> Manage Access
          </DialogTitle>
          {manageAccessLoading ? (
            <div className="py-10 text-center text-sm text-slate-500">Loading access details...</div>
          ) : manageAccessData ? (
            <div className="mt-3 space-y-4 text-xs">
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                <div className="font-semibold text-slate-900">{manageAccessData.file?.originalName}</div>
                <div className="text-slate-500">{manageAccessData.file?.fileCategory} · {formatBytes(manageAccessData.file?.sizeBytes || 0)}</div>
              </div>

              {/* General Access */}
              <div>
                <Label className="mb-1.5 block text-[10px] font-semibold uppercase tracking-wider text-slate-400">General Access (Link Sharing)</Label>
                {manageAccessData.generalAccess ? (
                  <div className="rounded-xl border border-slate-200 p-3 space-y-2">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <Globe className="size-4 text-slate-600" />
                        <span className="font-semibold text-slate-800">Anyone with the link</span>
                      </div>
                      <span className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${
                        manageAccessData.generalAccess.accessStatus === 'ACTIVE' ? 'border-emerald-200 bg-emerald-50 text-emerald-700' :
                        manageAccessData.generalAccess.accessStatus === 'EXPIRED' ? 'border-amber-200 bg-amber-50 text-amber-700' :
                        'border-rose-200 bg-rose-50 text-rose-700'
                      }`}>{manageAccessData.generalAccess.accessStatus}</span>
                    </div>
                    <div className="grid grid-cols-2 gap-2 text-slate-600">
                      <div><b>Permission:</b> {manageAccessData.generalAccess.permission}</div>
                      <div><b>Views:</b> {manageAccessData.generalAccess.accessCount || 0}</div>
                      <div><b>Created:</b> {formatDateTime(manageAccessData.generalAccess.createdAt)}</div>
                      <div><b>By:</b> {manageAccessData.generalAccess.createdByName || 'Admin'}</div>
                      {manageAccessData.generalAccess.expiresAt ? <div className="col-span-2"><b>Expires:</b> {formatDateTime(manageAccessData.generalAccess.expiresAt)}</div> : null}
                      {manageAccessData.generalAccess.lastAccessedAt ? <div className="col-span-2"><b>Last Accessed:</b> {formatDateTime(manageAccessData.generalAccess.lastAccessedAt)}</div> : null}
                    </div>
                    {manageAccessData.generalAccess.accessStatus === 'ACTIVE' ? (
                      <div className="flex gap-1.5 pt-1">
                        <Button type="button" variant="outline" onClick={async () => { await revokeShareLink(manageAccessData.generalAccess.id); openManageAccess(manageAccessFileId); }} className="h-7 rounded-lg border-rose-200 text-xs text-rose-700 hover:bg-rose-50">
                          <ShieldOff className="mr-1 size-3" /> Revoke Link
                        </Button>
                        <Button type="button" variant="outline" onClick={async () => { await regenerateShareLink(manageAccessData.generalAccess.id); openManageAccess(manageAccessFileId); }} className="h-7 rounded-lg text-xs">
                          <RefreshCw className="mr-1 size-3" /> Regenerate
                        </Button>
                      </div>
                    ) : null}
                  </div>
                ) : (
                  <div className="rounded-xl border border-dashed border-slate-200 p-3 text-center text-slate-500">
                    <Lock className="mx-auto mb-1 size-5 text-slate-300" />
                    Restricted — no public link active
                  </div>
                )}
              </div>

              {/* Employee Access */}
              <div>
                <Label className="mb-1.5 block text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  People with Access ({manageAccessData.employeeShares?.length || 0})
                </Label>
                {manageAccessData.employeeShares?.length > 0 ? (
                  <div className="max-h-48 space-y-1 overflow-y-auto rounded-xl border border-slate-200 p-2">
                    {manageAccessData.employeeShares.map((s) => (
                      <div key={s.id} className="flex items-center justify-between rounded-lg px-2 py-1.5 hover:bg-slate-50">
                        <div>
                          <span className="font-semibold text-slate-800">{s.employeeName}</span>
                          {s.employeeCode ? <span className="ml-1 text-slate-500">({s.employeeCode})</span> : null}
                          <div className="text-slate-500">{s.permission} · {s.accessStatus}</div>
                        </div>
                        {s.accessStatus === 'ACTIVE' ? (
                          <button type="button" onClick={() => handleRevokeEmployeeAccess(s.id)} className="rounded-lg p-1.5 text-rose-600 hover:bg-rose-50" title="Revoke">
                            <X className="size-3.5" />
                          </button>
                        ) : (
                          <span className="text-[10px] text-slate-400">{s.accessStatus}</span>
                        )}
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-center text-slate-500">No employees have been given direct access.</p>
                )}
              </div>
            </div>
          ) : null}
        </DialogContent>
      </Dialog>

      {/* Details & Audit Log Dialog */}
      <Dialog open={Boolean(detailsFile)} onOpenChange={(o) => !o && setDetailsFile(null)}>
        <DialogContent className="max-h-[85vh] max-w-lg overflow-y-auto rounded-2xl bg-white p-6">
          <DialogTitle className="text-base font-bold text-slate-900">File Details &amp; Audit History</DialogTitle>
          {detailsFile ? (
            <div className="mt-3 space-y-3 text-xs">
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-1">
                <div><b>Name:</b> {detailsFile.originalName}</div>
                <div><b>Size:</b> {formatBytes(detailsFile.sizeBytes)}</div>
                <div><b>MIME:</b> {detailsFile.mimeType}</div>
                <div><b>Uploaded By:</b> {detailsFile.uploadedByName || '—'} · {formatDateTime(detailsFile.createdAt)}</div>
                <div><b>Password Protected:</b> {detailsFile.isPasswordProtected ? 'Yes (Encrypted at rest)' : 'No'}</div>
              </div>
              {detailsFile.logs?.length ? (
                <div>
                  <h4 className="mb-1 font-bold text-slate-700">Recent Activity</h4>
                  <ul className="max-h-40 space-y-1 overflow-y-auto rounded-xl border border-slate-200 p-2.5">
                    {detailsFile.logs.map((l) => (
                      <li key={l.id} className="flex justify-between gap-2 text-slate-600">
                        <span><b>{l.action}</b> by {l.actorName || 'User'}</span>
                        <span>{formatDateTime(l.createdAt)}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}
            </div>
          ) : null}
        </DialogContent>
      </Dialog>

      {/* Delete / Permanent Delete Confirmation */}
      <Dialog open={Boolean(deleteConfirm)} onOpenChange={(o) => !o && !busyAction && setDeleteConfirm(null)}>
        <DialogContent className="max-w-md rounded-2xl border border-rose-200 bg-white p-6">
          <div className="flex items-start gap-3">
            <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-rose-50 text-rose-600">
              <ShieldAlert className="size-5" />
            </div>
            <div>
              <DialogTitle className="text-base font-bold text-rose-700">
                {deleteConfirm?.permanent ? 'Permanently Delete?' : 'Move to Recently Deleted?'}
              </DialogTitle>
              <DialogDescription className="mt-1 text-sm text-slate-600">
                {deleteConfirm?.permanent
                  ? `Are you sure you want to permanently delete ${deleteConfirm?.label}? This action cannot be undone and will reclaim storage quota.`
                  : `Move ${deleteConfirm?.label} (including any nested folder contents) to Recently Deleted?`}
              </DialogDescription>
            </div>
          </div>
          <div className="mt-5 flex justify-end gap-2">
            <Button type="button" variant="outline" disabled={busyAction} onClick={() => setDeleteConfirm(null)} className="rounded-xl">Cancel</Button>
            <Button type="button" disabled={busyAction} onClick={handleDeleteConfirm} className="rounded-xl bg-rose-600 text-white hover:bg-rose-700">
              {busyAction ? 'Processing...' : deleteConfirm?.permanent ? 'Permanently Delete' : 'Move to Trash'}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
