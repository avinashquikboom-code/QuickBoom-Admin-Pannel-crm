'use client';
import * as React from 'react';
import Link from 'next/link';
import { Input } from '@/components/common/Input';
import { Label } from '@/components/common/Label';
import { Button } from '@/components/common/Button';
import { FormDrawer } from '@/components/common/drawers/FormDrawer';
import { AdminSelectCheckbox } from '@/components/admin/bulk-selection';
import { toast } from '@/hooks/use-toast';
import {
  crmError,
  importGooglePlaces,
  loadCapturedPlace,
  loadDataCaptureConfig,
  resolveGoogleLocation,
  searchGooglePlaces,
  suggestGoogleLocations,
} from '@/modules/crm/crm-api';
import { reimportLeadFromCapture } from './capture-api';
import { FontAwesomeIcon } from '@/components/icons/FontAwesomeIcon';
import {
  faCrosshairs,
  faEnvelope,
  faGlobe,
  faCircleInfo,
  faLocationDot,
  faPenToSquare,
  faPhone,
  faXmark,
} from '@fortawesome/free-solid-svg-icons';

function placeKey(place) { return place.googlePlaceId || String(place.id); }
function unwrap(payload) { return payload?.data && !Array.isArray(payload.data) ? payload.data : payload || {}; }
function Field({ label, children }) { return <Label className="grid gap-1 text-xs">{label}{children}</Label>; }

export const CUSTOM_BUSINESS_CATEGORY = 'Custom Business';
export const PLACE_CATEGORIES = ['Restaurant', 'Cafe', 'Hotel', 'Hospital', 'Pharmacy', 'Clinic', 'School', 'College', 'Gym', 'Salon', 'Grocery store', 'Supermarket', 'Clothing store', 'Electronics store', 'Bank', 'Real estate agency', 'Car repair', 'Dentist', 'Doctor', 'Lawyer', 'Accounting', 'Software company', 'Marketing agency', 'Construction company', 'Bakery', 'Pet store', 'Jewelry store', 'Furniture store', 'Travel agency', 'Insurance agency', 'Logistics', 'Manufacturing', 'IT services'];
const DEFAULT_QUICK_CITIES = ['Vadodara', 'Mumbai', 'Pune', 'Navi Mumbai', 'Ahmedabad', 'Surat', 'Bengaluru', 'Delhi NCR', 'Hyderabad', 'Chennai', 'Indore', 'Jaipur'];
const DEFAULT_RESULT_LIMITS = [1, 10, 20, 50, 60];

function distanceKm(origin, place) {
  const lat1 = Number(origin?.latitude);
  const lon1 = Number(origin?.longitude);
  const lat2 = Number(place?.latitude);
  const lon2 = Number(place?.longitude);
  if (![lat1, lon1, lat2, lon2].every(Number.isFinite)) return null;
  const toRad = (value) => value * Math.PI / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return Math.round(6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)) * 10) / 10;
}

export function GooglePlacesPanel({ open, onOpenChange, onImported, initialPlaces = null, initialJobId = null }) {
  const [isCustomBusiness, setIsCustomBusiness] = React.useState(false);
  const [customKeyword, setCustomKeyword] = React.useState('');
  const [categories, setCategories] = React.useState([]);
  const [categoryQuery, setCategoryQuery] = React.useState('');
  const [categoryOpen, setCategoryOpen] = React.useState(false);
  const categoryBoxRef = React.useRef(null);

  const [locationQuery, setLocationQuery] = React.useState('');
  const [location, setLocation] = React.useState(null);
  const [suggestions, setSuggestions] = React.useState([]);
  const [quickCities, setQuickCities] = React.useState(DEFAULT_QUICK_CITIES);
  const [resultLimits, setResultLimits] = React.useState(DEFAULT_RESULT_LIMITS);
  const [limit, setLimit] = React.useState(20);

  const [places, setPlaces] = React.useState([]);
  const [jobId, setJobId] = React.useState('');
  const [selected, setSelected] = React.useState([]);
  const [loading, setLoading] = React.useState(false);
  const [captureStep, setCaptureStep] = React.useState('');
  const [importing, setImporting] = React.useState(false);
  const [error, setError] = React.useState('');
  const [searched, setSearched] = React.useState(false);
  const [detail, setDetail] = React.useState(null);
  const [outcomes, setOutcomes] = React.useState({});
  const [independentFields, setIndependentFields] = React.useState({});
  const [searchLocation, setSearchLocation] = React.useState('');

  React.useEffect(() => {
    if (!open) return;
    loadDataCaptureConfig()
      .then((res) => {
        const cfg = unwrap(res);
        if (Array.isArray(cfg?.quickCities) && cfg.quickCities.length) {
          setQuickCities(cfg.quickCities);
        }
        if (Array.isArray(cfg?.resultLimits) && cfg.resultLimits.length) {
          setResultLimits(cfg.resultLimits);
        }
      })
      .catch(() => {
        // Fallback to local constants matching mobile app
      });
  }, [open]);

  React.useEffect(() => {
    if (!open || !initialPlaces) return;
    setPlaces(initialPlaces); setJobId(initialJobId || ''); setSearched(true);
    setSelected([]); setOutcomes({}); setIndependentFields({}); setDetail(null);
  }, [open, initialPlaces, initialJobId]);

  const normalizedCategoryQuery = categoryQuery.trim().toLowerCase();
  const categorySuggestions = PLACE_CATEGORIES.filter((item) => item.toLowerCase().includes(normalizedCategoryQuery) && !categories.includes(item)).slice(0, 8);
  const showCustomBusinessOption = !normalizedCategoryQuery || CUSTOM_BUSINESS_CATEGORY.toLowerCase().includes(normalizedCategoryQuery);

  React.useEffect(() => {
    if (!categoryOpen) return undefined;
    const handlePointerDown = (event) => {
      if (categoryBoxRef.current && !categoryBoxRef.current.contains(event.target)) {
        setCategoryOpen(false);
      }
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('touchstart', handlePointerDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('touchstart', handlePointerDown);
    };
  }, [categoryOpen]);

  const selectCustomBusinessMode = () => {
    setIsCustomBusiness(true);
    setCategories([]);
    setCategoryQuery('');
    setCategoryOpen(false);
    setError('');
  };

  const selectNormalCategory = (item) => {
    setIsCustomBusiness(false);
    setCustomKeyword('');
    setCategories((prev) => (prev.includes(item) ? prev : [...prev, item]));
    setCategoryQuery('');
    setCategoryOpen(false);
    setError('');
  };

  const selectQuickCity = (city) => {
    setLocation(null);
    setLocationQuery(city);
    setSearchLocation(city);
    setSuggestions([]);
    setError('');
  };

  const handleUseCurrentLocation = () => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      selectQuickCity('Vadodara');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const coordsLabel = `${pos.coords.latitude.toFixed(4)}, ${pos.coords.longitude.toFixed(4)}`;
        setLocation({
          address: locationQuery.trim() || 'Current Location',
          latitude: pos.coords.latitude,
          longitude: pos.coords.longitude,
        });
        setSearchLocation(locationQuery.trim() || coordsLabel);
        setSuggestions([]);
        setError('');
        toast.success('Current GPS coordinates attached.');
      },
      () => {
        toast.error('Location permission denied. You can type a city or pick a quick chip.');
      },
      { timeout: 8000 },
    );
  };

  React.useEffect(() => {
    if (!open) return undefined;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = previous; };
  }, [open]);

  React.useEffect(() => {
    if (location || locationQuery.trim().length < 2) { setSuggestions([]); return undefined; }
    const timer = setTimeout(async () => {
      try {
        const result = unwrap(await suggestGoogleLocations(locationQuery.trim()));
        setSuggestions(result.suggestions || []);
      } catch (err) {
        setSuggestions([]);
        setError(crmError(err));
      }
    }, 250);
    return () => clearTimeout(timer);
  }, [location, locationQuery]);

  const search = async () => {
    if (isCustomBusiness) {
      const kw = customKeyword.trim();
      const targetLoc = (location?.address || locationQuery || searchLocation).trim();
      if (!kw) { setError('Please enter a custom business keyword.'); return; }
      if (!targetLoc) { setError('Please enter or select a target city / locality.'); return; }

      setLoading(true);
      setError('');
      setSearched(true);
      setCaptureStep(`Searching "${kw}" in ${targetLoc}...`);
      try {
        const result = unwrap(await searchGooglePlaces({
          keyword: kw,
          searchLocation: targetLoc,
          location: targetLoc,
          latitude: location?.latitude,
          longitude: location?.longitude,
          maxResults: limit,
          strict: false,
        }));
        const rows = result.places || result.records || [];
        const unique = [];
        const seen = new Set();
        rows.forEach((place) => {
          const id = placeKey(place) || place.id;
          if (!id || seen.has(id)) return;
          seen.add(id);
          unique.push(place);
        });
        setPlaces(unique.slice(0, limit));
        setJobId(result.jobId || '');
        setSelected([]);
        setOutcomes({});
        setIndependentFields({});
        setDetail(null);
      } catch (err) {
        setPlaces([]);
        setError(crmError(err));
      } finally {
        setLoading(false);
        setCaptureStep('');
      }
      return;
    }

    const googleCategories = categories.filter((item) => item.trim().toLowerCase() !== CUSTOM_BUSINESS_CATEGORY.toLowerCase());
    if (!googleCategories.length) { setError('Select at least one business category.'); return; }
    if (!location?.address || location.latitude == null || location.longitude == null) { setError('Select a location from the suggestions.'); return; }
    setLoading(true);
    setError('');
    setSearched(true);
    setCaptureStep('Searching businesses on Google Places...');
    try {
      const result = unwrap(await searchGooglePlaces({ categories: googleCategories, searchLocation, location: location.address, latitude: location.latitude, longitude: location.longitude, maxResults: limit, strict: true }));
      const rows = result.places || result.records || [];
      const unique = [];
      const seen = new Set();
      rows.forEach((place) => {
        const id = placeKey(place) || place.id;
        if (!id || seen.has(id)) return;
        seen.add(id);
        unique.push(place);
      });
      setPlaces(unique.slice(0, limit));
      setJobId(result.jobId || '');
      setSelected([]);
      setOutcomes({});
      setIndependentFields({});
      setDetail(null);
    } catch (err) {
      setPlaces([]);
      setError(crmError(err));
    } finally {
      setLoading(false);
      setCaptureStep('');
    }
  };

  const toggle = (place) => {
    const id = placeKey(place);
    if (!id) return;
    setSelected((current) => current.includes(id) ? current.filter((item) => item !== id) : [...current, id]);
  };
  const selectable = places.filter((place) => placeKey(place) && !['imported', 'duplicate'].includes(outcomes[placeKey(place)]?.status)).map((place) => placeKey(place));
  const allSelected = selectable.length > 0 && selectable.every((id) => selected.includes(id));

  const importSelected = async (ids) => {
    const pending = [...new Set(ids)].filter((id) => outcomes[id]?.status !== 'imported' && outcomes[id]?.status !== 'duplicate');
    if (!pending.length) return;
    setImporting(true);
    try {
      const result = unwrap(await importGooglePlaces(pending, jobId, pending.map((id) => ({ googlePlaceId: places.find((place) => placeKey(place) === id)?.googlePlaceId, id: places.find((place) => placeKey(place) === id)?.id, independentFields: independentFields[id] }))));
      const records = result.records || [];
      const next = { ...outcomes };
      records.forEach((record) => {
        const id = record.googlePlaceId || String(record.sourceRecordId);
        if (!id) return;
        next[id] = record.imported
          ? { status: 'imported', leadId: record.leadId }
          : record.duplicate
          ? { status: 'duplicate', leadId: record.existingLeadId || record.leadId, message: 'Already in CRM' }
          : record.leadDeleted
          ? { status: 'lead_deleted', captureId: record.captureId, message: record.error || 'Previously Imported – Lead Deleted' }
          : { status: 'failed', message: record.error || record.message || 'Import failed' };
      });
      pending.forEach((id) => {
        if (!next[id] || next[id] === outcomes[id]) next[id] = { status: 'failed', message: 'Import failed' };
      });
      setOutcomes(next);
      const imported = Object.values(next).filter((item) => item.status === 'imported').length;
      const duplicates = Object.values(next).filter((item) => item.status === 'duplicate').length;
      const failed = pending.filter((id) => next[id]?.status === 'failed').length;
      toast.success(`Imported ${result.imported ?? imported}. Already existing ${result.skippedDuplicates ?? duplicates}. Failed ${result.failed ?? failed}.`);
      onImported?.();
    } catch (err) {
      const next = { ...outcomes };
      pending.forEach((id) => { next[id] = { status: 'failed', message: crmError(err) }; });
      setOutcomes(next);
      toast.error(crmError(err));
    } finally {
      setImporting(false);
    }
  };
  const failedIds = selected.filter((id) => outcomes[id]?.status === 'failed');

  return (
    <FormDrawer open={open} onOpenChange={(value) => { if (!importing) onOpenChange(value); }} title="New Data Capture" description="Extract live, verified Google Places prospects by business category or custom keyword." size="xl" showFooter={false} bodyClassName="!flex !min-h-0 !flex-1 !flex-col !overflow-hidden !space-y-0 !p-0" contentClassName="w-full sm:max-w-[760px]">
      <div className="flex min-h-0 flex-1 flex-col">
        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-6 py-5">
          {/* Green Informational Banner */}
          <div className="flex items-start gap-3 rounded-2xl border border-[#163A2E]/15 bg-[#E8F1EC] px-4 py-3 text-xs font-medium text-[#163A2E]">
            <FontAwesomeIcon icon={faCircleInfo} className="mt-0.5 size-4 shrink-0 text-[#163A2E]" />
            <span>
              Select a business type and location to extract live, verified Google Places prospects.
            </span>
          </div>

          {/* 1. Business Type / Category */}
          <div ref={categoryBoxRef} className="relative">
            <Label className="mb-1 block text-xs font-semibold text-[#172B24]">Business Type / Category *</Label>
            <div className="flex min-h-10 flex-wrap items-center gap-1.5 rounded-xl border border-[#E2E8E5] bg-white px-2.5 py-1.5">
              {isCustomBusiness && (
                <button
                  type="button"
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#163A2E] px-2.5 py-1 text-xs font-semibold text-white"
                  onClick={() => { setIsCustomBusiness(false); setCustomKeyword(''); }}
                >
                  {CUSTOM_BUSINESS_CATEGORY} <FontAwesomeIcon icon={faXmark} className="size-3" />
                </button>
              )}
              {categories.map((item) => (
                <button
                  key={item}
                  type="button"
                  className="inline-flex items-center gap-1 rounded-full bg-[#E8F1EC] px-2.5 py-1 text-xs font-medium text-[#163A2E]"
                  onClick={() => setCategories(categories.filter((value) => value !== item))}
                >
                  {item} <FontAwesomeIcon icon={faXmark} className="size-3" />
                </button>
              ))}
              <input
                aria-label="Search business categories"
                className="h-8 min-w-40 flex-1 bg-transparent text-sm outline-none"
                placeholder={isCustomBusiness ? 'Switch category or keep Custom Business...' : 'Search business categories...'}
                value={categoryQuery}
                onFocus={() => setCategoryOpen(true)}
                onClick={() => setCategoryOpen(true)}
                onChange={(event) => { setCategoryQuery(event.target.value); setCategoryOpen(true); }}
              />
              {(categories.length > 0 || isCustomBusiness) && (
                <button
                  type="button"
                  className="text-xs text-[#718078] hover:text-[#163A2E]"
                  onClick={() => { setCategories([]); setIsCustomBusiness(false); setCustomKeyword(''); }}
                >
                  Clear
                </button>
              )}
            </div>
            {categoryOpen && (
              <div className="absolute z-30 mt-1 max-h-60 w-full overflow-auto rounded-xl border border-[#E2E8E5] bg-white shadow-lg">
                {showCustomBusinessOption && (
                  <button
                    type="button"
                    onClick={selectCustomBusinessMode}
                    className="flex w-full items-center justify-between gap-2 border-b border-[#E2E8E5] bg-[#F4FAF6] px-3 py-2.5 text-left text-sm font-semibold text-[#163A2E] hover:bg-[#E8F1EC]"
                  >
                    <span>{CUSTOM_BUSINESS_CATEGORY}</span>
                    <span className="rounded-full bg-[#E8F1EC] px-2 py-0.5 text-[11px] font-medium text-[#163A2E]">Custom keyword search</span>
                  </button>
                )}
                {categorySuggestions.map((item) => (
                  <button
                    key={item}
                    type="button"
                    className="block w-full px-3 py-2 text-left text-sm hover:bg-[#E8F1EC]"
                    onClick={() => selectNormalCategory(item)}
                  >
                    {item}
                  </button>
                ))}
                {!categorySuggestions.length && !showCustomBusinessOption && (
                  <p className="px-3 py-2 text-sm text-[#718078]">No matching categories</p>
                )}
              </div>
            )}
          </div>

          {/* 1.1 Custom Business Keyword (Required when Custom Business selected) */}
          {isCustomBusiness && (
            <div>
              <Label className="mb-1 block text-xs font-semibold text-[#172B24]">Custom Business Keyword *</Label>
              <div className="flex items-center gap-2 rounded-xl border border-[#E2E8E5] bg-white px-3 focus-within:border-[#163A2E]">
                <FontAwesomeIcon icon={faPenToSquare} className="text-[#163A2E]" />
                <input
                  aria-label="Custom Business Keyword"
                  className="h-10 w-full bg-transparent text-sm outline-none"
                  placeholder="e.g. Interior designers, Solar panel dealers, Chartered accountants"
                  value={customKeyword}
                  onChange={(event) => setCustomKeyword(event.target.value)}
                />
              </div>
            </div>
          )}

          {/* 2. Target City / Locality */}
          <div className="relative">
            <Label className="mb-1 block text-xs font-semibold text-[#172B24]">Target City / Locality *</Label>
            <div className="flex items-center gap-2 rounded-xl border border-[#E2E8E5] bg-white px-3 focus-within:border-[#163A2E]">
              <FontAwesomeIcon icon={faLocationDot} className="text-[#163A2E]" />
              <input
                aria-label="Search area, locality or address"
                className="h-10 w-full bg-transparent text-sm outline-none"
                placeholder="Enter city, area, or locality (e.g. Vadodara)"
                value={location ? location.address : locationQuery}
                onChange={(event) => {
                  setLocation(null);
                  setLocationQuery(event.target.value);
                  setSearchLocation(event.target.value);
                }}
              />
              <button
                type="button"
                title="Use Current Location"
                aria-label="Use Current Location"
                onClick={handleUseCurrentLocation}
                className="rounded-lg p-1.5 text-[#163A2E] hover:bg-[#E8F1EC]"
              >
                <FontAwesomeIcon icon={faCrosshairs} className="size-4" />
              </button>
              {(location || locationQuery) && (
                <button
                  type="button"
                  aria-label="Clear location"
                  onClick={() => { setLocation(null); setLocationQuery(''); setSearchLocation(''); setSuggestions([]); }}
                >
                  <FontAwesomeIcon icon={faXmark} className="text-[#718078]" />
                </button>
              )}
            </div>
            {suggestions.length > 0 && (
              <div className="absolute z-30 mt-1 max-h-52 w-full overflow-auto rounded-xl border border-[#E2E8E5] bg-white shadow-lg">
                {suggestions.map((item) => (
                  <button
                    key={item.placeId}
                    type="button"
                    className="block w-full px-3 py-2 text-left text-sm hover:bg-[#E8F1EC]"
                    onClick={async () => {
                      try {
                        const resolved = unwrap(await resolveGoogleLocation(item.placeId));
                        setLocation(resolved);
                        setLocationQuery('');
                        setSuggestions([]);
                        setError('');
                      } catch (err) {
                        setError(crmError(err));
                      }
                    }}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            )}

            {/* Quick City Selection Chips (matching Flutter Employee App) */}
            <div className="mt-2.5 flex flex-wrap gap-1.5">
              {quickCities.map((city) => {
                const active = (location?.address || locationQuery).trim().toLowerCase() === city.toLowerCase();
                return (
                  <button
                    key={city}
                    type="button"
                    onClick={() => selectQuickCity(city)}
                    className={`rounded-full border px-2.5 py-1 text-xs font-medium transition-colors ${
                      active
                        ? 'border-[#163A2E] bg-[#163A2E] text-white'
                        : 'border-[#E2E8E5] bg-white text-[#172B24] hover:border-[#163A2E]/40 hover:bg-[#E8F1EC]'
                    }`}
                  >
                    {city}
                  </button>
                );
              })}
            </div>
          </div>

          {/* 3. Maximum Results to Capture */}
          <section className="rounded-2xl border border-[#E2E8E5] bg-white p-4">
            <h3 className="text-xs font-semibold text-[#172B24]">Maximum Results to Capture</h3>
            <div className="mt-2.5 grid grid-cols-5 gap-2">
              {resultLimits.map((count) => (
                <button
                  key={count}
                  type="button"
                  className={`h-10 rounded-xl border text-sm font-bold transition-colors ${
                    limit === count
                      ? 'border-[#163A2E] bg-[#163A2E] text-white'
                      : 'border-[#E2E8E5] bg-[#F8FAF9] text-[#172B24] hover:bg-[#E8F1EC]'
                  }`}
                  onClick={() => setLimit(count)}
                >
                  {count}
                </button>
              ))}
            </div>
            <p className="mt-2.5 text-[11px] leading-relaxed text-[#718078]">
              Google Places API returns up to 60 verified commercial places per query. Extractions will capture available records up to your selected maximum.
            </p>
          </section>

          {/* Prominent Start Capture Button */}
          <Button
            className="h-11 w-full rounded-xl bg-[#163A2E] text-sm font-bold text-white hover:bg-[#204C3D]"
            onClick={search}
            disabled={loading || importing}
          >
            {loading ? (captureStep || 'Capturing Business Prospects…') : 'Start Capture'}
          </Button>

          {error && <p className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}

          {searched && !loading && (
            <div className="flex items-center justify-between gap-3">
              <p className="text-sm font-semibold text-[#172B24]">Found Leads ({places.length})</p>
              <p className="text-xs text-[#718078]">{places.length} Found Leads | {selected.length} Selected</p>
            </div>
          )}
          {searched && !loading && places.length > 0 && (
            <label className="flex items-center gap-2 text-xs">
              <AdminSelectCheckbox checked={allSelected} onChange={() => setSelected(allSelected ? [] : selectable)} label="Select all businesses" />
              {allSelected ? 'Deselect all' : 'Select all'}
            </label>
          )}
          {loading && <p className="text-sm text-[#718078]">{captureStep || 'Searching Google Places…'}</p>}
          {searched && !loading && !places.length && !error && (
            <p className="rounded-xl border border-dashed border-[#E2E8E5] p-6 text-center text-sm text-[#718078]">
              No businesses found for this {isCustomBusiness ? 'keyword' : 'category'} and location.
            </p>
          )}

          <div className="grid gap-3">
            {places.map((place) => {
              const outcome = outcomes[placeKey(place)];
              const km = distanceKm(location, place);
              const availableGoogleDetails = [place.businessName, place.category, place.phone, place.website, place.address].filter(Boolean).length;
              return (
                <article key={placeKey(place) || place.id} className={`rounded-xl border bg-white p-3 text-sm shadow-sm ${selected.includes(placeKey(place)) ? 'border-[#163A2E]' : 'border-[#E2E8E5]'}`}>
                  <div className="flex items-start gap-3">
                    <AdminSelectCheckbox checked={selected.includes(placeKey(place))} disabled={!placeKey(place) || ['imported', 'duplicate'].includes(outcome?.status)} onChange={() => toggle(place)} label={`Select ${place.businessName}`} />
                    <div className="min-w-0 flex-1">
                      <p className="font-medium text-[#172B24]">{place.businessName || 'Google Maps reference'}</p>
                      <p className="text-[#718078]">{place.category || 'Not available'}{km != null ? ` · ${km} km` : ''}</p>
                      <p className="text-[11px] text-[#718078]">Google details available: {availableGoogleDetails}/5 · Live Google Maps reference</p>
                      <p className="mt-1 flex items-start gap-2"><FontAwesomeIcon icon={faLocationDot} className="mt-0.5 text-[#163A2E]" /> {place.address && place.address !== 'N/A' ? place.address : 'Not available'}</p>
                      <p className="ml-5 text-xs text-[#718078]">{[place.rawData?.city, place.rawData?.state, place.rawData?.country].filter(Boolean).join(', ') || 'City and state not available'}{place.rawData?.pincode ? ` · ${place.rawData.pincode}` : ''}</p>
                      <p className="flex items-center gap-2"><FontAwesomeIcon icon={faPhone} className="text-[#163A2E]" /> {place.phone || 'Not available'}</p>
                      {place.email && <p className="flex items-center gap-2"><FontAwesomeIcon icon={faEnvelope} className="text-[#163A2E]" /> {place.email}</p>}
                      <p className="flex items-center gap-2"><FontAwesomeIcon icon={faGlobe} className="text-[#163A2E]" /> {place.website ? <a className="truncate text-[#163A2E] underline" href={place.website} target="_blank" rel="noreferrer">{place.website}</a> : 'Not available'}</p>
                      {place.googleMapsUrl && <a className="text-xs text-[#163A2E] underline" href={place.googleMapsUrl} target="_blank" rel="noreferrer">Google Maps profile</a>}
                      {outcome && (
                        <div className="mt-1 flex flex-wrap items-center gap-2">
                          <p className={`text-xs font-medium ${outcome.status === 'failed' ? 'text-red-700' : outcome.status === 'lead_deleted' ? 'text-orange-700' : 'text-[#163A2E]'}`}>
                            {outcome.status === 'imported'
                              ? 'Imported'
                              : outcome.status === 'duplicate'
                              ? 'Already in CRM'
                              : outcome.status === 'lead_deleted'
                              ? 'Previously Imported – Lead Deleted'
                              : outcome.message}
                          </p>
                          {(outcome.status === 'lead_deleted' || place.status === 'LEAD_DELETED') && (outcome.captureId || place.id) && (
                            <Button
                              size="sm"
                              variant="outline"
                              disabled={importing}
                              onClick={async () => {
                                const cid = outcome.captureId || place.id;
                                try {
                                  setImporting(true);
                                  const res = unwrap(await reimportLeadFromCapture(cid));
                                  const newLeadId = res?.leadId || res?.records?.[0]?.leadId;
                                  setOutcomes((prev) => ({ ...prev, [placeKey(place)]: { status: 'imported', leadId: newLeadId } }));
                                  toast.success('New CRM lead created from the captured record');
                                  onImported?.();
                                } catch (err) {
                                  toast.error(crmError(err));
                                } finally {
                                  setImporting(false);
                                }
                              }}
                              className="h-6 px-2 text-[11px] font-semibold border-orange-200 text-orange-700 hover:bg-orange-50"
                            >
                              Import Again
                            </Button>
                          )}
                        </div>
                      )}
                      {(place.rawData?.attributions || []).map((item, index) => <p key={index} className="text-xs">{item.provider ? <a href={item.providerUri} target="_blank" rel="noreferrer">{item.provider}</a> : null}</p>)}
                      <section className="mt-3 rounded-lg border border-[#E2E8E5] p-3">
                        <p className="text-xs font-medium">Social Media &amp; Online Presence</p>
                        {Object.entries(place.socialMedia || {}).filter(([, value]) => typeof value === 'string' && /^https:\/\//i.test(value)).length ? Object.entries(place.socialMedia || {}).filter(([, value]) => typeof value === 'string' && /^https:\/\//i.test(value)).map(([platform, url]) => <a key={platform} className="mr-3 text-xs text-[#163A2E] underline" href={url} target="_blank" rel="noreferrer">{platform}</a>) : <p className="mt-1 text-xs text-[#718078]">No verified social media profiles found.</p>}
                        <p className="mt-1 text-[11px] text-[#718078]">You can add official URLs from your own records below. Manually added profiles are saved as unverified.</p>
                      </section>
                      {outcome?.leadId && <Link className="ml-2 text-xs underline" href={`/admin/crm/leads?leadId=${outcome.leadId}`}>CRM lead #{outcome.leadId}</Link>}
                      {selected.includes(placeKey(place)) && !['imported', 'duplicate'].includes(outcome?.status) && (
                        <fieldset className="mt-3 grid gap-2 rounded-lg border p-3 sm:grid-cols-2">
                          <legend className="px-1 text-xs font-medium">Independently supplied CRM fields</legend>
                          <p className="text-xs text-[#718078] sm:col-span-2">Enter phone, email and website from your own records if they should be saved to the Lead. Live Google preview details are not copied automatically.</p>
                          {['businessName', 'phone', 'email', 'website', 'address', 'city', 'state', 'country', 'pincode', 'category'].map((key) => <Field key={key} label={key === 'businessName' ? 'Business name (required)' : key}><Input value={independentFields[placeKey(place)]?.[key] || ''} onChange={(event) => setIndependentFields((current) => ({ ...current, [placeKey(place)]: { ...current[placeKey(place)], [key]: event.target.value } }))} /></Field>)}
                          <div className="sm:col-span-2"><p className="mb-2 text-xs font-medium">Social profiles from your records (optional)</p><div className="grid gap-2 sm:grid-cols-2">{['instagram', 'facebook', 'linkedin', 'youtube', 'twitter', 'tiktok', 'pinterest', 'other'].map((platform) => <Field key={platform} label={platform}><Input type="url" placeholder="https://" value={independentFields[placeKey(place)]?.socialMedia?.[platform] || ''} onChange={(event) => setIndependentFields((current) => ({ ...current, [placeKey(place)]: { ...current[placeKey(place)], socialMedia: { ...current[placeKey(place)]?.socialMedia, [platform]: event.target.value } } }))} /></Field>)}</div></div>
                        </fieldset>
                      )}
                      <Button className="mt-2" size="sm" variant="outline" onClick={async () => { try { setDetail(unwrap(await loadCapturedPlace(place.id))); } catch (err) { toast.error(crmError(err)); } }}>View Details</Button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
          {detail && <div className="rounded-xl border bg-white p-3 text-sm"><p className="font-medium">Google Maps · {detail.businessName}</p><p>{detail.address || 'Not available'}</p><p>{detail.phone || 'Not available'}</p><p>{detail.email || 'Email not available'}</p><p>{detail.website || 'Not available'}</p>{(detail.rawData?.attributions || []).map((item, index) => <p key={index}><a href={item.providerUri}>{item.provider}</a></p>)}</div>}
        </div>
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-t border-[#E2E8E5] bg-white px-6 py-4">
          <p className="text-sm text-[#172B24]">Selected {selected.length} · Imported {Object.values(outcomes).filter((item) => item.status === 'imported').length} · Already Exists {Object.values(outcomes).filter((item) => item.status === 'duplicate').length} · Failed {Object.values(outcomes).filter((item) => item.status === 'failed').length}</p>
          <div className="flex flex-wrap gap-2">
            <Link className="text-sm underline" href={`/admin/crm/leads?captureJobId=${encodeURIComponent(jobId)}`}>View Imported Leads</Link><Button variant="outline" onClick={() => onOpenChange(false)}>Close</Button>
            {failedIds.length > 0 && <Button variant="outline" disabled={importing} onClick={() => importSelected(failedIds)}>{importing ? 'Importing…' : `Retry failed (${failedIds.length})`}</Button>}
            <Button className="bg-[#163A2E] hover:bg-[#204C3D]" disabled={!selected.length || importing} onClick={() => importSelected(selected)}>{importing ? 'Importing…' : `Import Selected (${selected.length})`}</Button>
          </div>
        </div>
      </div>
    </FormDrawer>
  );
}
