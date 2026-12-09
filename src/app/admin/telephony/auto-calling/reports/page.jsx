import CallLogsView from '@/modules/telephony/CallLogsView';

export default function AutoCallingReportsPage() {
  return <CallLogsView direction="OUTBOUND_CAMPAIGN" title="Campaign Reports" />;
}
