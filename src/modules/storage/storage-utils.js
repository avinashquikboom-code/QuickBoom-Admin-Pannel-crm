import {
  File,
  FileArchive,
  FileAudio,
  FileCode2,
  FileImage,
  FileSpreadsheet,
  FileText,
  FileVideo,
  Folder,
  Presentation,
} from 'lucide-react';

export const TOTAL_QUOTA_BYTES = 1073741824; // 1 GB

export function formatBytes(bytes = 0) {
  const n = Number(bytes || 0);
  if (n <= 0) return '0 B';
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  if (n < 1024 * 1024 * 1024) return `${(n / (1024 * 1024)).toFixed(2)} MB`;
  return `${(n / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

export function formatDateTime(value) {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function getFileVisual(category, extension = '') {
  const ext = String(extension || '').toLowerCase();
  const cat = String(category || '').toUpperCase();

  if (cat === 'PDF' || ext === 'pdf') {
    return { Icon: FileText, colorClass: 'text-red-600 bg-red-50 border-red-200', badgeClass: 'bg-red-50 text-red-700 border-red-200', label: 'PDF' };
  }
  if (cat === 'WORD' || ['doc', 'docx'].includes(ext)) {
    return { Icon: FileText, colorClass: 'text-blue-600 bg-blue-50 border-blue-200', badgeClass: 'bg-blue-50 text-blue-700 border-blue-200', label: 'Word' };
  }
  if (cat === 'EXCEL' || ['xls', 'xlsx', 'csv'].includes(ext)) {
    return { Icon: FileSpreadsheet, colorClass: 'text-emerald-600 bg-emerald-50 border-emerald-200', badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200', label: 'Excel' };
  }
  if (cat === 'POWERPOINT' || ['ppt', 'pptx'].includes(ext)) {
    return { Icon: Presentation, colorClass: 'text-orange-600 bg-orange-50 border-orange-200', badgeClass: 'bg-orange-50 text-orange-700 border-orange-200', label: 'PowerPoint' };
  }
  if (cat === 'IMAGE' || ['jpg', 'jpeg', 'png', 'webp', 'gif', 'svg'].includes(ext)) {
    return { Icon: FileImage, colorClass: 'text-purple-600 bg-purple-50 border-purple-200', badgeClass: 'bg-purple-50 text-purple-700 border-purple-200', label: 'Image' };
  }
  if (cat === 'ARCHIVE' || ['zip', 'rar', '7z'].includes(ext)) {
    return { Icon: FileArchive, colorClass: 'text-amber-600 bg-amber-50 border-amber-200', badgeClass: 'bg-amber-50 text-amber-700 border-amber-200', label: 'Archive' };
  }
  if (cat === 'TEXT' || ['txt', 'rtf'].includes(ext)) {
    return { Icon: FileCode2, colorClass: 'text-slate-600 bg-slate-100 border-slate-200', badgeClass: 'bg-slate-100 text-slate-700 border-slate-200', label: 'Text' };
  }
  if (cat === 'AUDIO' || ['mp3', 'wav', 'ogg'].includes(ext)) {
    return { Icon: FileAudio, colorClass: 'text-pink-600 bg-pink-50 border-pink-200', badgeClass: 'bg-pink-50 text-pink-700 border-pink-200', label: 'Audio' };
  }
  if (cat === 'VIDEO' || ['mp4', 'webm', 'mov'].includes(ext)) {
    return { Icon: FileVideo, colorClass: 'text-indigo-600 bg-indigo-50 border-indigo-200', badgeClass: 'bg-indigo-50 text-indigo-700 border-indigo-200', label: 'Video' };
  }
  return { Icon: File, colorClass: 'text-slate-600 bg-slate-50 border-slate-200', badgeClass: 'bg-slate-50 text-slate-700 border-slate-200', label: ext.toUpperCase() || 'File' };
}

export const FOLDER_VISUAL = {
  Icon: Folder,
  colorClass: 'text-amber-500 bg-amber-50 border-amber-200',
};
