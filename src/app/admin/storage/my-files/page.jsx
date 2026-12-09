import StorageWorkspace from '@/modules/storage/StorageWorkspace';

export default function StorageMyFilesPage() {
  return (
    <StorageWorkspace
      scope="my-files"
      title="My Files"
      subtitle="Upload, organize, password-protect, preview, and share files within your 1 GB private cloud storage."
    />
  );
}
