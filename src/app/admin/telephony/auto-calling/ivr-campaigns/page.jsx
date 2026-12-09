import AutoCallingCampaignsView from '@/modules/telephony/AutoCallingCampaignsView';

export default function AutoIvrCampaignsPage() {
  return (
    <AutoCallingCampaignsView
      campaignType="AUTO_IVR"
      title="Auto IVR Campaigns"
      subtitle="Automated outbound IVR voice prompts with DTMF keypad capture & DNC opt-out."
    />
  );
}
