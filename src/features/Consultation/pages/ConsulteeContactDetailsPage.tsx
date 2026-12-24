import React, { useState, useEffect } from 'react';
import { useNavigate, useParams, Link, useSearchParams } from 'react-router-dom';
import { S37_BASE_URL } from '../../../constants/s37';
import { useGetApplicationId } from '../../../hooks/useGetApplicationId';
import { getConsultationPack } from '../../../services/consultationPackService';
import { getConsultationDetailsById } from '../../../services/consultationService';
import { isLpaJourney } from '../../../constants/consultationType';
import { getLpaDetails, saveLpaDetails } from '../../../services/consultationLpaDetailsService'; 
import { CONSULTATION_VALIDATION_MESSAGES } from '../../../constants/consultationValidationMessages';
import { isWithinCharacterLimit } from '../../../utils/validation';
import { createLogger } from '../../../utils/logger';
import PageTitle from '../../../components/PageTitle';
import { useBreadcrumb } from '../../../context/BreadcrumbContext';

const log = createLogger('ConsulteeContactDetailsPage');

interface ConsulteeContactDetails {
    contactName: string;
    contactEmail: string;
    contactPhone: string;
}

// The backend API still uses the lpa* field names
const toServicePayload = (d: ConsulteeContactDetails) => ({
    lpaContactName: d.contactName,
    lpaContactEmail: d.contactEmail,
    lpaContactPhone: d.contactPhone,
});

const ConsulteeContactDetailsPage: React.FC = () => {
    const navigate = useNavigate();
    const applicationId = useGetApplicationId();
    const { consultationId } = useParams();
    const [searchParams] = useSearchParams();
    const consultationName = searchParams.get('consultationName') || '';

    const [formData, setFormData] = useState<ConsulteeContactDetails>({
        contactName: '',
        contactEmail: '',
        contactPhone: '',
    });

    const [errors, setErrors] = useState<Record<string, string>>({});
    const [loading, setLoading] = useState(false);
    const [consulteeName, setConsulteeName] = useState('');
    const [submitted, setSubmitted] = useState(false);
    const [isLpa, setIsLpa] = useState(true);

    useEffect(() => {
        const fetchContactDetails = async () => {
            try {
                if (!consultationId || !applicationId) return;
                
                // Fetch consultation pack for consultee name
                const data = await getConsultationPack(consultationId, applicationId);
                const name = data?.consultation?.org_name || consultationName || 'Consultee';
                setConsulteeName(name);

                const consultationDetails = await getConsultationDetailsById(consultationId).catch(() => null);
                setIsLpa(isLpaJourney(consultationDetails?.consultationType || ''));
                
                // Fetch existing contact details if any
                const existingDetails = await getLpaDetails(applicationId, consultationId);
                if (existingDetails) {
                    setFormData({
                        contactName: existingDetails.lpaContactName || '',
                        contactEmail: existingDetails.lpaContactEmail || '',
                        contactPhone: existingDetails.lpaContactPhone || '',
                    });
                }
                
                log.debug('=== CONSULTEE CONTACT DETAILS PAGE ===');
                log.debug('Consultee Name:', name);
                log.debug('Existing Details:', existingDetails);
                log.debug('========================');
            } catch (error) {
                log.error('Error fetching contact details:', error);
            }
        };

        if (applicationId && consultationId) {
            fetchContactDetails();
        }
    }, [applicationId, consultationId, consultationName]);

    const validateForm = (): boolean => {
        const newErrors: Record<string, string> = {};

        if (formData.contactName.trim() && !isWithinCharacterLimit(formData.contactName, 4000)) {
            newErrors.contactName = CONSULTATION_VALIDATION_MESSAGES.consulteeContactName.characterLimit;
        }

        if (!formData.contactEmail.trim()) {
            newErrors.contactEmail = CONSULTATION_VALIDATION_MESSAGES.consulteeContactEmail.empty;
        } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.contactEmail)) {
            newErrors.contactEmail = CONSULTATION_VALIDATION_MESSAGES.consulteeContactEmail.invalid;
        }

        if (formData.contactPhone && !/^[\d\s\-+()]+$/.test(formData.contactPhone)) {
            newErrors.contactPhone = CONSULTATION_VALIDATION_MESSAGES.consulteeContactPhone.invalid;
        }

        setErrors(newErrors);
        return Object.keys(newErrors).length === 0;
    };

    const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const { name, value } = e.target;
        setFormData((prev) => ({
            ...prev,
            [name]: value,
        }));
        if (errors[name]) {
            setErrors((prev) => ({
                ...prev,
                [name]: '',
            }));
        }
        setSubmitted(false);
    };

    const handleSaveAndContinue = async (e: React.FormEvent) => {
        e.preventDefault();
        setSubmitted(true);

        if (!validateForm()) {
            return;
        }

        setLoading(true);
        try {
            await saveLpaDetails(applicationId!, consultationId!, toServicePayload(formData));
            setErrors({});
            setSubmitted(false);
            // Only LPAs complete the proposed development details; other consultees go straight to choosing sections
            const nextPage = isLpa ? 'proposed-development' : 'lpa-share-sections';
            navigate(`${S37_BASE_URL}/${applicationId}/consultation/${consultationId}/${nextPage}?consultationName=${encodeURIComponent(consultationName)}`);
        } catch (error) {
            log.error('Error saving contact details:', error);
            setErrors((prev) => ({
                ...prev,
                submit: 'Failed to save contact details. Please try again.',
            }));
        } finally {
            setLoading(false);
        }
    };

    const handleSaveForLater = async (e: React.FormEvent) => {
        e.preventDefault();

        setLoading(true);
        try {
            if (formData.contactName || formData.contactEmail) {
                await saveLpaDetails(applicationId!, consultationId!, toServicePayload(formData));
            }
            navigate(`${S37_BASE_URL}/${applicationId}/consultation-details`);
        } catch (error) {
            log.error('Error saving contact details:', error);
        } finally {
            setLoading(false);
        }
    };

    useBreadcrumb(
        <nav className="govuk-breadcrumbs" aria-label="Breadcrumb">
            <ol className="govuk-breadcrumbs__list">
                <li className="govuk-breadcrumbs__list-item">
                    <Link className="govuk-breadcrumbs__link" to={`${S37_BASE_URL}/${applicationId}/task-list`}>
                        Task list
                    </Link>
                </li>
                <li className="govuk-breadcrumbs__list-item">
                    <Link className="govuk-breadcrumbs__link" to={`${S37_BASE_URL}/${applicationId}/consultation-details`}>
                        Manage consultation
                    </Link>
                </li>
                <li className="govuk-breadcrumbs__list-item" aria-current="page">
                    Contact details
                </li>
            </ol>
        </nav>
    );

    return (
        <>
            <PageTitle title="Consultee contact details" />
                        <div className="govuk-width-container">
                <div className="govuk-grid-row">
                    <div className="govuk-grid-column-two-thirds">
                        {/* Error Summary */}
                        {submitted && Object.values(errors).some(Boolean) && (
                            <div className="govuk-error-summary" role="alert" aria-labelledby="error-summary-title" tabIndex={-1}>
                                <h2 className="govuk-error-summary__title" id="error-summary-title">
                                    There is a problem
                                </h2>
                                <div className="govuk-error-summary__body">
                                    <ul className="govuk-list govuk-error-summary__list">
                                        {Object.entries(errors).filter(([, message]) => message).map(([key, message]) => (
                                            <li key={key}>
                                                <a href={`#${key}`}>{message}</a>
                                            </li>
                                        ))}
                                    </ul>
                                </div>
                            </div>
                        )}

                        {/* Organization Name */}
                        <h1 className="govuk-heading-l">
                          <span className="govuk-caption-xl govuk-!-margin-top-0">{consulteeName}</span>
                          Consultee contact details
                        </h1>

                        {/* Form */}
                        <form onSubmit={handleSaveAndContinue}>
                            {/* Contact Name */}
                            <div className={`govuk-form-group ${errors.contactName ? 'govuk-form-group--error' : ''}`}>
                                <label htmlFor="contactName" className="govuk-label govuk-label--s">
                                    Contact name (optional)
                                </label>
                                {errors.contactName && (
                                    <p id="contactName-error" className="govuk-error-message">
                                        <span className="govuk-visually-hidden">Error:</span> {errors.contactName}
                                    </p>
                                )}
                                <input
                                    className={`govuk-input ${errors.contactName ? 'govuk-input--error' : ''}`}
                                    id="contactName"
                                    name="contactName"
                                    type="text"
                                    value={formData.contactName}
                                    onChange={handleInputChange}
                                    aria-describedby={errors.contactName ? 'contactName-error' : undefined}
                                />
                            </div>

                            {/* Contact Email */}
                            <div className={`govuk-form-group ${errors.contactEmail ? 'govuk-form-group--error' : ''}`}>
                                <label htmlFor="contactEmail" className="govuk-label govuk-label--s">
                                    Contact email
                                </label>
                                {errors.contactEmail && (
                                    <p id="contactEmail-error" className="govuk-error-message">
                                        <span className="govuk-visually-hidden">Error:</span> {errors.contactEmail}
                                    </p>
                                )}
                                <input
                                    className={`govuk-input ${errors.contactEmail ? 'govuk-input--error' : ''}`}
                                    id="contactEmail"
                                    name="contactEmail"
                                    type="email"
                                    value={formData.contactEmail}
                                    onChange={handleInputChange}
                                    aria-describedby={errors.contactEmail ? 'contactEmail-error' : undefined}
                                />
                            </div>

                            {/* Contact Phone (Optional) */}
                            <div className={`govuk-form-group ${errors.contactPhone ? 'govuk-form-group--error' : ''}`}>
                                <label htmlFor="contactPhone" className="govuk-label govuk-label--s">
                                    Contact phone number (optional)
                                </label>
                                {errors.contactPhone && (
                                    <p id="contactPhone-error" className="govuk-error-message">
                                        <span className="govuk-visually-hidden">Error:</span> {errors.contactPhone}
                                    </p>
                                )}
                                <input
                                    className={`govuk-input ${errors.contactPhone ? 'govuk-input--error' : ''}`}
                                    id="contactPhone"
                                    name="contactPhone"
                                    type="tel"
                                    value={formData.contactPhone}
                                    onChange={handleInputChange}
                                    aria-describedby={errors.contactPhone ? 'contactPhone-error' : undefined}
                                />
                            </div>

                            {/* Buttons */}
                            <div className="govuk-button-group">
                                <button type="submit" className="govuk-button" disabled={loading}>
                                    {loading ? 'Saving...' : 'Save and continue'}
                                </button>
                                {/* <button type="button" className="govuk-button govuk-button--secondary" onClick={handleSaveForLater} disabled={loading}>
                                    Save for later
                                </button> */}
                            </div>
                        </form>
                    </div>
                </div>
                    </div>
        </>
    );
};

export default ConsulteeContactDetailsPage;
