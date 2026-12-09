import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import App from '../src/App';
import * as authService from '../src/services/auth.service';
import * as healthService from '../src/services/health.service';
import * as userService from '../src/services/user.service';
import type { User } from '../src/types/models';

const ADMIN: User = {
  id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
  name: 'Admin One',
  email: 'admin@example.test',
  role: 'ADMIN',
  createdAt: '2026-12-09T10:00:00.000Z',
  updatedAt: '2026-12-09T10:00:00.000Z',
};
const MEMBER: User = {
  id: 'cccccccc-cccc-4ccc-8ccc-cccccccccccc',
  name: 'Regular User',
  email: 'user@example.test',
  role: 'USER',
  createdAt: '2026-12-08T10:00:00.000Z',
  updatedAt: '2026-12-08T10:00:00.000Z',
};

describe('Admin user management page', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(healthService, 'fetchHealthStatus').mockResolvedValue({
      status: 'ok',
      service: 'stagepass-api',
      version: '1.0.0',
      environment: 'test',
      uptimeSeconds: 10,
      timestamp: '2026-12-09T10:00:00.000Z',
      database: 'connected',
    });
    vi.spyOn(authService, 'getCurrentUser').mockResolvedValue(ADMIN);
    vi.spyOn(userService, 'fetchManagedUsers').mockResolvedValue({
      users: [ADMIN, MEMBER],
      meta: { page: 1, limit: 10, total: 2, totalPages: 1 },
    });
  });

  it('lists/searches users, opens details, and edits profile fields', async () => {
    const listSpy = vi.spyOn(userService, 'fetchManagedUsers');
    const detailSpy = vi.spyOn(userService, 'fetchManagedUser').mockResolvedValue({
      ...MEMBER,
      _count: { transactions: 0, paymentVerifications: 0, checkedInTickets: 0 },
    });
    const updateSpy = vi.spyOn(userService, 'updateManagedUser').mockResolvedValue({
      ...MEMBER,
      name: 'Updated Member',
    });

    render(<MemoryRouter initialEntries={['/admin/users']}><App /></MemoryRouter>);
    await waitFor(() => expect(screen.getByText('Manage Users')).toBeInTheDocument());
    await screen.findByText('Regular User');

    fireEvent.change(screen.getByRole('textbox', { name: 'Search users' }), { target: { value: 'regular' } });
    await waitFor(() => expect(listSpy).toHaveBeenCalledWith(expect.objectContaining({ search: 'regular' })));

    fireEvent.click(screen.getByRole('button', { name: 'View Regular User' }));
    await waitFor(() => expect(detailSpy).toHaveBeenCalledWith(MEMBER.id));
    await screen.findByRole('region', { name: 'User details' });
    expect(screen.getAllByText('Transactions')).toHaveLength(2);

    fireEvent.click(screen.getByRole('button', { name: 'Edit Regular User' }));
    fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Updated Member' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));
    await waitFor(() => expect(updateSpy).toHaveBeenCalledWith(MEMBER.id, {
      name: 'Updated Member',
      email: MEMBER.email,
    }));
    expect(await screen.findByRole('status')).toHaveTextContent('Updated Updated Member.');
  });

  it('confirms eligible-user deletion and disables self deletion', async () => {
    const deleteSpy = vi.spyOn(userService, 'deleteManagedUser').mockResolvedValue();
    render(<MemoryRouter initialEntries={['/admin/users']}><App /></MemoryRouter>);

    await screen.findByText('Regular User');
    expect(screen.getByRole('button', { name: 'Delete Admin One' })).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: 'Delete Regular User' }));
    expect(screen.getByRole('heading', { name: 'Delete User' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Delete User' }));

    await waitFor(() => expect(deleteSpy).toHaveBeenCalledWith(MEMBER.id));
    expect(await screen.findByRole('status')).toHaveTextContent('Deleted Regular User.');
  });

  it('blocks USER accounts from the user-management route', async () => {
    vi.spyOn(authService, 'getCurrentUser').mockResolvedValue(MEMBER);
    render(<MemoryRouter initialEntries={['/admin/users']}><App /></MemoryRouter>);
    expect(await screen.findByText('Access Denied')).toBeInTheDocument();
    expect(userService.fetchManagedUsers).not.toHaveBeenCalled();
  });
});
