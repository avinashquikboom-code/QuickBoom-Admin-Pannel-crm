import CallLogsView from '@/modules/telephony/CallLogsView';

export default function OutgoingCallsPage() {
  return <CallLogsView direction="OUTBOUND_AGENT" title="Outgoing Calls" allowClickToCall />;
}
