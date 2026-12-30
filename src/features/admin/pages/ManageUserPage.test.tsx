import React from 'react';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import ManageUserPage from './ManageUserPage';
import { Routes, Route } from 'react-router-dom';
import { BreadcrumbProvider, useBreadcrumbContext } from '../../../context/BreadcrumbContext';

const context = vi.hoisted(() => ({ role: '', showUser: true, organisationId: 'org-a' }));
vi.mock('../components/UserAccessHistory', () => ({
  default: ({ userId, organisationId }: { userId: string; organisationId?: string }) =>
    <h2>Access history: {userId} {organisationId}</h2>,
}));
vi.mock('../../../hooks/useManageUsers', () => ({
  useManageUsers: () => ({
    loading: false,
    userRole: context.role,
    userOrganisationId: context.organisationId,
    users: context.showUser ? [
      {
        id: 'u1', fullName: 'Jane Austen', organisation: 'SSE Networks', email: 'jane@sse.com',
        phone: '', role: 'APPLICANT_TEAM_COORDINATOR', status: 'ACTIVE', lastLogin: null,
      },
    ] : [],
  }),
}));

const BreadcrumbOutlet = () => {
  const { breadcrumb } = useBreadcrumbContext();
  return <>{breadcrumb}</>;
};

const renderPage = (state?: { from: string }) =>
  render(
    <BreadcrumbProvider>
      <MemoryRouter initialEntries={[{ pathname: '/admin/manage-user/u1', state }]}>
        <BreadcrumbOutlet />
        <Routes>
          <Route path="/admin/manage-user/:userId" element={<ManageUserPage />} />
        </Routes>
      </MemoryRouter>
    </BreadcrumbProvider>
  );

describe('ManageUserPage Back link (SYEIA-2745)', () => {
  beforeEach(() => { context.role = ''; context.showUser = true; });
  it('returns to the Active users tab by default', () => {
    renderPage();
    expect(screen.getByRole('link', { name: 'Back' })).toHaveAttribute(
      'href',
      '/admin/user-management?tab=active-users'
    );
  });

  it('returns to the page that sent the user here when `from` is passed in router state', () => {
    renderPage({ from: '/admin/organisations/org-1/team-coordinators' });
    expect(screen.getByRole('link', { name: 'Back' })).toHaveAttribute(
      'href',
      '/admin/organisations/org-1/team-coordinators'
    );
  });
  it('shows organisation-scoped history to a coordinator after revocation removes the user from the active list', () => {
    context.role = 'APPLICANT_TEAM_COORDINATOR';
    context.showUser = false;
    renderPage();
    expect(screen.getByRole('heading', { name: 'Access history: u1 org-a' })).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });
  it('shows account-wide history to a superuser', () => {
    context.role = 'SUPERUSER';
    renderPage();
    expect(screen.getByRole('heading', { name: 'Access history: u1' })).toBeInTheDocument();
  });
  it('does not expose access history to other roles', () => {
    context.role = 'TECH_ADMIN';
    renderPage();
    expect(screen.queryByRole('heading', { name: /Access history/ })).not.toBeInTheDocument();
  });
});