import AutoCallingCampaignsView from '@/modules/telephony/AutoCallingCampaignsView';

export default function CampaignContactsPage() {
  return (
    <AutoCallingCampaignsView
      title="Campaign Contacts"
      subtitle="Select a campaign and click Manage to import Excel/CSV or add CRM Leads & Customers."
    />
  );
}
