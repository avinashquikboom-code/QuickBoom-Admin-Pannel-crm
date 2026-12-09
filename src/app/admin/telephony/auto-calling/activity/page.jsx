import CallLogsView from '@/modules/telephony/CallLogsView';

export default function AutoCallingActivityPage() {
  return <CallLogsView direction="OUTBOUND_CAMPAIGN" title="Campaign Call Activity" />;
}
