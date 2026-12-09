import StorageWorkspace from '@/modules/storage/StorageWorkspace';

export default function StorageSharedFilesPage() {
  return (
    <StorageWorkspace
      scope="shared-files"
      title="Shared Files"
      subtitle="Files currently shared internally with employees (without duplicating storage usage)."
    />
  );
}
