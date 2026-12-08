import { useLocation, useParams } from 'react-router-dom';

export const useFirRoute = () => {
  const { applicationId, requestId } = useParams<{
    applicationId: string;
    requestId: string;
  }>();
  const location = useLocation();

  const requestPath = applicationId
    ? `${location.pathname.startsWith('/nwl/') ? '/nwl' : location.pathname.startsWith('/cpo/') ? '/cpo' : '/s-37'}/${applicationId}/further-information-requests`
    : '';
  const summaryPath = requestPath ? `${requestPath.replace('/further-information-requests', '')}/application-summary` : '';

  // Remember where the response started; router state is lost on later steps and refresh.
  let origin: 'summary' | 'list' = 'list';
  if (applicationId && requestId) {
    const key = `fir-origin:${applicationId}:${requestId}`;
    const stateOrigin = (location.state as { firOrigin?: 'summary' | 'list' } | null)?.firOrigin;
    if (stateOrigin) {
      sessionStorage.setItem(key, stateOrigin);
      origin = stateOrigin;
    } else if (sessionStorage.getItem(key) === 'summary') {
      origin = 'summary';
    }
  }
  const originPath = origin === 'summary' ? summaryPath : requestPath;

  return { applicationId, requestId, requestPath, summaryPath, originPath, location };
};
