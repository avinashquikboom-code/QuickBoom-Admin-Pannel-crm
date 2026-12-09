import StorageWorkspace from '@/modules/storage/StorageWorkspace';

export default function StorageMyFoldersPage() {
  return (
    <StorageWorkspace
      scope="folders"
      title="My Folders"
      subtitle="Create, rename, nest, and share folders across your private cloud storage."
    />
  );
}
