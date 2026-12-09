import AutoCallingCampaignsView from '@/modules/telephony/AutoCallingCampaignsView';

export default function AutoDialerCampaignsPage() {
  return (
    <AutoCallingCampaignsView
      campaignType="AUTO_DIALER"
      title="Auto Dialer Campaigns"
      subtitle="Agent-assisted Preview, Progressive, and Power dialing connected to available employees."
    />
  );
}
