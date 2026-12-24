import { useEffect, useRef, useState } from 'react';
import { UK_POSTCODE_REGEX, isValidNoticeDate } from '../utils/noticeRecord';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import PageTitle from '../../../../components/PageTitle';
import DateInput from '../components/DateInput';
import { useCpoApplicationId } from '../hooks/useCpoApplicationId';
import { cpoNoticesService } from '../services/cpoNoticesService';
import type { InspectionAddress, NoticesResponse } from '../types/notices';
import { inspectionAddresses, inspectionAddressText, inspectionErrorField, noticeDateText, validNoticeDate } from '../utils/noticeRecord';

const emptyAddress = (): InspectionAddress => ({ id: crypto.randomUUID(), line1: '', line2: '', townCity: '', county: '', postcode: '', from: '' });
type FormError = { id: string; message: string };

const CpoNoticeInspectionAddressPage: React.FC = () => {
  const applicationId = useCpoApplicationId();
  const noticeStep = 'inspection-address' as string;
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const base = `/cpo/${applicationId}/record-notices`;
  const returnQuery = params.get('from') ? `?from=${params.get('from')}` : '';
  const entryUrl = (step: string, id: string) => `${base}/${step}?id=${id}${params.get('from') ? `&from=${params.get('from')}` : ''}`;
  const [data, setData] = useState<NoticesResponse | null>(null);
  const [address, setAddress] = useState<InspectionAddress>(emptyAddress);
  const [loading, setLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState<FormError[]>([]);
  const summary = useRef<HTMLDivElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const list = inspectionAddresses(data?.record.inspection);
  const addressPage = noticeStep === 'inspection-address';
  const datePage = noticeStep === 'inspection-date';
  const heading = addressPage ? 'Enter an address where the order and maps can be inspected'
    : datePage ? 'Enter the date the order and maps were made available for inspection at this address' : 'Record order inspection addresses';
  const canEdit = true;
  const blocked = loading || saving || loadFailed || !canEdit;
  const back = addressPage || datePage ? `${base}/inspection${returnQuery}` : params.get('from') ? `${base}/check${returnQuery}` : `${base}/requirements`;

  useEffect(() => {
    let active = true;
    setLoading(true); setLoadFailed(false); setErrors([]); setData(null);
    cpoNoticesService.get(applicationId).then(result => {
      if (!active) return;
      const saved = inspectionAddresses(result.record.inspection).find(item => item.id === params.get('id'));
      if (params.get('id') && !saved) throw new Error('Inspection address not found. Return to the address list.');
      if (datePage && !saved) throw new Error('Add an inspection address before entering its date.');
      setData(result); setAddress(saved || emptyAddress());
    }).catch(() => { if (active) { setLoadFailed(true); setErrors([{ id: 'inspection-heading', message: 'Unable to load inspection addresses. Return to the address list or refresh the page.' }]); } })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [applicationId, noticeStep, params.get('id')]);
  useEffect(() => { if (errors.length) summary.current?.focus(); }, [errors]);
  useEffect(() => { if (!loading && data) headingRef.current?.focus(); }, [loading, data]);

  const save = async (later: boolean) => {
    if (blocked) return;
    const problems: FormError[] = [];
    if (addressPage) {
      for (const [id, message] of [['line1', 'Enter address line 1, typically the building and street'], ['townCity', 'Enter the town or city'], ['postcode', 'Enter postcode']] as const) {
        if (!address[id]?.trim()) problems.push({ id, message });
        else if (id === 'postcode' && !UK_POSTCODE_REGEX.test(address.postcode.trim())) problems.push({ id, message: 'Enter a valid UK postcode (e.g., "SW1A 2AW")' });
      }
    } else if (datePage) {
      const dateResult = isValidNoticeDate(address.from);
      if (!dateResult.valid) problems.push({ id: 'inspection-date-day', message: dateResult.message || 'Enter the date the order documents were made available for inspection' });
    }
    else if (!addressPage && !datePage && !later && (!list.length || list.some(item => !validNoticeDate(item.from)))) problems.push({ id: 'inspection-heading', message: list.length ? 'Enter an availability date for every inspection address' : 'Add at least one inspection address' });
    if (problems.length) { setErrors(problems); return; }
    setSaving(true); setErrors([]);
    try {
      const savedAddress = addressPage ? { ...address, line1: address.line1.trim(), line2: address.line2.trim(), townCity: address.townCity.trim(), county: (address.county || '').trim(), postcode: address.postcode.trim().toUpperCase() } : address;
      const addresses = addressPage || datePage ? list.some(item => item.id === address.id)
        ? list.map(item => item.id === address.id ? savedAddress : item) : [...list, savedAddress] : list;
      const result = await cpoNoticesService.save(applicationId, 'inspection', { ...data?.record.inspection, format: 'reference', addresses }, later || addressPage || datePage);
      if (later) navigate(`/cpo/${applicationId}/task-list`);
      else if (addressPage) {
        const persistedAddresses = inspectionAddresses(result.record.inspection);
        const persistedAddress = persistedAddresses.find(item => item.id === address.id)
          ?? persistedAddresses.find(item => !list.some(existing => existing.id === item.id)
            && item.line1 === savedAddress.line1 && item.line2 === savedAddress.line2
            && item.townCity === savedAddress.townCity && item.county === savedAddress.county
            && item.postcode === savedAddress.postcode);
        if (!persistedAddress) throw new Error('Unable to find the saved inspection address. Return to the address list and try again.');
        navigate(entryUrl('inspection-date', persistedAddress.id));
      } else if (datePage) navigate(`${base}/inspection${returnQuery}`);
      else navigate(`${base}/${params.get('from') ? 'check' : 'online'}${params.get('from') === 'check-and-submit' ? '?from=check-and-submit' : ''}`);
    } catch (failure) { const message = failure instanceof Error ? failure.message : 'Unable to save the inspection address. Try again.'; setErrors([{ id: inspectionErrorField(message, addressPage, datePage), message }]); }
    finally { setSaving(false); }
  };
  const remove = async (id: string) => {
    if (blocked) return;
    setSaving(true); setErrors([]);
    try { setData(await cpoNoticesService.save(applicationId, 'inspection', { ...data?.record.inspection, format: 'reference', addresses: list.filter(item => item.id !== id) }, true)); }
    catch { setErrors([{ id: 'inspection-heading', message: 'Unable to remove the address. Try again.' }]); }
    finally { setSaving(false); }
  };
  const field = (id: 'line1' | 'line2' | 'townCity' | 'county' | 'postcode', label: string, width = '') => <div className={`govuk-form-group${errors.some(error => error.id === id) ? ' govuk-form-group--error' : ''}`}>
    <label className="govuk-label" htmlFor={id}>{label}</label>
    {errors.filter(error => error.id === id).map(error => <p className="govuk-error-message" id={`${id}-error`} key={id}><span className="govuk-visually-hidden">Error:</span> {error.message}</p>)}
    <input className={`govuk-input${errors.some(error => error.id === id) ? ' govuk-input--error' : ''} ${width}`} id={id} value={address[id] || ''} autoComplete={id === 'line1' ? 'address-line1' : id === 'line2' ? 'address-line2' : id === 'townCity' ? 'address-level2' : id === 'county' ? 'address-level1' : 'postal-code'} maxLength={id === 'postcode' ? 10 : (id === 'townCity' || id === 'county') ? 200 : 250} aria-describedby={errors.some(error => error.id === id) ? `${id}-error` : undefined} onChange={event => setAddress(current => ({ ...current, [id]: event.target.value }))} />
  </div>;
  return <>
    <PageTitle title={errors.length ? `Error: ${heading}` : heading} />
    <div className="govuk-width-container"><Link className="govuk-back-link govuk-!-margin-bottom-6" to={back}>Back</Link><div className="govuk-grid-row"><div className="govuk-grid-column-two-thirds">
      {!!errors.length && <div className="govuk-error-summary" ref={summary} role="alert" tabIndex={-1}><h2 className="govuk-error-summary__title">There is a problem</h2><div className="govuk-error-summary__body"><ul className="govuk-list govuk-error-summary__list">{errors.map(error => <li key={error.id}><a href={`#${error.id}`}>{error.message}</a></li>)}</ul></div></div>}
      <span className="govuk-caption-l">Record your notices</span><h1 className="govuk-heading-l" id="inspection-heading" ref={headingRef} tabIndex={-1}>{heading}</h1>
      {loading && <p className="govuk-body" role="status">Loading inspection addresses...</p>}
      <form noValidate onSubmit={event => { event.preventDefault(); void save(false); }}><fieldset className="govuk-fieldset" disabled={blocked}>
        <legend className="govuk-visually-hidden">{heading}</legend>
        {addressPage ? <>{field('line1', 'Address line 1')}{field('line2', 'Address line 2 (optional)')}{field('townCity', 'Town or city', 'govuk-input--width-20')}{field('county', 'County (optional)', 'govuk-input--width-20')}{field('postcode', 'Postcode', 'govuk-input--width-10')}</>
          : datePage ? <><p className="govuk-body">{inspectionAddressText(address)}</p><DateInput id="inspection-date" hideLabel label="Available to inspect from" value={address.from} onChange={from => setAddress(current => ({ ...current, from }))} error={errors.find(error => error.id === 'inspection-date-day')?.message} /></>
            : <><p className="govuk-body">Your public notices must list at least one place where people can inspect the order and maps.</p>
              {list.map((item, index) => <section className="govuk-summary-card govuk-!-margin-bottom-4" key={item.id}><div className="govuk-summary-card__title-wrapper"><h2 className="govuk-summary-card__title">Inspection address {index + 1}</h2>{canEdit && <button type="button" className="govuk-link govuk-!-font-size-19 govuk-!-font-weight-bold cpo-notice-text-action" onClick={() => void remove(item.id)}>Remove<span className="govuk-visually-hidden"> inspection address {index + 1}</span></button>}</div><div className="govuk-summary-card__content"><dl className="govuk-summary-list">
                <div className="govuk-summary-list__row"><dt className="govuk-summary-list__key">Address</dt><dd className="govuk-summary-list__value" style={{ overflowWrap: 'anywhere' }}>{inspectionAddressText(item)}</dd>{canEdit && <dd className="govuk-summary-list__actions"><Link className="govuk-link" to={entryUrl('inspection-address', item.id)}>Change<span className="govuk-visually-hidden"> inspection address {index + 1}</span></Link></dd>}</div>
                <div className="govuk-summary-list__row"><dt className="govuk-summary-list__key">Available to inspect from</dt><dd className="govuk-summary-list__value">{noticeDateText(item.from)}</dd>{canEdit && <dd className="govuk-summary-list__actions"><Link className="govuk-link" to={entryUrl('inspection-date', item.id)}>Change<span className="govuk-visually-hidden"> availability date for inspection address {index + 1}</span></Link></dd>}</div>
              </dl></div></section>)}
              {canEdit && <Link className={`govuk-button${list.length ? ' govuk-button--secondary' : ''}`} to={`${base}/inspection-address${returnQuery}`}>Add an address</Link>}
            </>}
        {canEdit && (addressPage || datePage
          ? <div className="govuk-button-group"><button className="govuk-button" type="submit">Continue</button></div>
          : <div className="govuk-button-group"><button className="govuk-button" type="submit">Save and continue</button><button className="govuk-button govuk-button--secondary" type="button" onClick={() => void save(true)}>Save for later</button></div>)}
      </fieldset></form>
    </div></div></div>
  </>;
};

export default CpoNoticeInspectionAddressPage;
