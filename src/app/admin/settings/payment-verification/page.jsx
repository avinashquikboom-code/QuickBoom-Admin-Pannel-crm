'use client';

import * as React from 'react';
import { AlertCircle, Lock } from 'lucide-react';
import {
  faArrowsRotate,
  faCircleCheck,
  faFloppyDisk,
  faRotateLeft,
  faShieldHalved,
  faTrashCan,
  faTriangleExclamation,
  faUpload,
  faXmark,
} from '@fortawesome/free-solid-svg-icons';
import { faApple } from '@fortawesome/free-brands-svg-icons';
import { FontAwesomeIcon } from '@/components/icons/FontAwesomeIcon';
import { PageHeader } from '@/components/common/PageHeader';
import { Badge } from '@/components/common/Badge';
import { Button } from '@/components/common/Button';
import { Card, CardContent } from '@/components/common/Card';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { Input } from '@/components/common/Input';
import { Textarea } from '@/components/common/Textarea';
import { Switch } from '@/components/ui/switch';
import { toast } from '@/hooks/use-toast';
import { useSuperAdminAccess } from '@/lib/auth/super-admin';
import {
  loadPaymentVerificationSettings,
  normalizePaymentVerification,
  savePaymentVerificationSettings,
} from '@/modules/payment-verification/payment-verification-api';

const PAGE_TITLE = 'In-App Purchase (IAP) Settings';
const PAGE_DESCRIPTION =
  'Configure the App Store credentials the backend uses to verify in-app purchases before they are activated.';
const RESTRICT_HELP =
  'When on, in-app purchases must pass server-side verification with the App Store before they are activated. When off, a purchase that the store reports as successful is accepted.';

const MAX_SECRET_FILE_BYTES = 128 * 1024;
const CARD_CLASS = 'border border-[#E2E8E5] bg-white p-4 sm:p-6 shadow-xs rounded-2xl space-y-6';
const LABEL_CLASS = 'block text-xs sm:text-sm font-semibold text-slate-800';
const HINT_CLASS = 'text-[11px] sm:text-xs text-slate-500';
const INPUT_CLASS = 'h-10 text-sm border-[#E2E8E5]';
const SELECT_CLASS =
  'w-full h-10 rounded-md border border-[#E2E8E5] bg-white px-3 text-xs sm:text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#163A2E] disabled:cursor-not-allowed disabled:opacity-50';

const EMPTY_SECRET = { fileName: '', fileText: '', pasted: '' };

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function formFromServer(settings) {
  return {
    restrictInvalidPayments: settings.restrictInvalidPayments,
    bundleId: settings.appStore.bundleId,
    environment: settings.appStore.environment,
    issuerId: settings.appStore.issuerId,
    keyId: settings.appStore.keyId,
  };
}

// A new secret is either a chosen file or pasted text, never both.
function pendingSecret(secret) {
  return (secret.fileText || secret.pasted).trim();
}

function validatePrivateKey(text) {
  if (!text) return '';
  return text.includes('BEGIN PRIVATE KEY')
    ? ''
    : 'This is not a private key. The .p8 key must contain "BEGIN PRIVATE KEY".';
}

// Only the fields that changed. Secrets are included only when a new one was chosen.
function buildPayload(server, form, appKey) {
  const body = {};
  if (form.restrictInvalidPayments !== server.restrictInvalidPayments) {
    body.restrictInvalidPayments = form.restrictInvalidPayments;
  }

  const appStore = {};
  ['bundleId', 'issuerId', 'keyId'].forEach((key) => {
    const value = form[key].trim();
    if (value !== server.appStore[key]) appStore[key] = value;
  });
  if (form.environment !== server.appStore.environment) appStore.environment = form.environment;
  const privateKeyPem = pendingSecret(appKey);
  if (privateKeyPem) appStore.privateKeyPem = privateKeyPem;
  if (Object.keys(appStore).length) body.appStore = appStore;

  return body;
}

function errorMessage(error) {
  const status = error?.response?.status;
  const raw = error?.response?.data?.message ?? error?.response?.data?.error;
  const text = Array.isArray(raw) ? raw.map(String).join('. ') : typeof raw === 'string' ? raw : '';
  if (text) return text;
  if (status === 403) return 'Only a Super Admin can change IAP settings.';
  if (!error?.response) return 'Unable to reach the server. Check your connection and try again.';
  return error?.message || 'The IAP settings request failed. Please try again.';
}

function formatDateTime(value) {
  if (!value) return '';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '' : date.toLocaleString();
}

// ---------------------------------------------------------------------------
// Page (route entry): only a Super Admin gets the form, and only then is the API called.
// ---------------------------------------------------------------------------

export default function PaymentVerificationPage() {
  const { ready, isSuperAdmin } = useSuperAdminAccess();
  if (!ready) return <PageSkeleton />;
  if (!isSuperAdmin) return <AccessRestricted />;
  return <PaymentVerificationSettings />;
}

function PageSkeleton() {
  return (
    <div className="w-full min-w-0 max-w-none space-y-5 sm:space-y-6 pb-12 overflow-x-hidden">
      <SettingsHeader />
      <div role="status" aria-label="Loading IAP settings" className="space-y-4">
        <span className="sr-only">Loading IAP settings…</span>
        {[1, 2, 3].map((item) => (
          <div key={item} className="h-40 animate-pulse rounded-xl border border-slate-200 bg-slate-100" />
        ))}
      </div>
    </div>
  );
}

function AccessRestricted() {
  return (
    <div className="w-full min-w-0 max-w-none space-y-5 sm:space-y-6 pb-12 overflow-x-hidden">
      <SettingsHeader />
      <Card className="border-rose-200 bg-rose-50/40">
        <CardContent className="p-8 text-center">
          <Lock className="mx-auto size-8 text-rose-500" />
          <h3 className="mt-2 text-sm font-bold text-slate-900">Access restricted to Super Admin</h3>
          <p className="mt-1 text-xs text-slate-600">
            Only a Super Admin can view or change IAP settings.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}

function SettingsHeader({ badge, actions }) {
  return (
    <PageHeader
      category="SYSTEM GOVERNANCE"
      title={PAGE_TITLE}
      description={PAGE_DESCRIPTION}
      icon={faShieldHalved}
      badge={badge}
      actions={actions}
    />
  );
}

// ---------------------------------------------------------------------------
// Settings form (mounted for Super Admins only)
// ---------------------------------------------------------------------------

function PaymentVerificationSettings() {
  const [server, setServer] = React.useState(null);
  const [form, setForm] = React.useState(null);
  const [appKey, setAppKey] = React.useState(EMPTY_SECRET);
  const [loading, setLoading] = React.useState(true);
  const [loadError, setLoadError] = React.useState('');
  const [forbidden, setForbidden] = React.useState(false);
  const [saving, setSaving] = React.useState(false);
  const [removeOpen, setRemoveOpen] = React.useState(false);
  const [removing, setRemoving] = React.useState(false);

  const load = React.useCallback(async () => {
    setLoading(true);
    setLoadError('');
    setForbidden(false);
    try {
      const next = normalizePaymentVerification(await loadPaymentVerificationSettings());
      setServer(next);
      setForm(formFromServer(next));
      setAppKey(EMPTY_SECRET);
    } catch (err) {
      if (err?.response?.status === 403) setForbidden(true);
      else setLoadError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    load();
  }, [load]);

  const payload = React.useMemo(
    () => (server && form ? buildPayload(server, form, appKey) : {}),
    [server, form, appKey],
  );
  const isDirty = Object.keys(payload).length > 0;
  const keyError = validatePrivateKey(pendingSecret(appKey));

  const setField = (key) => (event) => setForm((prev) => ({ ...prev, [key]: event.target.value }));

  const handleReset = () => {
    setForm(formFromServer(server));
    setAppKey(EMPTY_SECRET);
  };

  async function pickSecretFile(file, { setSecret, validate }) {
    if (!file) return;
    if (file.size > MAX_SECRET_FILE_BYTES) {
      toast.error(`${file.name} is too large to be a key file.`);
      return;
    }
    try {
      const text = (await file.text()).trim();
      setSecret({ fileName: file.name, fileText: text, pasted: '' });
      const problem = validate(text);
      if (problem) toast.error(problem);
    } catch {
      toast.error(`Could not read ${file.name}. Try again or paste the contents instead.`);
    }
  }

  async function handleSave() {
    if (saving || !isDirty) return;
    if (keyError) {
      toast.error(keyError);
      return;
    }
    setSaving(true);
    try {
      const res = await savePaymentVerificationSettings(payload);
      const next = normalizePaymentVerification(res);
      setServer(next);
      setForm(formFromServer(next));
      setAppKey(EMPTY_SECRET);
      toast.success(res?.message || 'IAP settings saved');
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  // Removing the stored key sends "" for that one field. Other unsaved edits stay as they are.
  async function handleRemove() {
    if (removing) return;
    setRemoving(true);
    try {
      const res = await savePaymentVerificationSettings({ appStore: { privateKeyPem: '' } });
      setServer(normalizePaymentVerification(res));
      setAppKey(EMPTY_SECRET);
      toast.success(res?.message || 'App Store key removed');
      setRemoveOpen(false);
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setRemoving(false);
    }
  }

  if (forbidden) return <AccessRestricted />;

  if (loading) return <PageSkeleton />;

  if (loadError || !server || !form) {
    return (
      <div className="w-full min-w-0 max-w-none space-y-5 sm:space-y-6 pb-12 overflow-x-hidden">
        <SettingsHeader />
        <Card className="border-rose-200 bg-rose-50/60">
          <CardContent className="p-4 flex items-center justify-between gap-4">
            <div className="flex items-center gap-2.5 text-xs text-rose-800">
              <AlertCircle className="size-4 shrink-0 text-rose-600" />
              <span>{loadError || 'IAP settings could not be loaded.'}</span>
            </div>
            <Button size="sm" variant="outline" onClick={load}>
              Retry
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  const restrictChanged = form.restrictInvalidPayments !== server.restrictInvalidPayments;
  const missingCredentials = [
    !form.bundleId.trim() && 'Bundle ID',
    !form.issuerId.trim() && 'Issuer ID',
    !form.keyId.trim() && 'Key ID',
    !server.appStore.privateKeyConfigured && !pendingSecret(appKey) && 'private key',
  ].filter(Boolean);
  const updatedAt = formatDateTime(server.updatedAt);

  return (
    <div className="w-full min-w-0 max-w-none space-y-5 sm:space-y-6 pb-12 overflow-x-hidden">
      <SettingsHeader
        badge={
          isDirty ? (
            <Badge variant="outline" className="border-amber-300 bg-amber-50 text-amber-800 text-xs px-2.5 py-0.5 font-semibold">
              <span className="size-1.5 rounded-full bg-amber-500 animate-pulse mr-1.5" />
              Unsaved changes
            </Badge>
          ) : (
            <Badge variant="outline" className="border-emerald-200 bg-emerald-50 text-[#163A2E] text-xs px-2.5 py-0.5 font-semibold">
              <FontAwesomeIcon icon={faCircleCheck} className="size-3 mr-1 text-emerald-600" />
              Synced
            </Badge>
          )
        }
        actions={
          <div className="flex items-center gap-2 sm:gap-3 flex-wrap">
            {isDirty && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleReset}
                disabled={saving}
                className="border-[#E2E8E5] text-slate-700 hover:bg-slate-100"
              >
                <FontAwesomeIcon icon={faRotateLeft} className="size-3.5 mr-1.5" />
                Reset
              </Button>
            )}
            <Button
              type="button"
              size="sm"
              onClick={handleSave}
              disabled={saving || !isDirty || Boolean(keyError)}
              className="bg-[#163A2E] hover:bg-[#204C3D] text-white shadow-xs font-semibold px-4"
            >
              <FontAwesomeIcon
                icon={saving ? faArrowsRotate : faFloppyDisk}
                className={`size-3.5 mr-1.5 ${saving ? 'animate-spin' : ''}`}
              />
              {saving ? 'Saving…' : 'Save Changes'}
            </Button>
          </div>
        }
      />

      {/* Restrict invalid payments */}
      <Card className={CARD_CLASS}>
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0 space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base sm:text-lg font-bold text-slate-900">Restrict invalid payments</h2>
              {form.restrictInvalidPayments ? (
                <Badge variant="outline" className="border-emerald-200 bg-emerald-50 text-[#163A2E] text-xs px-2.5 py-0.5 font-semibold">
                  On
                </Badge>
              ) : (
                <Badge variant="outline" className="border-slate-200 bg-slate-50 text-slate-600 text-xs px-2.5 py-0.5 font-semibold">
                  Off
                </Badge>
              )}
            </div>
            <p className="max-w-3xl text-xs sm:text-sm leading-relaxed text-slate-500">{RESTRICT_HELP}</p>
          </div>
          <Switch
            checked={form.restrictInvalidPayments}
            onCheckedChange={(checked) => setForm((prev) => ({ ...prev, restrictInvalidPayments: Boolean(checked) }))}
            disabled={saving}
            aria-label="Restrict invalid payments"
            className="mt-1"
          />
        </div>

        <div
          role="status"
          className={`rounded-xl border p-3.5 text-xs sm:text-sm ${
            form.restrictInvalidPayments
              ? 'border-emerald-200 bg-[#E8F1EC] text-[#163A2E]'
              : 'border-slate-200 bg-slate-50 text-slate-600'
          }`}
        >
          {form.restrictInvalidPayments
            ? 'Restriction is on. Purchases are activated only after the App Store confirms them on the server.'
            : 'Restriction is off. A purchase that the store reports as successful is accepted.'}
          {restrictChanged && (
            <span className="font-semibold">
              {' '}Not saved yet: it is currently {server.restrictInvalidPayments ? 'on' : 'off'}.
            </span>
          )}
        </div>

        {form.restrictInvalidPayments && missingCredentials.length > 0 && (
          <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs sm:text-sm text-amber-900">
            <FontAwesomeIcon icon={faTriangleExclamation} className="mt-0.5 size-4 text-amber-600" />
            <span>
              With restriction on, purchases cannot be verified until the App Store credentials are complete. Still
              missing: {missingCredentials.join(', ')}.
            </span>
          </div>
        )}

        {updatedAt && (
          <p className={HINT_CLASS}>
            Last updated {updatedAt}
            {server.updatedBy ? ` by ${server.updatedBy}` : ''}.
          </p>
        )}
      </Card>

      {/* App Store */}
      <Card className={CARD_CLASS}>
        <CardTitleRow
          icon={faApple}
          title="App Store (iOS in-app purchase)"
          description="App Store Server API credentials, created in App Store Connect under Users and Access, Integrations."
        />
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-5">
          <div className="space-y-1.5">
            <label htmlFor="pv-bundle-id" className={LABEL_CLASS}>Bundle ID</label>
            <Input
              id="pv-bundle-id"
              value={form.bundleId}
              onChange={setField('bundleId')}
              placeholder="com.example.app"
              autoComplete="off"
              spellCheck={false}
              disabled={saving}
              className={INPUT_CLASS}
            />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="pv-environment" className={LABEL_CLASS}>Environment</label>
            <select
              id="pv-environment"
              value={form.environment}
              onChange={setField('environment')}
              disabled={saving}
              className={SELECT_CLASS}
            >
              <option value="SANDBOX">Sandbox</option>
              <option value="PRODUCTION">Production</option>
            </select>
            <p className={HINT_CLASS}>Use Sandbox for test purchases and Production for live purchases.</p>
          </div>
          <div className="space-y-1.5">
            <label htmlFor="pv-issuer-id" className={LABEL_CLASS}>Issuer ID</label>
            <Input
              id="pv-issuer-id"
              value={form.issuerId}
              onChange={setField('issuerId')}
              placeholder="xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx"
              autoComplete="off"
              spellCheck={false}
              disabled={saving}
              className={INPUT_CLASS}
            />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="pv-key-id" className={LABEL_CLASS}>Key ID</label>
            <Input
              id="pv-key-id"
              value={form.keyId}
              onChange={setField('keyId')}
              placeholder="ABC123DEFG"
              autoComplete="off"
              spellCheck={false}
              disabled={saving}
              className={INPUT_CLASS}
            />
          </div>
          <SecretField
            id="pv-private-key"
            label="Private key (.p8)"
            accept=".p8,.pem"
            hint="Choose the .p8 file from App Store Connect, or paste its contents. The key is stored on the server and is never shown again."
            pastePlaceholder="-----BEGIN PRIVATE KEY----- ... -----END PRIVATE KEY-----"
            chooseLabel="Choose .p8 file"
            replaceLabel="Replace .p8 file"
            removeLabel="Remove key"
            configured={server.appStore.privateKeyConfigured}
            secret={appKey}
            error={keyError}
            busy={saving || removing}
            onFile={(file) => pickSecretFile(file, { setSecret: setAppKey, validate: validatePrivateKey })}
            onPaste={(pasted) => setAppKey({ fileName: '', fileText: '', pasted })}
            onClear={() => setAppKey(EMPTY_SECRET)}
            onRemove={() => setRemoveOpen(true)}
          />
        </div>
        <p className="border-t border-slate-100 pt-4 text-xs sm:text-sm text-slate-600">
          The App Store credentials saved here are what the backend uses to verify in-app purchases with Apple.
        </p>
      </Card>

      <ConfirmDialog
        open={removeOpen}
        onOpenChange={(open) => {
          if (!open && !removing) setRemoveOpen(false);
        }}
        title="Remove the App Store key?"
        description="The stored private key is deleted from the server. In-app purchases cannot be verified until a new key is added."
        confirmLabel="Remove"
        variant="destructive"
        loading={removing}
        closeOnConfirm={false}
        onConfirm={handleRemove}
      />
    </div>
  );
}

function CardTitleRow({ icon, title, description }) {
  return (
    <div className="flex items-center gap-3 border-b border-slate-100 pb-4">
      <div className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-emerald-100 bg-emerald-50 text-[#163A2E]">
        <FontAwesomeIcon icon={icon} className="size-5" />
      </div>
      <div className="min-w-0">
        <h2 className="text-base sm:text-lg font-bold text-slate-900">{title}</h2>
        <p className="mt-0.5 text-xs sm:text-sm text-slate-500">{description}</p>
      </div>
    </div>
  );
}

function StatusBadge({ configured }) {
  return configured ? (
    <Badge variant="outline" className="border-emerald-200 bg-emerald-50 text-[#163A2E] text-xs px-2.5 py-0.5 font-semibold">
      <FontAwesomeIcon icon={faCircleCheck} className="size-3 mr-1 text-emerald-600" />
      Configured
    </Badge>
  ) : (
    <Badge variant="outline" className="border-slate-200 bg-slate-50 text-slate-600 text-xs px-2.5 py-0.5 font-semibold">
      Not configured
    </Badge>
  );
}

// File picker plus paste fallback for a secret. The stored value is never shown: only
// whether it is configured, and the name of a file chosen for upload.
function SecretField({
  id,
  label,
  accept,
  hint,
  pastePlaceholder,
  chooseLabel,
  replaceLabel,
  removeLabel,
  configured,
  secret,
  error,
  busy,
  onFile,
  onPaste,
  onClear,
  onRemove,
}) {
  const fileRef = React.useRef(null);
  const hasPending = Boolean(pendingSecret(secret));

  return (
    <div className="space-y-2 sm:col-span-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label htmlFor={`${id}-paste`} className={LABEL_CLASS}>{label}</label>
        <StatusBadge configured={configured} />
      </div>
      <div className="space-y-3 rounded-xl border border-dashed border-[#E2E8E5] bg-[#F7F9F8] p-4">
        <p className={HINT_CLASS}>{hint}</p>
        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={fileRef}
            type="file"
            accept={accept}
            className="hidden"
            tabIndex={-1}
            aria-label={`${label} file`}
            onChange={(event) => {
              const file = event.target.files?.[0];
              // Allow choosing the same file again after clearing it.
              event.target.value = '';
              onFile(file);
            }}
          />
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => fileRef.current?.click()}
            disabled={busy}
            className="border-[#E2E8E5] hover:bg-emerald-50 hover:text-[#163A2E] text-xs h-8"
          >
            <FontAwesomeIcon icon={faUpload} className="size-3 mr-1.5" />
            {configured ? replaceLabel : chooseLabel}
          </Button>
          {secret.fileName && (
            <span className="inline-flex max-w-full items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs text-slate-700">
              <span className="truncate">{secret.fileName}</span>
              <button
                type="button"
                aria-label="Clear the chosen file"
                onClick={onClear}
                disabled={busy}
                className="flex size-4 shrink-0 items-center justify-center rounded text-slate-400 hover:text-slate-700"
              >
                <FontAwesomeIcon icon={faXmark} className="size-3" />
              </button>
            </span>
          )}
          {configured && (
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={onRemove}
              disabled={busy}
              className="text-rose-600 hover:bg-rose-50 hover:text-rose-700 text-xs h-8"
            >
              <FontAwesomeIcon icon={faTrashCan} className="size-3 mr-1.5" />
              {removeLabel}
            </Button>
          )}
        </div>
        <Textarea
          id={`${id}-paste`}
          value={secret.pasted}
          onChange={(event) => onPaste(event.target.value)}
          placeholder={pastePlaceholder}
          rows={4}
          autoComplete="off"
          autoCapitalize="off"
          autoCorrect="off"
          spellCheck={false}
          disabled={busy}
          aria-invalid={error ? true : undefined}
          className="max-h-48 min-h-24 overflow-y-auto border-[#E2E8E5] bg-white font-mono text-xs"
        />
        {error ? (
          <p role="alert" className="text-xs font-medium text-rose-600">{error}</p>
        ) : hasPending ? (
          <p className="text-[11px] sm:text-xs font-medium text-emerald-700">
            New value ready. It is sent when you save changes.
          </p>
        ) : null}
      </div>
    </div>
  );
}
