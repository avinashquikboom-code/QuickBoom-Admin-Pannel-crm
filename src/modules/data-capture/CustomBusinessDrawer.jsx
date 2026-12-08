'use client';

import * as React from 'react';
import { ImagePlus, X } from 'lucide-react';
import { FormDrawer } from '@/components/common/drawers/FormDrawer';
import { Input } from '@/components/common/Input';
import { Label } from '@/components/common/Label';
import { Textarea } from '@/components/common/Textarea';
import { toast } from '@/hooks/use-toast';
import { captureError, createCustomBusiness, uploadCapturePhoto } from '@/modules/data-capture/capture-api';

const CATEGORY_SUGGESTIONS = [
  'Restaurant', 'Cafe', 'Hotel', 'Hospital', 'Pharmacy', 'Clinic', 'School', 'College',
  'Gym', 'Salon', 'Grocery store', 'Supermarket', 'Clothing store', 'Electronics store',
  'Bank', 'Real estate agency', 'Car repair', 'Dentist', 'Doctor', 'Lawyer',
  'Accounting', 'Software company', 'Marketing agency', 'Construction company',
  'Bakery', 'Pet store', 'Jewelry store', 'Furniture store', 'Travel agency',
  'Retail Store', 'Automobile Dealer', 'Insurance agency', 'Logistics', 'Manufacturing', 'IT services',
];

const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const MAX_PHOTOS = 10;

const SOCIAL_FIELDS = [
  ['instagram', 'Instagram'],
  ['facebook', 'Facebook'],
  ['youtube', 'YouTube'],
  ['linkedin', 'LinkedIn'],
  ['twitter', 'X / Twitter'],
  ['other', 'Other social link'],
];

const empty = {
  businessName: '', category: '', description: '', contactPerson: '',
  phone: '', alternatePhone: '', email: '', website: '',
  address: '', city: '', state: '', country: 'India', postalCode: '', latitude: '', longitude: '',
  social: {},
};

const isPhone = (v) => /^\+?[\d\s().-]{8,25}$/.test(v) && v.replace(/\D/g, '').length >= 8 && v.replace(/\D/g, '').length <= 15;
const isEmail = (v) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);
const isUrl = (v) => {
  try {
    const url = new URL(/^https?:\/\//i.test(v) ? v : `https://${v}`);
    return ['http:', 'https:'].includes(url.protocol) && url.hostname.includes('.');
  } catch {
    return false;
  }
};

function validate(form) {
  const errors = {};
  if (!form.businessName.trim()) errors.businessName = 'Business name is required.';
  if (!form.category.trim()) errors.category = 'Category is required.';
  if (form.phone.trim() && !isPhone(form.phone.trim())) errors.phone = 'Enter a valid phone number.';
  if (form.alternatePhone.trim() && !isPhone(form.alternatePhone.trim())) errors.alternatePhone = 'Enter a valid phone number.';
  if (form.email.trim() && !isEmail(form.email.trim())) errors.email = 'Enter a valid email address.';
  if (form.website.trim() && !isUrl(form.website.trim())) errors.website = 'Enter a valid website URL.';
  if (form.postalCode.trim() && !/^[A-Za-z0-9 -]{3,12}$/.test(form.postalCode.trim())) errors.postalCode = 'Enter a valid postal code.';
  const lat = form.latitude.trim();
  const lng = form.longitude.trim();
  if (Boolean(lat) !== Boolean(lng)) errors.latitude = 'Enter both latitude and longitude, or neither.';
  if (lat && (!Number.isFinite(Number(lat)) || Math.abs(Number(lat)) > 90)) errors.latitude = 'Latitude must be between -90 and 90.';
  if (lng && (!Number.isFinite(Number(lng)) || Math.abs(Number(lng)) > 180)) errors.longitude = 'Longitude must be between -180 and 180.';
  for (const [key, label] of SOCIAL_FIELDS) {
    const value = (form.social[key] || '').trim();
    if (value && !isUrl(value)) errors[`social.${key}`] = `Enter a valid ${label} URL.`;
  }
  return errors;
}

function checkImage(file) {
  if (!IMAGE_TYPES.includes(file.type)) return `${file.name}: choose a JPG, PNG or WebP image.`;
  if (file.size > MAX_IMAGE_BYTES) return `${file.name}: images must be 5 MB or smaller.`;
  return '';
}

function Field({ label, required, error, children, className = '' }) {
  return (
    <Label className={`grid gap-1 text-xs ${className}`}>
      <span>{label}{required && <span className="text-red-500"> *</span>}</span>
      {children}
      {error && <span className="text-[11px] font-normal text-red-600">{error}</span>}
    </Label>
  );
}

function Section({ title, children }) {
  return (
    <section className="space-y-3">
      <h3 className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">{title}</h3>
      <div className="grid gap-3 sm:grid-cols-2">{children}</div>
    </section>
  );
}

function ImagePicker({ label, files, multiple, onPick, onRemove }) {
  const previews = React.useMemo(() => files.map((file) => ({ file, url: URL.createObjectURL(file) })), [files]);
  React.useEffect(() => () => previews.forEach((p) => URL.revokeObjectURL(p.url)), [previews]);
  return (
    <div className="grid gap-1.5 text-xs sm:col-span-2">
      <span className="font-medium">{label}</span>
      <div className="flex flex-wrap items-center gap-2">
        {previews.map((p, index) => (
          <div key={p.url} className="relative size-16 overflow-hidden rounded-lg border border-slate-200">
            <img src={p.url} alt={p.file.name} className="size-full object-cover" />
            <button
              type="button"
              onClick={() => onRemove(index)}
              aria-label={`Remove ${p.file.name}`}
              className="absolute right-0.5 top-0.5 rounded-full bg-white/90 p-0.5 text-slate-600 hover:text-red-600"
            >
              <X className="size-3" />
            </button>
          </div>
        ))}
        {(multiple || files.length === 0) && (
          <label className="flex size-16 cursor-pointer flex-col items-center justify-center gap-1 rounded-lg border border-dashed border-slate-300 text-[10px] text-slate-500 hover:border-[#20C466] hover:text-[#173D30]">
            <ImagePlus className="size-4" />
            <span>Add</span>
            <input
              type="file"
              accept={IMAGE_TYPES.join(',')}
              multiple={multiple}
              className="sr-only"
              onChange={(event) => {
                onPick(Array.from(event.target.files || []));
                event.target.value = '';
              }}
            />
          </label>
        )}
      </div>
    </div>
  );
}

export function CustomBusinessDrawer({ open, onOpenChange, onCreated }) {
  const [form, setForm] = React.useState(empty);
  const [errors, setErrors] = React.useState({});
  const [logo, setLogo] = React.useState([]);
  const [profile, setProfile] = React.useState([]);
  const [photos, setPhotos] = React.useState([]);
  const [saving, setSaving] = React.useState(false);

  React.useEffect(() => {
    if (open) return;
    setForm(empty);
    setErrors({});
    setLogo([]);
    setProfile([]);
    setPhotos([]);
  }, [open]);

  const set = (key) => (event) => setForm((prev) => ({ ...prev, [key]: event.target.value }));
  const setSocial = (key) => (event) => setForm((prev) => ({ ...prev, social: { ...prev.social, [key]: event.target.value } }));

  const pick = (current, setter, limit) => (picked) => {
    const problems = picked.map(checkImage).filter(Boolean);
    if (problems.length) toast.error(problems[0]);
    const valid = picked.filter((file) => !checkImage(file));
    const next = limit === 1 ? valid.slice(0, 1) : [...current, ...valid];
    if (next.length > limit) toast.error(`You can add up to ${limit} photos.`);
    setter(next.slice(0, limit));
  };
  const remove = (setter) => (index) => setter((prev) => prev.filter((_, i) => i !== index));

  const submit = async () => {
    const found = validate(form);
    setErrors(found);
    if (Object.keys(found).length) {
      toast.error('Please fix the highlighted fields.');
      return;
    }
    setSaving(true);
    try {
      const upload = async (files) => {
        const urls = [];
        for (const file of files) urls.push(await uploadCapturePhoto(file));
        return urls;
      };
      const [logoUrl] = await upload(logo);
      const [profileImageUrl] = await upload(profile);
      const photoUrls = await upload(photos);
      const created = await createCustomBusiness({ ...form, logoUrl, profileImageUrl, photoUrls });
      toast.success(`"${form.businessName.trim()}" added to Data Capture`);
      onCreated?.(created);
      onOpenChange(false);
    } catch (error) {
      toast.error(captureError(error));
    } finally {
      setSaving(false);
    }
  };

  return (
    <FormDrawer
      open={open}
      onOpenChange={onOpenChange}
      title="Add Custom Business"
      description="Add a business that is not on Google Maps. It is saved to Data Capture with source CUSTOM and can be imported to CRM Leads."
      onSubmit={submit}
      submitLabel={saving ? 'Saving…' : 'Save Business'}
      loading={saving}
      size="md"
    >
      <div className="space-y-6">
        <Section title="Basic information">
          <Field label="Business name" required error={errors.businessName}>
            <Input value={form.businessName} onChange={set('businessName')} maxLength={200} />
          </Field>
          <Field label="Category" required error={errors.category}>
            <Input
              value={form.category}
              onChange={set('category')}
              maxLength={120}
              list="custom-business-category-options"
              placeholder="Select or type category (e.g. Bakery)"
            />
            <datalist id="custom-business-category-options">
              {CATEGORY_SUGGESTIONS.map((item) => (
                <option key={item} value={item} />
              ))}
            </datalist>
          </Field>
          <Field label="Contact person">
            <Input value={form.contactPerson} onChange={set('contactPerson')} maxLength={200} />
          </Field>
          <Field label="Description" className="sm:col-span-2">
            <Textarea value={form.description} onChange={set('description')} maxLength={5000} rows={3} />
          </Field>
        </Section>

        <Section title="Contact">
          <Field label="Primary phone" error={errors.phone}>
            <Input value={form.phone} onChange={set('phone')} inputMode="tel" placeholder="+91 98765 43210" />
          </Field>
          <Field label="Alternate phone" error={errors.alternatePhone}>
            <Input value={form.alternatePhone} onChange={set('alternatePhone')} inputMode="tel" />
          </Field>
          <Field label="Email" error={errors.email}>
            <Input value={form.email} onChange={set('email')} type="email" />
          </Field>
          <Field label="Website" error={errors.website}>
            <Input value={form.website} onChange={set('website')} placeholder="https://" />
          </Field>
        </Section>

        <Section title="Location">
          <Field label="Address" className="sm:col-span-2">
            <Input value={form.address} onChange={set('address')} maxLength={2000} />
          </Field>
          <Field label="City"><Input value={form.city} onChange={set('city')} maxLength={120} /></Field>
          <Field label="State"><Input value={form.state} onChange={set('state')} maxLength={120} /></Field>
          <Field label="Country"><Input value={form.country} onChange={set('country')} maxLength={120} /></Field>
          <Field label="Pincode / Postal code" error={errors.postalCode}>
            <Input value={form.postalCode} onChange={set('postalCode')} maxLength={12} />
          </Field>
          <Field label="Latitude (optional)" error={errors.latitude}>
            <Input value={form.latitude} onChange={set('latitude')} inputMode="decimal" />
          </Field>
          <Field label="Longitude (optional)" error={errors.longitude}>
            <Input value={form.longitude} onChange={set('longitude')} inputMode="decimal" />
          </Field>
        </Section>

        <Section title="Social media">
          {SOCIAL_FIELDS.map(([key, label]) => (
            <Field key={key} label={label} error={errors[`social.${key}`]}>
              <Input value={form.social[key] || ''} onChange={setSocial(key)} placeholder="https://" />
            </Field>
          ))}
        </Section>

        <Section title="Images (JPG, PNG or WebP, up to 5 MB each)">
          <ImagePicker label="Business logo" files={logo} onPick={pick(logo, setLogo, 1)} onRemove={remove(setLogo)} />
          <ImagePicker label="Profile image" files={profile} onPick={pick(profile, setProfile, 1)} onRemove={remove(setProfile)} />
          <ImagePicker label={`Additional photos (up to ${MAX_PHOTOS})`} files={photos} multiple onPick={pick(photos, setPhotos, MAX_PHOTOS)} onRemove={remove(setPhotos)} />
        </Section>
      </div>
    </FormDrawer>
  );
}
