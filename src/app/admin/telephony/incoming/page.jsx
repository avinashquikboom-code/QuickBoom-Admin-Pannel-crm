import CallLogsView from '@/modules/telephony/CallLogsView';

export default function IncomingCallsPage() {
  return <CallLogsView direction="INBOUND" title="Incoming Calls" />;
}
