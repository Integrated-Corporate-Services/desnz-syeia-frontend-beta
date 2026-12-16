import React, { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import PageTitle from '../../../../components/PageTitle';
import { CPO_BASE_URL } from '../../../../constants/cpo';
import { useBreadcrumb } from '../../../../context/BreadcrumbContext';
import { Pagination } from '../../../ApplicationDashboard/components/Pagination';
import { useCpoApplicationId } from '../../CheckAndSubmitApplication/hooks/useCpoApplicationId';
import '../../styles/cpo.css';
import ObjectionStatusTag from '../components/ObjectionStatusTag';
import {
  isObjectionsTab,
  NO_OBJECTIONS_MESSAGES,
  NO_VALUE,
  objectionDateText,
  objectionUrl,
  OBJECTIONS_TABS,
} from '../constants/applicantObjectionsContent';
import { applicantObjectionsService } from '../services/applicantObjectionsService';
import type { ApplicantObjectionList, ObjectionsTab } from '../types/applicantObjections';

const HEADING = 'Objections';

const listHref = (tab: ObjectionsTab, page = 1) => `?status=${tab}${page > 1 ? `&page=${page}` : ''}`;

/** SYEIA-2791 / SYEIA-2794 / SYEIA-2795: the objections to a CPO, on the All, Live and Withdrawn tabs. */
const CpoObjectionsPage: React.FC = () => {
  const applicationId = useCpoApplicationId();
  const [searchParams] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();
  const status = searchParams.get('status');
  const tab: ObjectionsTab = isObjectionsTab(status) ? status : 'all';
  const page = Math.max(1, Number(searchParams.get('page')) || 1);
  const [data, setData] = useState<ApplicantObjectionList | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useBreadcrumb(<Link className="govuk-back-link" to={`${CPO_BASE_URL}/${applicationId}/application-summary`}>Back</Link>);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    applicantObjectionsService.list(applicationId, tab, page)
      .then((result) => { if (active) setData(result); })
      .catch((err: Error) => { if (active) { setData(null); setError(err.message); } })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [applicationId, tab, page]);

  // On the first or last page the Previous or Next link that was used is gone, and keyboard focus with it:
  // once that page has loaded, focus moves to the results instead.
  const panelRef = useRef<HTMLDivElement>(null);
  const focusAfterPaging = useRef(false);
  useEffect(() => {
    if (loading || !focusAfterPaging.current) return;
    focusAfterPaging.current = false;
    if (!document.activeElement || document.activeElement === document.body) panelRef.current?.focus();
  }, [loading]);
  const goToPage = (target: number) => {
    focusAfterPaging.current = true;
    navigate(listHref(tab, target));
  };

  // The detail page's Back link returns to this tab and page (SYEIA-3001 AC10).
  const from = `${location.pathname}${location.search}`;
  const withdrawnTab = tab === 'withdrawn';
  // While another page of the same tab loads, the pagination stays, so the link that was used keeps keyboard focus.
  const showPagination = !!data && data.objections.length > 0 && (!loading || data.tab === tab);

  return <>
    <PageTitle title={HEADING} />
    <div className="govuk-width-container"><div className="govuk-grid-row"><div className="govuk-grid-column-full">
      {data && <span className="govuk-caption-l">{data.reference}</span>}
      <h1 className="govuk-heading-l">{HEADING}</h1>
      {error && <p className="govuk-body" role="alert">{error}</p>}
      {!error && data && <div className="govuk-tabs">
        <h2 className="govuk-visually-hidden">Objection status</h2>
        <ul className="govuk-tabs__list">
          {OBJECTIONS_TABS.map((option) => (
            <li key={option.value} className={`govuk-tabs__list-item${option.value === tab ? ' govuk-tabs__list-item--selected' : ''}`}>
              <Link className="govuk-tabs__tab" to={listHref(option.value)} aria-current={option.value === tab ? 'page' : undefined}>
                {option.label} ({data.counts[option.value]})
              </Link>
            </li>
          ))}
        </ul>
        <div className="govuk-tabs__panel cpo-objections" id="objections-panel" aria-busy={loading} ref={panelRef} tabIndex={-1}>
          {/* The last response belongs to another tab or page: never show its rows under this one. */}
          {loading ? <p className="govuk-body" role="status">Loading objections...</p>
            : data.objections.length === 0 ? <p className="govuk-body">{NO_OBJECTIONS_MESSAGES[tab]}</p> : <>
            <table className="govuk-table">
              <caption className="govuk-table__caption govuk-visually-hidden">
                {OBJECTIONS_TABS.find((option) => option.value === tab)?.label} objections
              </caption>
              <thead className="govuk-table__head">
                <tr className="govuk-table__row">
                  <th scope="col" className="govuk-table__header">Reference</th>
                  <th scope="col" className="govuk-table__header">Contact</th>
                  <th scope="col" className="govuk-table__header">Objection date</th>
                  {tab === 'all' && <th scope="col" className="govuk-table__header">Status</th>}
                  {withdrawnTab && <th scope="col" className="govuk-table__header">Withdrawal date</th>}
                </tr>
              </thead>
              <tbody className="govuk-table__body">
                {data.objections.map((objection) => (
                  <tr className="govuk-table__row" key={objection.reference}>
                    <td className="govuk-table__cell">
                      <Link className="govuk-link" to={objectionUrl(applicationId, objection.reference)} state={{ from }}>
                        {objection.reference}
                      </Link>
                    </td>
                    <td className="govuk-table__cell govuk-!-text-break-word">{objection.contact || NO_VALUE}</td>
                    <td className="govuk-table__cell">{objectionDateText(objection.objectionDate)}</td>
                    {tab === 'all' && <td className="govuk-table__cell"><ObjectionStatusTag status={objection.status} /></td>}
                    {withdrawnTab && <td className="govuk-table__cell">{objectionDateText(objection.withdrawalDate)}</td>}
                  </tr>
                ))}
              </tbody>
            </table>
          </>}
          {showPagination && <Pagination
            currentPage={loading ? page : data.page}
            totalPages={data.totalPages}
            pageHref={(target) => listHref(tab, target)}
            onPageChange={goToPage}
          />}
        </div>
      </div>}
      {loading && !data && !error && <p className="govuk-body" role="status">Loading objections...</p>}
    </div></div></div>
  </>;
};

export default CpoObjectionsPage;
