import { toast } from 'react-hot-toast';

const upper = (value) => String(value || '').trim().toUpperCase();

const blobOf = (payload) => [payload?.reason, payload?.errorCode, payload?.error, payload?.message, payload?.details]
  .filter(Boolean)
  .join(' ')
  .toLowerCase();

const languageProblem = (payload, blob) => {
  const reason = upper(payload?.reason || payload?.errorCode);
  return reason.includes('LANGUAGE') || blob.includes('language mismatch') || blob.includes('language is unavailable');
};

const missingTemplate = (payload, blob) => {
  const reason = upper(payload?.reason || payload?.errorCode);
  const meta = payload?.metaErrorCode;
  return meta === 132001 || meta === '132001' || reason.includes('TEMPLATE_NOT') || reason.includes('TEMPLATE_PENDING') || reason.includes('TEMPLATE_REJECT') || reason.includes('132001') || blob.includes('132001') || blob.includes('not approved') || blob.includes('does not exist');
};

const notConfigured = (payload, blob) => {
  const reason = upper(payload?.reason || payload?.errorCode);
  return reason.includes('NOT_CONFIGURED') || reason.includes('NO_TEMPLATE') || reason.includes('EMAIL_TEMPLATE_MISSING') || blob.includes('not configured') || blob.includes('no template') || blob.includes('no email template');
};

const missingEmail = (payload, blob) => {
  const reason = upper(payload?.reason || payload?.errorCode);
  return reason.includes('CUSTOMER_EMAIL_MISSING') || reason.includes('NO_EMAIL') || blob.includes('email is missing') || blob.includes('email address is missing');
};

function notice(label, payload) {
  if (!payload) return null;
  const status = upper(payload.status) || 'UNKNOWN';
  const blob = blobOf(payload);
  const whatsapp = label === 'WhatsApp';

  if (whatsapp && languageProblem(payload, blob)) return { label, status: 'FAILED', detail: 'Selected template language is unavailable.', tone: 'failed' };
  if (whatsapp && missingTemplate(payload, blob)) return { label, status: 'FAILED', detail: 'Template not found or not approved.', tone: 'failed' };
  if (notConfigured(payload, blob) || (whatsapp && status === 'SKIPPED')) return { label, status: 'SKIPPED', detail: 'No template configured for this stage.', tone: 'skipped' };
  if (!whatsapp && missingEmail(payload, blob)) return { label, status: 'SKIPPED', detail: 'Customer email address is missing.', tone: 'skipped' };
  if (!whatsapp && status === 'SKIPPED') return { label, status: 'SKIPPED', detail: 'No template configured for this stage.', tone: 'skipped' };

  if (status === 'SENT') return { label, status, detail: whatsapp ? 'Message sent successfully.' : 'Email sent successfully.', tone: 'sent' };
  if (status === 'DELIVERED') return { label, status, detail: whatsapp ? 'Message delivered.' : 'Email delivered.', tone: 'sent' };
  if (status === 'READ') return { label, status, detail: 'Message read.', tone: 'sent' };
  if (status === 'FAILED') return { label, status, detail: whatsapp ? 'Message could not be sent. Please try again.' : 'Unable to send email. Please try again.', tone: 'failed' };
  if (status === 'PENDING') return { label, status, detail: 'Waiting to send.', tone: 'pending' };
  return { label, status: 'FAILED', detail: 'Something went wrong. Please try again.', tone: 'failed' };
}

const toneColor = {
  sent: '#16A34A',
  failed: '#DC2626',
  skipped: '#64748B',
  pending: '#D97706',
};

let visibleKey = '';

export function showStageDeliveryNotice(payload) {
  const email = notice('Email', payload?.emailNotification);
  const whatsapp = notice('WhatsApp', payload?.whatsappNotification);
  if (!email && !whatsapp) return;

  const items = [whatsapp, email].filter(Boolean);
  const isPending = items.some((item) => item.tone === 'pending');
  const hasFailure = items.some((item) => item.tone === 'failed');
  const hasSent = items.some((item) => item.tone === 'sent');
  const bothSkipped =
    email &&
    whatsapp &&
    email.status === 'SKIPPED' &&
    whatsapp.status === 'SKIPPED';

  const labelText = isPending
    ? 'Sending...'
    : hasFailure
      ? items.find((i) => i.tone === 'failed')?.detail || 'Delivery failed.'
      : hasSent
        ? 'Notification sent'
        : bothSkipped
          ? 'No channel configured'
          : 'Processed';

  const key = `${isPending ? 'pending' : hasFailure ? 'failed' : 'done'}:${labelText}`;
  if (visibleKey === key) return;
  visibleKey = key;

  toast.custom(
    (current) => (
      <div className="inline-flex items-center gap-2 rounded-full border border-[#E2E8E5] bg-white px-3.5 py-2 text-xs font-medium text-slate-800 shadow-md">
        {isPending ? (
          <span className="size-3.5 animate-spin rounded-full border-2 border-[#20C466] border-t-transparent" />
        ) : (
          <span
            className="size-2 rounded-full"
            style={{
              backgroundColor: hasFailure ? '#DC2626' : hasSent ? '#20C466' : '#64748B',
            }}
          />
        )}
        <span>{labelText}</span>
      </div>
    ),
    {
      id: 'stage-delivery-loader',
      duration: isPending ? 4000 : 2200,
    },
  );

  setTimeout(() => {
    if (visibleKey === key) visibleKey = '';
  }, isPending ? 4000 : 2200);
}
