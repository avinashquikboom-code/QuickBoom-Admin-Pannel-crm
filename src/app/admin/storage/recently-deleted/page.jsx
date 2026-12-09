import StorageWorkspace from '@/modules/storage/StorageWorkspace';

export default function StorageRecentlyDeletedPage() {
  return (
    <StorageWorkspace
      scope="recently-deleted"
      title="Recently Deleted"
      subtitle="Restore deleted files and folders or permanently delete them to reclaim storage quota."
    />
  );
}
