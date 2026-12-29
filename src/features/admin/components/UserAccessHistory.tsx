import { useEffect, useState } from 'react';
import userService from '../../../services/userService';
import type { UserAccessHistory as AccessHistory } from '../../../types/user';
import { formatUserRoleLabel } from '../../../utils/roleUtils';

interface Props {
  userId: string;
  organisationId?: string;
}

const formatDate = (value: string) => new Intl.DateTimeFormat('en-GB', {
  dateStyle: 'long', timeStyle: 'medium', timeZone: 'Europe/London',
}).format(new Date(value));

export default function UserAccessHistory({ userId, organisationId }: Props) {
  const [history, setHistory] = useState<AccessHistory>({ entries: [], hasMore: false });
  const [offset, setOffset] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    userService.getUserAccessHistory(userId, organisationId, offset).then(response => {
      if (!active) return;
      if (response.success && response.data) setHistory(response.data);
      else setError(response.message || 'Failed to load access history. Please try again.');
      setLoading(false);
    });
    return () => { active = false; };
  }, [userId, organisationId, offset, retry]);

  return (
    <section aria-labelledby="access-history-heading" className="govuk-!-margin-top-8">
      <h2 id="access-history-heading" className="govuk-heading-m">Access history</h2>
      <p className="govuk-body">Dates and times are shown in UK local time.</p>
      {loading ? <p className="govuk-body" role="status">Loading access history...</p> :
        error ? <div role="alert">
          <p className="govuk-error-message">{error}</p>
          <button type="button" className="govuk-button govuk-button--secondary"
            onClick={() => setRetry(value => value + 1)}>Try again</button>
        </div> : <>
          {history.entries.length === 0 && <p className="govuk-body">No access changes recorded.</p>}
          {history.entries.map(entry => (
            <article key={entry.audit_event_id} className="govuk-summary-card">
              <div className="govuk-summary-card__title-wrapper">
                <h3 className="govuk-summary-card__title">
                  {entry.event_type === 'user_access_revoked' ? 'Access revoked' : 'Access reinstated'}
                </h3>
              </div>
              <div className="govuk-summary-card__content">
                <dl className="govuk-summary-list">
                  {[
                    ['User account', `${entry.user_name || entry.user_id}${entry.user_email ? ` (${entry.user_email})` : ''}`],
                    ['Date and time', formatDate(entry.occurred_at)],
                    ['Performed by', `${entry.actor_name || entry.actor_id}${entry.actor_email ? ` (${entry.actor_email})` : ''}`],
                    ['Performed by role', formatUserRoleLabel(entry.actor_role)],
                    [entry.event_type === 'user_access_reinstated' ? 'Role reinstated' : 'Role revoked', formatUserRoleLabel(entry.role)],
                    [entry.event_type === 'user_access_reinstated' ? 'Organisation membership reinstated' : 'Organisation', entry.organisation_name || entry.organisation_id],
                    ['Access revocation date', formatDate(entry.revoked_at)],
                    ['Reinstatement deadline', formatDate(entry.reinstatement_deadline)],
                  ].map(([label, value]) => (
                    <div className="govuk-summary-list__row" key={label}>
                      <dt className="govuk-summary-list__key">{label}</dt>
                      <dd className="govuk-summary-list__value">{value}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            </article>
          ))}
          {(offset > 0 || history.hasMore) && <nav aria-label="Access history pagination">
            {offset > 0 && <button type="button" className="govuk-button govuk-button--secondary"
              onClick={() => setOffset(value => Math.max(0, value - 20))}>Previous access changes</button>}
            {history.hasMore && <button type="button" className="govuk-button govuk-button--secondary"
              onClick={() => setOffset(value => value + 20)}>Next access changes</button>}
          </nav>}
        </>}
    </section>
  );
}
